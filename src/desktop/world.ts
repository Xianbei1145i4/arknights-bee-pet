/**
 * 60fps World Simulation, Bezier Flight Interpolation, Hit-Testing, and Canvas Renderer.
 * Renders hives, swaying flowers, 2-frame wing-flapping bees (with E1/E2 & frost states),
 * Closure's honey airdrop parachute crate, hover reticles, and VFX.
 */

import {
  getBeeSpriteId,
  getFlowerSpriteId,
  getHiveSpriteId,
  ICON_SPRITES,
} from '../shared/assets';
import type {
  AirdropEntity,
  BeeEntity,
  BeeType,
  FlowerEntity,
  FlowerType,
  GameEvent,
  GameSnapshot,
  HiveEntity,
  NormalizedPos,
} from '../shared/types';
import { SpriteBank } from './sprites';
import type {
  BeeVisual,
  DragState,
  FlowerVisual,
  HitTarget,
  HiveVisual,
  PendingCommitPos,
  WorldPoint,
} from './types';
import { formatAmount, VfxSystem, type EntityPosResolver } from './vfx';

const BASE_HIVE_SIZE = 72; // 24 * 3 exact pixel multiple
const BASE_FLOWER_SIZE = 48;
const BASE_BEE_SIZE = 40; // 20 * 2 exact pixel multiple
const BASE_AIRDROP_SIZE = 54;

const FLOWER_POLLEN_COLORS: Record<FlowerType, string> = {
  gold: '#ffd966',
  sun: '#fff08a',
  clover: '#8cf7a4',
  frost: '#9ceeff',
  osmanthus: '#ffcf54',
};

const BEE_TYPE_LABELS: Record<BeeType, string> = {
  worker: '基础工蜂',
  swift: '灵巧蜜蜂',
  steadfast: '坚守蜜蜂',
  assist: '助力蜜蜂',
  precision: '精准蜜蜂',
};

const FLOWER_TYPE_LABELS: Record<FlowerType, string> = {
  gold: '源石金盏花',
  sun: '罗德岛向日葵',
  clover: '卡西米尔四叶草',
  frost: '谢拉格霜铃草',
  osmanthus: '炎国金桂',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function easeInOutSine(t: number): number {
  const c = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function quadBezier(p0: number, p1: number, p2: number, t: number): number {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

function wrapSignedDelta(delta: number): number {
  let d = delta % 1;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

export class DesktopWorld {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  public readonly sprites: SpriteBank;
  public readonly vfx: VfxSystem;

  private snapshot: GameSnapshot | null = null;
  private width = window.innerWidth || 1280;
  private height = window.innerHeight || 720;
  private dpr = window.devicePixelRatio || 1;
  private elapsed = 0;

  private readonly beeVisuals = new Map<string, BeeVisual>();
  private readonly hiveVisuals = new Map<string, HiveVisual>();
  private readonly flowerVisuals = new Map<string, FlowerVisual>();

  private hoveredTarget: HitTarget | null = null;
  private dragState: DragState | null = null;
  private pendingCommits: PendingCommitPos[] = [];
  private lastAirdropPos: WorldPoint | null = null;

  private readonly posResolver: EntityPosResolver;

  constructor(canvas: HTMLCanvasElement, sprites: SpriteBank) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) {
      throw new Error('Failed to acquire 2D context for #pet-canvas');
    }
    this.ctx = context;
    this.sprites = sprites;
    this.vfx = new VfxSystem();

    this.posResolver = {
      getBeePos: (id) => {
        const v = this.beeVisuals.get(id);
        return v && v.initialized ? { x: v.x, y: v.y } : null;
      },
      getHivePos: (id) => {
        if (!this.snapshot) return null;
        const h = this.snapshot.hives.find((x) => x.id === id);
        return h ? this.getHiveScreenPos(h) : null;
      },
      getFlowerPos: (id) => {
        if (!this.snapshot) return null;
        const f = this.snapshot.flowers.find((x) => x.id === id);
        return f ? this.getFlowerScreenPos(f) : null;
      },
      getAirdropPos: () => {
        if (this.snapshot?.airdrop) {
          return this.getAirdropScreenPos(this.snapshot.airdrop);
        }
        return this.lastAirdropPos;
      },
      getViewport: () => ({ width: this.width, height: this.height }),
      onBeeBounce: (id) => {
        const v = this.beeVisuals.get(id);
        if (v) v.petBounce = 1;
      },
      onBeeHitShake: (id) => {
        const v = this.beeVisuals.get(id);
        if (v) v.hitShake = 1;
      },
      onBeeEvolve: (id) => {
        const v = this.beeVisuals.get(id);
        if (v) {
          v.evolveGlow = 2.6;
          v.petBounce = 1;
        }
      },
      onHivePat: (id) => {
        const hv = this.ensureHiveVisual(id);
        hv.patShake = 1;
      },
    };

    this.resize();
  }

  public resize(): void {
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  public getScale(): number {
    const raw = this.snapshot?.settings?.petScale ?? 1;
    return clamp(Number.isFinite(raw) ? raw : 1, 0.55, 2.0);
  }

  public getSnapshot(): GameSnapshot | null {
    return this.snapshot;
  }

  public setHoveredTarget(target: HitTarget | null): void {
    this.hoveredTarget = target;
  }

  public setDragState(drag: DragState | null): void {
    this.dragState = drag;
  }

  public commitDraggedPosition(kind: 'hive' | 'flower', id: string, pos: NormalizedPos): void {
    const expiresAt = performance.now() + 1400;
    const idx = this.pendingCommits.findIndex((p) => p.kind === kind && p.id === id);
    if (idx >= 0) {
      this.pendingCommits[idx] = { kind, id, pos, expiresAt };
    } else {
      this.pendingCommits.push({ kind, id, pos, expiresAt });
    }
  }

  public pulseHiveBeacon(hiveId: string): void {
    const hv = this.ensureHiveVisual(hiveId);
    hv.beaconPulse = 2.6;
    const pos = this.posResolver.getHivePos(hiveId);
    if (pos) {
      this.vfx.spawnParticle({
        kind: 'ring',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        gravity: 0,
        size: 86,
        color: '#e4566a',
        maxAge: 0.75,
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public triggerHiveTapVisual(hiveId: string): void {
    const hv = this.ensureHiveVisual(hiveId);
    hv.patShake = Math.max(hv.patShake, 0.65);
  }

  public triggerBeeClickVisual(beeId: string, isCold: boolean): void {
    const bv = this.beeVisuals.get(beeId);
    if (!bv) return;
    if (isCold) {
      bv.hitShake = 1;
    } else {
      bv.petBounce = 1;
    }
  }

  public triggerFlowerClickVisual(flowerId: string): void {
    const fv = this.ensureFlowerVisual(flowerId);
    fv.bounce = 1;
    const flower = this.snapshot?.flowers.find((f) => f.id === flowerId);
    if (!flower) return;
    const pos = this.getFlowerScreenPos(flower);
    const color = FLOWER_POLLEN_COLORS[flower.type] ?? '#ffd966';
    for (let i = 0; i < 4; i++) {
      this.vfx.spawnFlowerPollen(pos.x, pos.y - 8 * this.getScale(), color);
    }
  }

  public showPatCooldownHint(hiveId: string, secRemaining: number): void {
    const pos = this.posResolver.getHivePos(hiveId);
    if (!pos) return;
    this.vfx.spawnFloatingText({
      x: pos.x,
      y: pos.y - 34,
      vy: -24,
      text: `轻拍冷却 ${Math.ceil(secRemaining)}s`,
      color: '#a8d8f0',
      strokeColor: '#132436',
      scale: 0.9,
      maxAge: 0.9,
      isCrit: false,
    });
  }

  public normToScreen(pos: NormalizedPos): WorldPoint {
    const marginX = 36 * this.getScale();
    const marginY = 38 * this.getScale();
    return {
      x: clamp(pos.x * this.width, marginX, Math.max(marginX, this.width - marginX)),
      y: clamp(pos.y * this.height, marginY, Math.max(marginY, this.height - marginY)),
    };
  }

  public screenToNorm(x: number, y: number): NormalizedPos {
    return {
      x: clamp(x / Math.max(1, this.width), 0.035, 0.965),
      y: clamp(y / Math.max(1, this.height), 0.05, 0.94),
    };
  }

  public getHiveScreenPos(hive: HiveEntity): WorldPoint {
    if (this.dragState?.active && this.dragState.kind === 'hive' && this.dragState.id === hive.id) {
      return { x: this.dragState.currentX, y: this.dragState.currentY };
    }
    const pending = this.getPendingPos('hive', hive.id);
    return this.normToScreen(pending ?? hive.pos);
  }

  public getFlowerScreenPos(flower: FlowerEntity): WorldPoint {
    if (this.dragState?.active && this.dragState.kind === 'flower' && this.dragState.id === flower.id) {
      return { x: this.dragState.currentX, y: this.dragState.currentY };
    }
    const pending = this.getPendingPos('flower', flower.id);
    return this.normToScreen(pending ?? flower.pos);
  }

  public getAirdropScreenPos(airdrop: AirdropEntity): WorldPoint {
    const base = this.normToScreen(airdrop.pos);
    const bob = Math.sin(this.elapsed * 2.2) * 8 * this.getScale();
    const swayX = Math.sin(this.elapsed * 1.35) * 6 * this.getScale();
    return { x: base.x + swayX, y: base.y + bob };
  }

  private getPendingPos(kind: 'hive' | 'flower', id: string): NormalizedPos | null {
    const now = performance.now();
    for (let i = this.pendingCommits.length - 1; i >= 0; i--) {
      if (this.pendingCommits[i].expiresAt <= now) {
        this.pendingCommits.splice(i, 1);
      }
    }
    const match = this.pendingCommits.find((p) => p.kind === kind && p.id === id);
    return match ? match.pos : null;
  }

  // =========================================================================
  // Snapshot Synchronization & Event Dispatch
  // =========================================================================

  public syncSnapshot(next: GameSnapshot, events: GameEvent[] = []): void {
    const prevAirdrop = this.snapshot?.airdrop ?? null;
    if (prevAirdrop && !next.airdrop) {
      this.lastAirdropPos = this.getAirdropScreenPos(prevAirdrop);
    }

    this.snapshot = next;
    this.sprites.preloadFromCatalog(next.catalog);

    // Clear confirmed pending drag commits if engine already caught up
    for (let i = this.pendingCommits.length - 1; i >= 0; i--) {
      const pc = this.pendingCommits[i];
      const entity =
        pc.kind === 'hive'
          ? next.hives.find((h) => h.id === pc.id)
          : next.flowers.find((f) => f.id === pc.id);
      if (
        !entity ||
        (Math.abs(entity.pos.x - pc.pos.x) < 0.015 && Math.abs(entity.pos.y - pc.pos.y) < 0.015)
      ) {
        this.pendingCommits.splice(i, 1);
      }
    }

    // Reconcile Hive visuals
    const hiveIds = new Set<string>();
    for (const h of next.hives) {
      hiveIds.add(h.id);
      this.ensureHiveVisual(h.id);
    }
    for (const id of this.hiveVisuals.keys()) {
      if (!hiveIds.has(id)) this.hiveVisuals.delete(id);
    }

    // Reconcile Flower visuals
    const flowerIds = new Set<string>();
    for (const f of next.flowers) {
      flowerIds.add(f.id);
      this.ensureFlowerVisual(f.id);
    }
    for (const id of this.flowerVisuals.keys()) {
      if (!flowerIds.has(id)) this.flowerVisuals.delete(id);
    }

    // Reconcile Bee visuals & smoothly blend tripProgress
    const beeIds = new Set<string>();
    for (const bee of next.bees) {
      if (bee.hiveId === null) continue;
      beeIds.add(bee.id);
      const v = this.ensureBeeVisual(bee);

      const snapP = ((bee.tripProgress % 1) + 1) % 1;
      if (!v.initialized) {
        v.visualProgress = snapP;
        v.lastSnapProgress = snapP;
        v.targetFlowerId = bee.targetFlowerId;
        const p = this.computeBeePosition(bee, v, next);
        v.x = p.x;
        v.y = p.y;
        v.initialized = true;
      } else {
        const diff = wrapSignedDelta(snapP - v.visualProgress);
        if (Math.abs(diff) > 0.36) {
          v.visualProgress = snapP;
        } else {
          v.visualProgress = (v.visualProgress + diff * 0.42 + 1) % 1;
        }
        v.lastSnapProgress = snapP;
        v.targetFlowerId = bee.targetFlowerId;
      }
    }
    for (const id of this.beeVisuals.keys()) {
      if (!beeIds.has(id)) this.beeVisuals.delete(id);
    }

    if (events.length > 0) {
      this.vfx.handleGameEvents(events, next, this.posResolver);
    }
  }

  private ensureHiveVisual(id: string): HiveVisual {
    let hv = this.hiveVisuals.get(id);
    if (!hv) {
      hv = {
        id,
        patShake: 0,
        beaconPulse: 0,
        ambientTimer: hashString(id) * 1.2,
      };
      this.hiveVisuals.set(id, hv);
    }
    return hv;
  }

  private ensureFlowerVisual(id: string): FlowerVisual {
    let fv = this.flowerVisuals.get(id);
    if (!fv) {
      fv = {
        id,
        swayPhase: hashString(id) * Math.PI * 2,
        pollenTimer: hashString(`${id}:p`) * 2.0,
        bounce: 0,
      };
      this.flowerVisuals.set(id, fv);
    }
    return fv;
  }

  private ensureBeeVisual(bee: BeeEntity): BeeVisual {
    let bv = this.beeVisuals.get(bee.id);
    if (!bv) {
      const h1 = hashString(bee.id);
      const h2 = hashString(`${bee.id}:arc`);
      const h3 = hashString(`${bee.id}:bob`);
      const slot = bee.slotIndex ?? 0;
      const col = slot % 4;
      const row = Math.floor(slot / 4);
      bv = {
        id: bee.id,
        visualProgress: ((bee.tripProgress % 1) + 1) % 1,
        lastSnapProgress: ((bee.tripProgress % 1) + 1) % 1,
        targetFlowerId: bee.targetFlowerId,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        facingRight: h1 > 0.5,
        arcOffset: (h2 - 0.5) * 2.0, // -1 .. +1
        arcLift: 24 + h1 * 38,
        bobPhase: h3 * Math.PI * 2,
        slotJitterX: (col - 1.5) * 14,
        slotJitterY: (row - 1) * 10,
        wingTimer: h3 * 0.4,
        trailTimer: h1 * 0.2,
        petBounce: 0,
        hitShake: 0,
        evolveGlow: 0,
        frozenAnchorX: null,
        frozenAnchorY: null,
        initialized: false,
      };
      this.beeVisuals.set(bee.id, bv);
    }
    return bv;
  }

  // =========================================================================
  // 60fps Frame Update
  // =========================================================================

  public update(dt: number): void {
    this.elapsed += dt;
    const snap = this.snapshot;
    if (!snap) return;

    const scale = this.getScale();

    // Update hives ambient animations & timers
    for (const hive of snap.hives) {
      const hv = this.ensureHiveVisual(hive.id);
      if (hv.patShake > 0) hv.patShake = Math.max(0, hv.patShake - dt * 2.4);
      if (hv.beaconPulse > 0) hv.beaconPulse = Math.max(0, hv.beaconPulse - dt);

      hv.ambientTimer -= dt;
      if (hv.ambientTimer <= 0 && !snap.paused) {
        const pos = this.getHiveScreenPos(hive);
        if (hive.type === 'ice') {
          if (hive.hasWarmer && hive.warmerOn) {
            hv.ambientTimer = 0.55 + Math.random() * 0.5;
            this.vfx.spawnHiveAmbient(pos.x, pos.y, 'ember');
          } else {
            hv.ambientTimer = 0.5 + Math.random() * 0.65;
            this.vfx.spawnHiveAmbient(pos.x, pos.y, 'snow');
          }
        } else if (hive.type === 'farsight') {
          hv.ambientTimer = 0.8 + Math.random() * 0.9;
          this.vfx.spawnHiveAmbient(pos.x, pos.y, 'farsight');
        } else {
          hv.ambientTimer = 2.0;
        }
      }
    }

    // Update flowers pollen motes
    for (const flower of snap.flowers) {
      const fv = this.ensureFlowerVisual(flower.id);
      if (fv.bounce > 0) fv.bounce = Math.max(0, fv.bounce - dt * 3);
      fv.pollenTimer -= dt;
      if (fv.pollenTimer <= 0 && !snap.paused) {
        fv.pollenTimer = 1.2 + Math.random() * 1.4;
        const pos = this.getFlowerScreenPos(flower);
        const color = FLOWER_POLLEN_COLORS[flower.type] ?? '#ffd966';
        this.vfx.spawnFlowerPollen(pos.x, pos.y - 8 * scale, color);
      }
    }

    // Update deployed bees at silky 60fps
    for (const bee of snap.bees) {
      if (bee.hiveId === null) continue;
      const bv = this.ensureBeeVisual(bee);
      const stats = snap.computedBees[bee.id];
      const isFrozen = bee.frost >= 100 || stats?.frostState === 'frozen';
      const isChilled = !isFrozen && (bee.frost >= 50 || stats?.frostState === 'chilled');

      if (bv.petBounce > 0) bv.petBounce = Math.max(0, bv.petBounce - dt * 2.5);
      if (bv.hitShake > 0) bv.hitShake = Math.max(0, bv.hitShake - dt * 3.2);
      if (bv.evolveGlow > 0) bv.evolveGlow = Math.max(0, bv.evolveGlow - dt);

      if (!snap.paused && !isFrozen) {
        const cycleSec =
          stats && Number.isFinite(stats.effectiveCycleSec) && stats.effectiveCycleSec > 0.2
            ? stats.effectiveCycleSec
            : 4.0;
        bv.visualProgress = (bv.visualProgress + dt / cycleSec) % 1;

        const speedMult = clamp(stats?.effectiveSpeedMult ?? 1, 0.4, 4.0);
        const flapRate = (9.0 + speedMult * 2.4) * (isChilled ? 0.65 : 1.0);
        bv.wingTimer += dt * flapRate;
      }

      const nextPos = this.computeBeePosition(bee, bv, snap);
      if (!bv.initialized) {
        bv.x = nextPos.x;
        bv.y = nextPos.y;
        bv.initialized = true;
      } else {
        const dx = nextPos.x - bv.x;
        const dy = nextPos.y - bv.y;
        if (!isFrozen && dt > 0.0001) {
          const instVx = dx / dt;
          const instVy = dy / dt;
          bv.vx = bv.vx * 0.72 + instVx * 0.28;
          bv.vy = bv.vy * 0.72 + instVy * 0.28;
          if (bv.vx > 14) bv.facingRight = true;
          else if (bv.vx < -14) bv.facingRight = false;
        }
        // Smooth follow so dragging a hive/flower glides bees smoothly too
        const follow = isFrozen ? 0.25 : 0.45;
        bv.x += dx * follow;
        bv.y += dy * follow;
      }

      // E1/E2 starlight trail, chilled snowflakes, warm steam, sipping pollen
      if (!snap.paused && !isFrozen) {
        bv.trailTimer -= dt;
        const needsTrail = bee.elite >= 1 || isChilled || bee.warmImmunitySec > 0;
        if (needsTrail && bv.trailTimer <= 0) {
          bv.trailTimer = bee.elite === 2 ? 0.14 : 0.24;
          this.vfx.spawnBeeTrail(bv.x, bv.y, bee.elite, isChilled, bee.warmImmunitySec > 0);
        }

        // Occasional sipping sparkle at flower (0.45..0.55)
        if (bv.visualProgress >= 0.45 && bv.visualProgress <= 0.55 && Math.random() < dt * 4.5) {
          this.vfx.spawnFlowerPollen(bv.x, bv.y + 4 * scale, '#fff099');
        }
      }
    }

    this.vfx.update(dt, snap, this.posResolver);
  }

  private computeBeePosition(bee: BeeEntity, bv: BeeVisual, snap: GameSnapshot): WorldPoint {
    const scale = this.getScale();
    const hive = snap.hives.find((h) => h.id === bee.hiveId);
    if (!hive) {
      return { x: this.width * 0.5, y: this.height * 0.5 };
    }

    const hivePos = this.getHiveScreenPos(hive);
    const hiveAnchor: WorldPoint = {
      x: hivePos.x + bv.slotJitterX * 0.65 * scale,
      y: hivePos.y + (4 + bv.slotJitterY * 0.55) * scale,
    };

    const flower =
      (bee.targetFlowerId ? snap.flowers.find((f) => f.id === bee.targetFlowerId) : undefined) ??
      (snap.flowers.length > 0
        ? snap.flowers[Math.floor(hashString(bee.id) * snap.flowers.length)]
        : undefined);

    const p = bv.visualProgress;

    if (!flower) {
      // No flowers planted: cute figure-8 patrol loop around the hive!
      const theta = p * Math.PI * 2 + bv.bobPhase;
      const rx = (52 + Math.abs(bv.arcOffset) * 24) * scale;
      const ry = 22 * scale;
      return {
        x: hiveAnchor.x + Math.sin(theta) * rx,
        y: hiveAnchor.y - 18 * scale + Math.sin(theta * 2) * ry * 0.65,
      };
    }

    const flowerPos = this.getFlowerScreenPos(flower);
    const flowerAnchor: WorldPoint = {
      x: flowerPos.x + bv.slotJitterX * 0.6 * scale,
      y: flowerPos.y - 14 * scale + bv.slotJitterY * 0.35 * scale,
    };

    const dx = flowerAnchor.x - hiveAnchor.x;
    const dy = flowerAnchor.y - hiveAnchor.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const midX = (hiveAnchor.x + flowerAnchor.x) * 0.5;
    const midY = (hiveAnchor.y + flowerAnchor.y) * 0.5;

    const lateralMag = clamp(dist * 0.16, 18, 92) * scale;

    if (p < 0.45) {
      // Outbound: Hive -> Flower
      const u = easeInOutSine(p / 0.45);
      const ctrlX = midX + nx * bv.arcOffset * lateralMag;
      const ctrlY =
        Math.min(hiveAnchor.y, flowerAnchor.y) -
        bv.arcLift * scale +
        ny * bv.arcOffset * lateralMag * 0.45;
      const bob = Math.sin(this.elapsed * 8.5 + bv.bobPhase) * 2.8 * scale * Math.sin(u * Math.PI);
      return {
        x: quadBezier(hiveAnchor.x, ctrlX, flowerAnchor.x, u),
        y: quadBezier(hiveAnchor.y, ctrlY, flowerAnchor.y, u) + bob,
      };
    }

    if (p < 0.55) {
      // Hovering & sipping nectar right above the flower!
      const localT = (p - 0.45) / 0.1;
      const sipX = Math.sin(localT * Math.PI * 2 + bv.bobPhase) * 4.5 * scale;
      const sipY = Math.abs(Math.sin(localT * Math.PI * 2)) * 5.5 * scale - 4 * scale;
      return {
        x: flowerAnchor.x + sipX,
        y: flowerAnchor.y + sipY,
      };
    }

    // Inbound: Flower -> Hive carrying honey!
    const u = easeInOutSine((p - 0.55) / 0.45);
    const returnSign = bv.arcOffset >= 0 ? -1 : 1;
    const ctrlX = midX + nx * returnSign * lateralMag * 0.85;
    const ctrlY =
      Math.min(hiveAnchor.y, flowerAnchor.y) -
      (bv.arcLift * 0.72 + 12) * scale +
      ny * returnSign * lateralMag * 0.35;
    const bob = Math.sin(this.elapsed * 7.6 + bv.bobPhase) * 2.4 * scale * Math.sin(u * Math.PI);
    return {
      x: quadBezier(flowerAnchor.x, ctrlX, hiveAnchor.x, u),
      y: quadBezier(flowerAnchor.y, ctrlY, hiveAnchor.y, u) + bob,
    };
  }

  // =========================================================================
  // Hit-Testing (strict priority: Airdrop > Bee > Hive > Flower)
  // =========================================================================

  public hitTest(clientX: number, clientY: number): HitTarget | null {
    const snap = this.snapshot;
    if (!snap) return null;
    const scale = this.getScale();

    // 1. Airdrop (highest priority so it's joyful and effortless to click!)
    if (snap.airdrop) {
      const pos = this.getAirdropScreenPos(snap.airdrop);
      const r = BASE_AIRDROP_SIZE * scale * 0.78;
      if (Math.hypot(clientX - pos.x, clientY - pos.y) <= r) {
        return { kind: 'airdrop', id: snap.airdrop.id, x: pos.x, y: pos.y };
      }
    }

    // 2. Deployed Bees (check top-most / highest Y first; generous radius especially if frozen!)
    const deployed = snap.bees
      .filter((b) => b.hiveId !== null)
      .map((b) => ({ bee: b, vis: this.beeVisuals.get(b.id) }))
      .filter((x): x is { bee: BeeEntity; vis: BeeVisual } => Boolean(x.vis?.initialized))
      .sort((a, b) => b.vis.y - a.vis.y);

    for (const { bee, vis } of deployed) {
      const isCold = bee.frost >= 50;
      const hitR = BASE_BEE_SIZE * scale * (isCold ? 0.68 : 0.6);
      if (Math.hypot(clientX - vis.x, clientY - vis.y) <= hitR) {
        return { kind: 'bee', id: bee.id, beeType: bee.type, x: vis.x, y: vis.y };
      }
    }

    // 3. Hives
    const hivesSorted = [...snap.hives]
      .map((h) => ({ hive: h, pos: this.getHiveScreenPos(h) }))
      .sort((a, b) => b.pos.y - a.pos.y);

    for (const { hive, pos } of hivesSorted) {
      const halfW = BASE_HIVE_SIZE * scale * 0.56;
      const halfH = BASE_HIVE_SIZE * scale * 0.56;
      if (Math.abs(clientX - pos.x) <= halfW && Math.abs(clientY - pos.y) <= halfH) {
        return { kind: 'hive', id: hive.id, hiveType: hive.type, x: pos.x, y: pos.y };
      }
    }

    // 4. Flowers
    const flowersSorted = [...snap.flowers]
      .map((f) => ({ flower: f, pos: this.getFlowerScreenPos(f) }))
      .sort((a, b) => b.pos.y - a.pos.y);

    for (const { flower, pos } of flowersSorted) {
      const halfW = BASE_FLOWER_SIZE * scale * 0.58;
      const halfH = BASE_FLOWER_SIZE * scale * 0.58;
      if (Math.abs(clientX - pos.x) <= halfW && Math.abs(clientY - pos.y) <= halfH) {
        return { kind: 'flower', id: flower.id, flowerType: flower.type, x: pos.x, y: pos.y };
      }
    }

    return null;
  }

  // =========================================================================
  // Master Render Pipeline
  // =========================================================================

  public render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const snap = this.snapshot;
    if (!snap) return;

    const showHover = !snap.settings.clickThroughLock;

    // 1. Flowers (sorted back-to-front by Y)
    const flowersOrdered = [...snap.flowers]
      .map((f) => ({ flower: f, pos: this.getFlowerScreenPos(f) }))
      .sort((a, b) => a.pos.y - b.pos.y);

    for (const { flower, pos } of flowersOrdered) {
      const isHovered =
        showHover && this.hoveredTarget?.kind === 'flower' && this.hoveredTarget.id === flower.id;
      const isDragging =
        this.dragState?.active && this.dragState.kind === 'flower' && this.dragState.id === flower.id;
      this.drawFlower(ctx, flower, pos, snap, isHovered, Boolean(isDragging));
    }

    // 2. Hives (sorted back-to-front by Y)
    const hivesOrdered = [...snap.hives]
      .map((h) => ({ hive: h, pos: this.getHiveScreenPos(h) }))
      .sort((a, b) => a.pos.y - b.pos.y);

    for (const { hive, pos } of hivesOrdered) {
      const isHovered =
        showHover && this.hoveredTarget?.kind === 'hive' && this.hoveredTarget.id === hive.id;
      const isDragging =
        this.dragState?.active && this.dragState.kind === 'hive' && this.dragState.id === hive.id;
      this.drawHive(ctx, hive, pos, snap, isHovered, Boolean(isDragging));
    }

    // 3. Deployed Bees (sorted back-to-front by Y)
    const beesOrdered = snap.bees
      .filter((b) => b.hiveId !== null)
      .map((b) => ({ bee: b, vis: this.beeVisuals.get(b.id) }))
      .filter((x): x is { bee: BeeEntity; vis: BeeVisual } => Boolean(x.vis?.initialized))
      .sort((a, b) => a.vis.y - b.vis.y);

    for (const { bee, vis } of beesOrdered) {
      const isHovered =
        showHover && this.hoveredTarget?.kind === 'bee' && this.hoveredTarget.id === bee.id;
      this.drawBee(ctx, bee, vis, snap, isHovered);
    }

    // 4. Closure's Honey Airdrop
    if (snap.airdrop) {
      const isHovered = showHover && this.hoveredTarget?.kind === 'airdrop';
      this.drawAirdrop(ctx, snap.airdrop, isHovered);
    }

    // 5. Particles, Floating Harvest Numbers & PRTS Speech Bubbles
    this.vfx.render(ctx, this.posResolver);
  }

  // =========================================================================
  // Flower Rendering
  // =========================================================================

  private drawFlower(
    ctx: CanvasRenderingContext2D,
    flower: FlowerEntity,
    pos: WorldPoint,
    snap: GameSnapshot,
    isHovered: boolean,
    isDragging: boolean,
  ): void {
    const scale = this.getScale();
    const size = BASE_FLOWER_SIZE * scale;
    const fv = this.ensureFlowerVisual(flower.id);
    const sway = Math.sin(this.elapsed * 1.95 + fv.swayPhase) * 0.07;
    const bounceLift = fv.bounce > 0 ? Math.sin(fv.bounce * Math.PI) * 7 * scale : 0;
    const liftY = (isDragging ? -6 * scale : 0) - bounceLift;

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y + liftY));

    // Soft ground shadow
    ctx.fillStyle = isDragging ? 'rgba(12, 16, 22, 0.20)' : 'rgba(12, 16, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.42 - liftY * 0.5, size * 0.34, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle flower glow aura
    const glowColor = FLOWER_POLLEN_COLORS[flower.type] ?? '#ffd966';
    const grad = ctx.createRadialGradient(0, -size * 0.08, 2, 0, -size * 0.08, size * 0.62);
    grad.addColorStop(0, `${glowColor}38`);
    grad.addColorStop(1, `${glowColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -size * 0.08, size * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Pivot gently around stem base
    ctx.save();
    ctx.translate(0, size * 0.38);
    ctx.rotate(isDragging ? 0 : sway);
    ctx.translate(0, -size * 0.38);

    const spriteId = snap.catalog?.flowers?.[flower.type]?.spriteId ?? getFlowerSpriteId(flower.type);
    const img = this.sprites.get(spriteId);
    if (img) {
      this.sprites.drawSpriteCentered(ctx, img, size, size);
    } else {
      this.sprites.drawFallbackFlower(ctx, flower.type, size);
    }
    ctx.restore();

    if (isHovered || isDragging) {
      this.drawTacticalBrackets(ctx, size * 0.54, size * 0.54, isDragging ? '#f8e081' : '#38d9c0');
      const catalogName =
        snap.catalog?.flowers?.[flower.type]?.name ?? FLOWER_TYPE_LABELS[flower.type] ?? '生态花卉';
      const hint = snap.settings.layoutLocked ? catalogName : `${catalogName} · 拖拽移动`;
      this.drawCompactTag(ctx, 0, -size * 0.68, hint, '#38d9c0', undefined, pos.x, pos.y + liftY);
    }

    ctx.restore();
  }

  // =========================================================================
  // Hive Rendering
  // =========================================================================

  private drawHive(
    ctx: CanvasRenderingContext2D,
    hive: HiveEntity,
    pos: WorldPoint,
    snap: GameSnapshot,
    isHovered: boolean,
    isDragging: boolean,
  ): void {
    const scale = this.getScale();
    const size = BASE_HIVE_SIZE * scale;
    const hv = this.ensureHiveVisual(hive.id);
    const stats = snap.computedHives[hive.id];
    const liftY = isDragging ? -7 * scale : 0;

    const frozenCount = stats?.frozenCount ?? 0;
    const chilledCount = stats?.chilledCount ?? 0;
    const beeCount = stats?.beeCount ?? 0;
    const hasFrostDanger = hive.type === 'ice' && (frozenCount > 0 || chilledCount > 0);
    const showFrostBadge = hasFrostDanger && snap.settings.showFrostAlerts;

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y + liftY));

    // Soft ground shadow
    ctx.fillStyle = isDragging ? 'rgba(10, 14, 20, 0.22)' : 'rgba(10, 14, 20, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.44 - liftY * 0.5, size * 0.42, size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hive-specific ambient aura
    if (hive.type === 'farsight') {
      const pulse = 0.72 + 0.28 * Math.sin(this.elapsed * 2.8);
      const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, size * 0.78);
      grad.addColorStop(0, `rgba(248, 224, 129, ${0.32 * pulse})`);
      grad.addColorStop(0.55, `rgba(56, 232, 212, ${0.18 * pulse})`);
      grad.addColorStop(1, 'rgba(56, 232, 212, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
      ctx.fill();
    } else if (hive.type === 'ice') {
      const isWarm = hive.hasWarmer && hive.warmerOn;
      const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, size * 0.78);
      if (isWarm) {
        const pulse = 0.78 + 0.22 * Math.sin(this.elapsed * 3.4);
        grad.addColorStop(0, `rgba(255, 174, 51, ${0.34 * pulse})`);
        grad.addColorStop(0.55, `rgba(125, 226, 252, ${0.18 * pulse})`);
        grad.addColorStop(1, 'rgba(125, 226, 252, 0)');
      } else {
        grad.addColorStop(0, 'rgba(125, 226, 252, 0.30)');
        grad.addColorStop(0.65, 'rgba(77, 184, 240, 0.12)');
        grad.addColorStop(1, 'rgba(77, 184, 240, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }

    // Swift Tier-3 8-Neighbor Resonance Ring!
    if (stats?.swiftTier3Active) {
      ctx.save();
      ctx.rotate(this.elapsed * 0.7);
      ctx.strokeStyle = 'rgba(56, 217, 192, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Frost Warning Pulse Ring on Ice Hive
    if (showFrostBadge) {
      const alertPulse = 0.5 + 0.5 * Math.sin(this.elapsed * (frozenCount > 0 ? 6.5 : 3.5));
      ctx.strokeStyle =
        frozenCount > 0
          ? `rgba(228, 86, 106, ${0.45 + 0.5 * alertPulse})`
          : `rgba(125, 226, 252, ${0.4 + 0.45 * alertPulse})`;
      ctx.lineWidth = frozenCount > 0 ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, size * (0.58 + alertPulse * 0.08), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Target-lock Beacon Pulse (triggered by clicking HUD freeze alert badge)
    if (hv.beaconPulse > 0) {
      const bp = (hv.beaconPulse % 0.65) / 0.65;
      ctx.strokeStyle = `rgba(228, 86, 106, ${bp})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, size * (0.55 + (1 - bp) * 0.65), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pat wobble squash-and-stretch transform
    ctx.save();
    if (hv.patShake > 0) {
      const s = hv.patShake;
      const rot = Math.sin(s * Math.PI * 5) * 0.14 * s;
      const sx = 1 + Math.sin(s * Math.PI * 3) * 0.1 * s;
      const sy = 1 - Math.sin(s * Math.PI * 3) * 0.08 * s;
      ctx.rotate(rot);
      ctx.scale(sx, sy);
    }

    const spriteId = snap.catalog?.hives?.[hive.type]?.spriteId ?? getHiveSpriteId(hive.type);
    const img = this.sprites.get(spriteId);
    if (img) {
      this.sprites.drawSpriteCentered(ctx, img, size, size);
    } else {
      this.sprites.drawFallbackHive(ctx, hive.type, size);
    }
    ctx.restore();

    // Originium Warmer installed badge (Ice Hive)
    if (hive.type === 'ice' && hive.hasWarmer) {
      const bSize = Math.round(18 * scale);
      const bx = Math.round(size * 0.34);
      const by = Math.round(size * 0.28);
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, bSize * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = hive.warmerOn ? 'rgba(255, 138, 43, 0.92)' : 'rgba(42, 48, 58, 0.85)';
      ctx.fill();
      ctx.strokeStyle = hive.warmerOn ? '#fff39c' : '#7c8ba1';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const heaterImg = this.sprites.get(ICON_SPRITES.heater);
      if (heaterImg) {
        ctx.translate(bx, by);
        ctx.globalAlpha = hive.warmerOn ? 1 : 0.45;
        this.sprites.drawSpriteCentered(ctx, heaterImg, bSize * 0.85, bSize * 0.85);
      }
      ctx.restore();
    }

    // Always-visible ultra-subtle hive status pip pill underneath
    const pipY = size * 0.56;
    if (showFrostBadge) {
      const label = frozenCount > 0 ? `❄ ${frozenCount} 冻结!` : `❄ ${chilledCount} 低温`;
      this.drawCompactTag(
        ctx,
        0,
        pipY,
        label,
        frozenCount > 0 ? '#e4566a' : '#7de2fc',
        undefined,
        pos.x,
        pos.y + liftY,
      );
    } else if (isHovered || isDragging) {
      // Hover card takes precedence below
    } else {
      this.drawMiniHivePip(ctx, 0, pipY, hive.type, beeCount, stats?.swiftTier3Active ?? false);
    }

    // Hover tactical reticle & rich label
    if (isHovered || isDragging) {
      const color =
        hive.type === 'ice' ? '#7de2fc' : hive.type === 'farsight' ? '#f8e081' : '#38d9c0';
      this.drawTacticalBrackets(ctx, size * 0.56, size * 0.56, isDragging ? '#f8e081' : color);

      const honeyRate = stats ? `${formatAmount(stats.estHoneyPerSec)}/s` : '0/s';
      const icePart =
        hive.type === 'ice' && stats ? ` · ❄${formatAmount(stats.estIceHoneyPerSec)}/s` : '';
      const header = `${hive.name} [${beeCount}/12] · 🍯${honeyRate}${icePart}`;
      const subHint =
        hive.type === 'ice'
          ? hive.patCooldownSec > 0.1
            ? `轻拍冷却 ${Math.ceil(hive.patCooldownSec)}s · 双击编队`
            : '单击轻拍除霜 · 双击打开编队'
          : snap.settings.layoutLocked
            ? '双击打开 4×3 编队终端'
            : '双击打开编队 · 拖拽摆放位置';

      this.drawTwoLineTag(ctx, 0, -size * 0.72, header, subHint, color, pos.x, pos.y + liftY);
    }

    ctx.restore();
  }

  private drawMiniHivePip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    type: HiveEntity['type'],
    beeCount: number,
    swiftTier3: boolean,
  ): void {
    const accent = type === 'ice' ? '#7de2fc' : type === 'farsight' ? '#f8e081' : '#38d9c0';
    const text = swiftTier3 ? `⚡ ${beeCount}/12` : `${beeCount}/12`;

    ctx.save();
    ctx.font = `700 10px 'Consolas', 'Segoe UI', monospace`;
    const tw = ctx.measureText(text).width;
    const w = Math.ceil(tw + 12);
    const h = 15;
    const rx = Math.round(x - w / 2);
    const ry = Math.round(y - h / 2);

    ctx.fillStyle = 'rgba(18, 21, 27, 0.76)';
    ctx.fillRect(rx, ry, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(rx, ry, 2, h);

    ctx.fillStyle = '#e8edf5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, Math.round(x + 1), Math.round(y + 0.5));
    ctx.restore();
  }

  // =========================================================================
  // Bee Rendering (2-frame flap, horizontal flip, E1/E2, Chilled & Frozen!)
  // =========================================================================

  private drawBee(
    ctx: CanvasRenderingContext2D,
    bee: BeeEntity,
    vis: BeeVisual,
    snap: GameSnapshot,
    isHovered: boolean,
  ): void {
    const scale = this.getScale();
    const size = BASE_BEE_SIZE * scale;
    const stats = snap.computedBees[bee.id];
    const hive = snap.hives.find((h) => h.id === bee.hiveId);

    const isFrozen = bee.frost >= 100 || stats?.frostState === 'frozen';
    const isChilled = !isFrozen && (bee.frost >= 50 || stats?.frostState === 'chilled');
    const isCarryingHoney = !isFrozen && vis.visualProgress >= 0.55 && vis.visualProgress < 0.97;

    // Shiver / pet bounce / hit knock offsets
    let offsetX = 0;
    let offsetY = 0;

    if (isChilled) {
      offsetX += Math.sin(this.elapsed * 46 + vis.bobPhase) * 1.8 * scale;
      offsetY += Math.cos(this.elapsed * 38 + vis.bobPhase) * 0.9 * scale;
    } else if (isFrozen) {
      // Periodic tiny strained rattle inside the ice cube
      const cycle = (this.elapsed + vis.bobPhase) % 2.1;
      if (cycle < 0.28) {
        offsetX += Math.sin(cycle * 90) * 1.7 * scale;
      }
    }

    if (vis.petBounce > 0) {
      offsetY -= Math.sin(vis.petBounce * Math.PI) * 13 * scale;
    }
    if (vis.hitShake > 0) {
      offsetX += Math.sin(vis.hitShake * Math.PI * 5) * 4.5 * scale * vis.hitShake;
    }

    ctx.save();
    ctx.translate(Math.round(vis.x + offsetX), Math.round(vis.y + offsetY));

    // Soft drop shadow
    ctx.fillStyle = 'rgba(10, 14, 20, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.44 - Math.min(0, offsetY * 0.4), size * 0.3, size * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // E1 / E2 Aura & Evolve Burst Glow
    if (bee.elite === 2 || vis.evolveGlow > 0) {
      const pulse = 0.78 + 0.22 * Math.sin(this.elapsed * 4.5 + vis.bobPhase);
      const r = size * (vis.evolveGlow > 0 ? 0.95 : 0.72);
      const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, r);
      grad.addColorStop(0, `rgba(255, 240, 145, ${0.46 * pulse})`);
      grad.addColorStop(0.55, `rgba(248, 200, 76, ${0.22 * pulse})`);
      grad.addColorStop(1, 'rgba(56, 232, 212, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Tiny orbiting E2 golden-cyan crown sparks
      const a = this.elapsed * 2.6 + vis.bobPhase;
      ctx.fillStyle = '#fff49e';
      ctx.fillRect(Math.round(Math.cos(a) * size * 0.48) - 1, Math.round(Math.sin(a) * size * 0.26 - size * 0.34) - 1, 3, 3);
      ctx.fillStyle = '#38e8d4';
      ctx.fillRect(Math.round(Math.cos(a + Math.PI) * size * 0.48) - 1, Math.round(Math.sin(a + Math.PI) * size * 0.26 - size * 0.34) - 1, 3, 3);
    } else if (bee.elite === 1) {
      const pulse = 0.75 + 0.25 * Math.sin(this.elapsed * 3.4 + vis.bobPhase);
      const grad = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.62);
      grad.addColorStop(0, `rgba(130, 224, 255, ${0.30 * pulse})`);
      grad.addColorStop(0.6, `rgba(248, 224, 129, ${0.14 * pulse})`);
      grad.addColorStop(1, 'rgba(130, 224, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm Immunity cozy ring (after thawing!)
    if (bee.warmImmunitySec > 0 && !isFrozen) {
      const p = 0.55 + 0.45 * Math.sin(this.elapsed * 5.0);
      ctx.strokeStyle = `rgba(255, 190, 92, ${0.5 * p})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Chilled / Frozen cold halo
    if (isFrozen || isChilled) {
      const grad = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.68);
      grad.addColorStop(0, isFrozen ? 'rgba(140, 232, 255, 0.48)' : 'rgba(125, 226, 252, 0.32)');
      grad.addColorStop(1, 'rgba(77, 184, 240, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.68, 0, Math.PI * 2);
      ctx.fill();
    }

    // Carrying Honey Drop tucked beneath returning bee!
    if (isCarryingHoney) {
      const isIceDrop = hive?.type === 'ice';
      const dropX = (vis.facingRight ? 2 : -2) * scale;
      const dropY = size * 0.34;
      const ds = Math.max(4, Math.round(6 * scale));
      ctx.save();
      ctx.fillStyle = isIceDrop ? '#7de2fc' : '#f8cb42';
      ctx.strokeStyle = isIceDrop ? '#1a385e' : '#451c1e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(dropX, dropY, ds * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(dropX - ds * 0.22), Math.round(dropY - ds * 0.26), 2, 2);
      ctx.restore();
    }

    // Draw Bee Sprite (with 2-frame wing flapping + clean horizontal flip)
    const flap = !isFrozen && Math.floor(vis.wingTimer) % 2 === 1;
    const catBee = snap.catalog?.bees?.[bee.type];
    const spriteId = flap
      ? (catBee?.flapSpriteId ?? getBeeSpriteId(bee.type, true))
      : (catBee?.spriteId ?? getBeeSpriteId(bee.type, false));
    const beeImg = this.sprites.get(spriteId) ?? this.sprites.get(getBeeSpriteId(bee.type, false));

    const chillRatio = isChilled ? clamp((bee.frost - 50) / 50, 0, 1) : 0;
    const tintColor = isFrozen ? '#8be3ff' : isChilled ? '#7de2fc' : undefined;
    const tintAlpha = isFrozen ? 0.36 : isChilled ? 0.26 + chillRatio * 0.24 : 0;

    ctx.save();
    if (vis.facingRight) {
      ctx.scale(-1, 1);
    }

    if (beeImg) {
      this.sprites.drawSpriteCentered(ctx, beeImg, size, size, tintColor, tintAlpha);
    } else if (isFrozen) {
      const frozenStandalone = this.sprites.get(ICON_SPRITES.frozenBee);
      if (frozenStandalone) {
        this.sprites.drawSpriteCentered(ctx, frozenStandalone, size, size);
      } else {
        this.sprites.drawFallbackBee(ctx, bee.type, size, false);
      }
    } else {
      this.sprites.drawFallbackBee(ctx, bee.type, size, flap);
    }
    ctx.restore();

    // Composite Crystalline Ice-Block Overlay (`overlay-frozen.svg`) when FROZEN!
    if (isFrozen) {
      const iceOverlay = this.sprites.get(ICON_SPRITES.frozenOverlay);
      const iceSize = size * 1.12;
      if (iceOverlay) {
        this.sprites.drawSpriteCentered(ctx, iceOverlay, iceSize, iceSize);
      } else {
        this.sprites.drawFallbackFrozenOverlay(ctx, iceSize);
      }

      // Subtle animated glint on ice corner
      const glint = 0.5 + 0.5 * Math.sin(this.elapsed * 5.2 + vis.bobPhase);
      if (glint > 0.65) {
        const gx = Math.round(-size * 0.32);
        const gy = Math.round(-size * 0.32);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx - 3, gy, 7, 1);
        ctx.fillRect(gx, gy - 3, 1, 7);
      }
    }

    // E1 / E2 Miniature Elite Crest Badge (kept unflipped!)
    if (bee.elite >= 1) {
      const badgeId = bee.elite === 2 ? ICON_SPRITES.elite2 : ICON_SPRITES.elite1;
      const badgeImg = this.sprites.get(badgeId);
      const bSize = Math.round(14 * scale);
      const bx = Math.round(size * 0.34);
      const by = Math.round(-size * 0.32);
      if (badgeImg) {
        ctx.save();
        ctx.translate(bx, by);
        this.sprites.drawSpriteCentered(ctx, badgeImg, bSize, bSize);
        ctx.restore();
      } else {
        ctx.fillStyle = bee.elite === 2 ? '#f8e081' : '#7de2fc';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      }
    }

    // Mini Frost Progress Bar when Chilled or Frozen (or visible cold buildup > 15)
    if (bee.frost >= 15) {
      const barW = Math.round(28 * scale);
      const barH = 4;
      const bx = Math.round(-barW / 2);
      const by = Math.round(size * 0.52);
      const pct = clamp(bee.frost / 100, 0, 1);

      ctx.fillStyle = 'rgba(15, 22, 32, 0.85)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = isFrozen ? '#e4566a' : isChilled ? '#7de2fc' : '#56b4e9';
      ctx.fillRect(bx, by, Math.round(barW * pct), barH);
    }

    // Hover Feedback & Frozen "点我解冻" Hint!
    const originX = vis.x + offsetX;
    const originY = vis.y + offsetY;
    if (isHovered) {
      const accent = isFrozen ? '#7de2fc' : isChilled ? '#7de2fc' : '#f8e081';
      this.drawTacticalBrackets(ctx, size * 0.56, size * 0.56, accent);

      if (isFrozen) {
        this.drawCompactTag(ctx, 0, -size * 0.72, '❄ 点我解冻!', '#7de2fc', '#e4566a', originX, originY);
      } else if (isChilled) {
        this.drawCompactTag(
          ctx,
          0,
          -size * 0.72,
          `❄ 寒冷 ${Math.round(bee.frost)}% · 点击搓暖`,
          '#7de2fc',
          undefined,
          originX,
          originY,
        );
      } else {
        const name = snap.catalog?.bees?.[bee.type]?.name ?? BEE_TYPE_LABELS[bee.type];
        const tierStr = bee.elite > 0 ? ` E${bee.elite}` : '';
        this.drawCompactTag(ctx, 0, -size * 0.72, `${name}${tierStr} · 左键互动`, '#f8e081', undefined, originX, originY);
      }
    } else if (isFrozen && snap.settings.showFrostAlerts) {
      // Gentle compact pulsing ice icon above frozen bees so player notices immediately
      const bob = Math.sin(this.elapsed * 4.5 + vis.bobPhase) * 2;
      this.drawCompactTag(ctx, 0, -size * 0.68 + bob, '❄ 解冻', '#7de2fc', undefined, originX, originY);
    }

    ctx.restore();
  }

  // =========================================================================
  // Closure's Honey Airdrop Parachute & Crate
  // =========================================================================

  private drawAirdrop(
    ctx: CanvasRenderingContext2D,
    airdrop: AirdropEntity,
    isHovered: boolean,
  ): void {
    const scale = this.getScale();
    const pos = this.getAirdropScreenPos(airdrop);
    const swayAngle = Math.sin(this.elapsed * 1.55) * 0.11;
    const pulse = 0.6 + 0.4 * Math.sin(this.elapsed * 4.2);

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y));

    // Golden beacon glow behind airdrop
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 44 * scale);
    grad.addColorStop(0, `rgba(248, 224, 129, ${0.42 * pulse})`);
    grad.addColorStop(0.6, `rgba(56, 217, 192, ${0.18 * pulse})`);
    grad.addColorStop(1, 'rgba(56, 217, 192, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 44 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Expanding subtle beacon ring
    const ringT = (this.elapsed * 0.75) % 1;
    ctx.strokeStyle = `rgba(248, 224, 129, ${(1 - ringT) * 0.65})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 4 * scale, (18 + ringT * 26) * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(swayAngle);

    // Pixel Parachute Canopy
    const pw = 42 * scale;
    const py = -22 * scale;
    ctx.fillStyle = '#1b2029';
    ctx.beginPath();
    ctx.arc(0, py + 4 * scale, pw * 0.54, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8e081';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Parachute gold & cyan stripes
    ctx.fillStyle = '#f8e081';
    ctx.beginPath();
    ctx.arc(0, py + 4 * scale, pw * 0.24, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38d9c0';
    ctx.fillRect(Math.round(-pw * 0.44), Math.round(py + 1 * scale), Math.round(pw * 0.88), Math.max(2, Math.round(3 * scale)));

    // Suspension ropes
    ctx.strokeStyle = '#d4dce8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-pw * 0.44, py + 4 * scale);
    ctx.lineTo(-10 * scale, 2 * scale);
    ctx.moveTo(pw * 0.44, py + 4 * scale);
    ctx.lineTo(10 * scale, 2 * scale);
    ctx.moveTo(0, py + 4 * scale);
    ctx.lineTo(0, 2 * scale);
    ctx.stroke();

    // Rhodes Supply Crate
    const cw = Math.round(28 * scale);
    const ch = Math.round(24 * scale);
    const cx = -Math.round(cw / 2);
    const cy = Math.round(2 * scale);

    ctx.fillStyle = '#222834';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = isHovered ? '#fff49e' : '#f8e081';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cw, ch);

    // Corner rivets
    ctx.fillStyle = '#38d9c0';
    ctx.fillRect(cx + 2, cy + 2, 3, 3);
    ctx.fillRect(cx + cw - 5, cy + 2, 3, 3);
    ctx.fillRect(cx + 2, cy + ch - 5, 3, 3);
    ctx.fillRect(cx + cw - 5, cy + ch - 5, 3, 3);

    // Honey drop emblem on crate
    const honeyIcon = this.sprites.get(ICON_SPRITES.honey);
    if (honeyIcon) {
      ctx.save();
      ctx.translate(0, cy + ch / 2);
      this.sprites.drawSpriteCentered(ctx, honeyIcon, 16 * scale, 16 * scale);
      ctx.restore();
    } else {
      ctx.fillStyle = '#f8e081';
      ctx.fillRect(-4 * scale, cy + 6 * scale, 8 * scale, 10 * scale);
    }

    ctx.restore();

    if (isHovered) {
      this.drawTacticalBrackets(ctx, 32 * scale, 34 * scale, '#fff49e');
    }

    const sec = Math.max(0, Math.ceil(airdrop.remainingSec));
    const label = isHovered ? `点击领取空投 (+${formatAmount(airdrop.rewardHoney)})` : `可露希尔空投 ${sec}s`;
    this.drawCompactTag(ctx, 0, 36 * scale, label, '#f8e081', undefined, pos.x, pos.y);

    ctx.restore();
  }

  // =========================================================================
  // Arknights Tactical UI Helpers on Canvas
  // =========================================================================

  private drawTacticalBrackets(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    color: string,
  ): void {
    const len = Math.max(7, Math.round(Math.min(hw, hh) * 0.34));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(-hw, -hh + len);
    ctx.lineTo(-hw, -hh);
    ctx.lineTo(-hw + len, -hh);
    // Top-right
    ctx.moveTo(hw - len, -hh);
    ctx.lineTo(hw, -hh);
    ctx.lineTo(hw, -hh + len);
    // Bottom-right
    ctx.moveTo(hw, hh - len);
    ctx.lineTo(hw, hh);
    ctx.lineTo(hw - len, hh);
    // Bottom-left
    ctx.moveTo(-hw + len, hh);
    ctx.lineTo(-hw, hh);
    ctx.lineTo(-hw, hh - len);
    ctx.stroke();
    ctx.restore();
  }

  private drawCompactTag(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    accentColor: string,
    borderColor?: string,
    originX?: number,
    originY?: number,
  ): void {
    ctx.save();
    ctx.font = `600 11px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
    const tw = ctx.measureText(text).width;
    const w = Math.ceil(tw + 16);
    const h = 20;
    let rx = Math.round(x - w / 2);
    let ry = Math.round(y - h / 2);

    if (originX !== undefined && originY !== undefined) {
      const pad = 8;
      const clampedScreenX = clamp(originX + rx, pad, Math.max(pad, this.width - w - pad));
      const clampedScreenY = clamp(originY + ry, pad, Math.max(pad, this.height - h - pad));
      rx = Math.round(clampedScreenX - originX);
      ry = Math.round(clampedScreenY - originY);
    }

    ctx.fillStyle = 'rgba(18, 21, 27, 0.90)';
    ctx.fillRect(rx, ry, w, h);
    ctx.strokeStyle = borderColor ?? 'rgba(248, 224, 129, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, w - 1, h - 1);

    ctx.fillStyle = accentColor;
    ctx.fillRect(rx, ry, 3, h);

    ctx.fillStyle = '#f3f6fa';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, Math.round(rx + w / 2 + 1), Math.round(ry + h / 2 + 0.5));
    ctx.restore();
  }

  private drawTwoLineTag(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    title: string,
    subtitle: string,
    accentColor: string,
    originX?: number,
    originY?: number,
  ): void {
    ctx.save();
    ctx.font = `700 11px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
    const w1 = ctx.measureText(title).width;
    ctx.font = `500 10px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
    const w2 = ctx.measureText(subtitle).width;

    const w = Math.ceil(Math.max(w1, w2) + 20);
    const h = 34;
    let rx = Math.round(x - w / 2);
    let ry = Math.round(y - h / 2);

    if (originX !== undefined && originY !== undefined) {
      const pad = 8;
      const clampedScreenX = clamp(originX + rx, pad, Math.max(pad, this.width - w - pad));
      const clampedScreenY = clamp(originY + ry, pad, Math.max(pad, this.height - h - pad));
      rx = Math.round(clampedScreenX - originX);
      ry = Math.round(clampedScreenY - originY);
    }

    ctx.fillStyle = 'rgba(18, 21, 27, 0.93)';
    ctx.fillRect(rx, ry, w, h);
    ctx.strokeStyle = 'rgba(248, 224, 129, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, w - 1, h - 1);

    ctx.fillStyle = accentColor;
    ctx.fillRect(rx, ry, 3, h);

    const cx = Math.round(rx + w / 2 + 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 11px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(title, cx, Math.round(ry + 11));

    ctx.font = `500 10px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
    ctx.fillStyle = '#a8b5c7';
    ctx.fillText(subtitle, cx, Math.round(ry + 24));
    ctx.restore();
  }
}

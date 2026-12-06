/**
 * 60fps World Simulation, Bezier Flight Interpolation, Hit-Testing, and Canvas Renderer (v2.0).
 * Renders hives (including Ave Mujica FEVER stage & Ice Hive warnings), swaying flowers,
 * 2-frame wing-flapping bees (including Ave Mujica masquerade sprite, E1/E2, visualAura & frost states),
 * customizable Keeper Avatar (Doctor / Shu / Sakiko / Amiya / Custom), Closure's airdrop crate, and VFX.
 */

import {
  EQUIP_SPRITE_IDS,
  getAvatarSpriteId,
  getBeeEntitySpriteId,
  getFlowerSpriteId,
  getHiveSpriteId,
  ICON_SPRITES,
} from '../shared/assets';
import type {
  AirdropEntity,
  AvatarId,
  BeeEntity,
  BeeType,
  BeeVisualAura,
  FlowerEntity,
  FlowerType,
  GameEvent,
  GameSnapshot,
  HiveEntity,
  InvaderEntity,
  LostSoulsOrb,
  NectarTreatEntity,
  NormalizedPos,
} from '../shared/types';
import { SpriteBank } from './sprites';
import type {
  AvatarVisual,
  BeeVisual,
  BonfireVisual,
  DragState,
  FlowerVisual,
  HitTarget,
  HiveVisual,
  InvaderVisual,
  PendingCommitPos,
  SoulOrbVisual,
  WorldPoint,
} from './types';
import { formatAmount, VfxSystem, type EntityPosResolver } from './vfx';

const BASE_HIVE_SIZE = 72; // 24 * 3 exact pixel multiple
const BASE_FLOWER_SIZE = 48;
const BASE_BEE_SIZE = 40; // 20 * 2 exact pixel multiple
const BASE_AIRDROP_SIZE = 54;
const BASE_AVATAR_SIZE = 72; // 24 * 3 exact pixel multiple
const BASE_BONFIRE_SIZE = 72; // 24 * 3 exact pixel multiple
const BASE_INVADER_SIZE = 84; // menacing Dark Spirit boss hornet
const BASE_SOUL_ORB_SIZE = 52;
const BASE_TREAT_SIZE = 44;

const DEFAULT_AVATAR_POS: NormalizedPos = { x: 0.7, y: 0.86 };
const DEFAULT_BONFIRE_POS: NormalizedPos = { x: 0.56, y: 0.86 };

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

const AVATAR_FALLBACK_META: Record<AvatarId, { name: string; title: string; accent: string }> = {
  doctor: { name: '博士', title: '罗德岛指挥官', accent: '#38d9c0' },
  shu: { name: '黍', title: '炎国岁兽农神', accent: '#45e6c8' },
  sakiko: { name: '丰川祥子', title: 'Oblivionis · 颂乐主宰', accent: '#e62952' },
  amiya: { name: '阿米娅', title: '罗德岛领袖', accent: '#2fa89c' },
  morpheus: { name: '莫菲丝', title: '梦城堡主 · 塑灵术师', accent: '#a67cff' },
  custom: { name: '自定义博士', title: '自定义蜂场主', accent: '#f8e081' },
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
  private readonly avatarVisual: AvatarVisual = {
    bounce: 0,
    cheerGlow: 0,
    ambientTimer: 1.4,
    lastAvatarId: 'doctor',
  };
  private readonly bonfireVisual: BonfireVisual = {
    kindleFlash: 0,
    shake: 0,
    emberTimer: 0.2,
  };
  private readonly invaderVisual: InvaderVisual = {
    id: null,
    x: 0,
    y: 0,
    vx: 0,
    facingRight: false,
    orbitAngle: 0,
    parryRecoil: 0,
    parryFlash: 0,
    wispTimer: 0.15,
    initialized: false,
  };
  private readonly soulOrbVisual: SoulOrbVisual = {
    wispTimer: 0.2,
  };
  private treatSparkleTimer = 0.2;
  private lastTreatNibbles = 0;
  private lastTreatId: string | null = null;
  private attractedBeeIds = new Set<string>();
  private carltonEquipIds = new Set<string>();

  private hoveredTarget: HitTarget | null = null;
  private dragState: DragState | null = null;
  private pendingCommits: PendingCommitPos[] = [];
  private lastAirdropPos: WorldPoint | null = null;
  private lastInvaderPos: WorldPoint | null = null;
  private lastSoulOrbPos: WorldPoint | null = null;

  private readonly posResolver: EntityPosResolver;

  constructor(canvas: HTMLCanvasElement, sprites: SpriteBank) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) {
      throw new Error('Failed to acquire 2D context for #pet-canvas');
    }
    this.ctx = context;
    this.sprites = sprites;
    this.vfx = new VfxSystem(sprites);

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
      getAvatarPos: () => {
        if (!this.snapshot || this.snapshot.settings.showAvatar === false) return null;
        return this.getAvatarScreenPos(this.snapshot);
      },
      getBonfirePos: () => {
        if (!this.snapshot?.souls || this.snapshot.souls.difficulty === 'casual') return null;
        return this.getBonfireScreenPos(this.snapshot);
      },
      getInvaderPos: () => {
        if (this.snapshot?.souls?.invader && this.invaderVisual.initialized) {
          return { x: this.invaderVisual.x, y: this.invaderVisual.y };
        }
        return this.lastInvaderPos;
      },
      getSoulOrbPos: () => {
        if (this.snapshot?.souls?.lostSouls) {
          return this.getSoulOrbScreenPos(this.snapshot.souls.lostSouls);
        }
        return this.lastSoulOrbPos;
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
      onHiveFever: (id) => {
        const hv = this.ensureHiveVisual(id);
        hv.patShake = 1;
        hv.beaconPulse = 2.0;
      },
      onAvatarCheer: () => {
        this.avatarVisual.bounce = 1;
        this.avatarVisual.cheerGlow = 2.2;
      },
      onBonfireKindled: () => {
        this.bonfireVisual.kindleFlash = 2.0;
        this.bonfireVisual.shake = 1.0;
      },
      onInvaderParried: () => {
        this.invaderVisual.parryRecoil = 1.0;
        this.invaderVisual.parryFlash = 1.0;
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

  public commitDraggedPosition(
    kind: 'hive' | 'flower' | 'avatar' | 'bonfire',
    id: string,
    pos: NormalizedPos,
  ): void {
    const expiresAt = performance.now() + 1400;
    const idx = this.pendingCommits.findIndex((p) => p.kind === kind && p.id === id);
    if (idx >= 0) {
      this.pendingCommits[idx] = { kind, id, pos, expiresAt };
    } else {
      this.pendingCommits.push({ kind, id, pos, expiresAt });
    }
  }

  public pulseHiveBeacon(hiveId: string, color = '#e4566a'): void {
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
        color,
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

  public triggerAvatarClickVisual(): void {
    this.avatarVisual.bounce = 1;
    this.avatarVisual.cheerGlow = Math.max(this.avatarVisual.cheerGlow, 1.2);
  }

  public triggerBonfireClickVisual(): void {
    this.bonfireVisual.shake = 0.85;
  }

  public triggerInvaderParryVisual(): void {
    this.invaderVisual.parryRecoil = 1.0;
    this.invaderVisual.parryFlash = 1.0;
  }

  public showBonfireCostHint(costHoney: number): void {
    const pos = this.posResolver.getBonfirePos();
    if (!pos) return;
    this.vfx.spawnFloatingText({
      x: pos.x,
      y: pos.y - 36,
      vy: -24,
      text: `添薪需 ${formatAmount(costHoney)} 蜂蜜`,
      color: '#ffb48a',
      strokeColor: '#36130c',
      scale: 0.94,
      maxAge: 1.0,
      isCrit: false,
    });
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

  public getAvatarScreenPos(snap: GameSnapshot): WorldPoint {
    if (this.dragState?.active && this.dragState.kind === 'avatar') {
      return { x: this.dragState.currentX, y: this.dragState.currentY };
    }
    const pending = this.getPendingPos('avatar', 'avatar');
    const rawPos = pending ?? snap.settings.avatarPos ?? DEFAULT_AVATAR_POS;
    return this.normToScreen(rawPos);
  }

  public getBonfireScreenPos(snap: GameSnapshot): WorldPoint {
    if (this.dragState?.active && this.dragState.kind === 'bonfire') {
      return { x: this.dragState.currentX, y: this.dragState.currentY };
    }
    const pending = this.getPendingPos('bonfire', 'bonfire');
    const rawPos = pending ?? snap.souls?.bonfirePos ?? DEFAULT_BONFIRE_POS;
    return this.normToScreen(rawPos);
  }

  public getSoulOrbScreenPos(orb: LostSoulsOrb): WorldPoint {
    const base = this.normToScreen(orb.pos);
    const bob = Math.sin(this.elapsed * 2.9) * 7 * this.getScale();
    return { x: base.x, y: base.y + bob };
  }

  public getTreatScreenPos(treat: NectarTreatEntity): WorldPoint {
    return this.normToScreen(treat.pos);
  }

  /**
   * Computes a lively, unobstructed normalized desktop position near the player's
   * hives and flowers for dropping a Desktop Nectar Treat from the Mini HUD.
   */
  public getSmartTreatDropPos(): NormalizedPos {
    const snap = this.snapshot;
    if (!snap || (snap.hives.length === 0 && snap.flowers.length === 0)) {
      return { x: 0.62, y: 0.72 };
    }
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (const h of snap.hives) {
      sumX += h.pos.x;
      sumY += h.pos.y;
      count++;
    }
    for (const f of snap.flowers) {
      sumX += f.pos.x;
      sumY += f.pos.y;
      count++;
    }
    const cx = sumX / Math.max(1, count);
    const cy = sumY / Math.max(1, count);
    // Offset slightly upward/left with a gentle jitter so it lands in open flight space
    const jx = (Math.random() - 0.5) * 0.14;
    const jy = -0.08 + (Math.random() - 0.5) * 0.1;
    return {
      x: clamp(cx + jx, 0.12, 0.88),
      y: clamp(cy + jy, 0.16, 0.82),
    };
  }

  public getAirdropScreenPos(airdrop: AirdropEntity): WorldPoint {
    const base = this.normToScreen(airdrop.pos);
    const bob = Math.sin(this.elapsed * 2.2) * 8 * this.getScale();
    const swayX = Math.sin(this.elapsed * 1.35) * 6 * this.getScale();
    return { x: base.x + swayX, y: base.y + bob };
  }

  private getPendingPos(
    kind: 'hive' | 'flower' | 'avatar' | 'bonfire',
    id: string,
  ): NormalizedPos | null {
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

    const prevInvader = this.snapshot?.souls?.invader ?? null;
    if (prevInvader && !next.souls?.invader && this.invaderVisual.initialized) {
      this.lastInvaderPos = { x: this.invaderVisual.x, y: this.invaderVisual.y };
    }

    const prevOrb = this.snapshot?.souls?.lostSouls ?? null;
    if (prevOrb && !next.souls?.lostSouls) {
      this.lastSoulOrbPos = this.getSoulOrbScreenPos(prevOrb);
    }

    this.snapshot = next;
    this.sprites.preloadFromCatalog(next.catalog);

    // Index all Carlton Doll equip instance IDs for O(1) lookup per bee frame
    this.carltonEquipIds.clear();
    if (Array.isArray(next.equipInventory)) {
      for (const inst of next.equipInventory) {
        if (inst.itemId === 'carlton_doll') {
          this.carltonEquipIds.add(inst.id);
        }
      }
    }

    // Track Desktop Nectar Treat nibbles & compute up to 8 attracted swarming bees
    const treat = next.nectarTreat ?? null;
    if (!treat) {
      this.lastTreatId = null;
      this.lastTreatNibbles = 0;
      this.attractedBeeIds.clear();
    } else {
      const treatPos = this.getTreatScreenPos(treat);
      if (this.lastTreatId !== treat.id) {
        this.lastTreatId = treat.id;
        this.lastTreatNibbles = treat.nibbles;
        this.rebuildAttractedBees(next, treatPos);
      } else {
        if (treat.nibbles > this.lastTreatNibbles) {
          this.lastTreatNibbles = treat.nibbles;
          this.vfx.spawnTreatNibble(treatPos.x, treatPos.y);
        }
        if (this.attractedBeeIds.size < 8) {
          this.rebuildAttractedBees(next, treatPos);
        }
      }
    }

    // Sync Dark Spirit Invader anchor on spawn
    const nextInvader = next.souls?.invader ?? null;
    if (nextInvader && this.invaderVisual.id !== nextInvader.id) {
      const startPos = this.computeInvaderTargetPos(nextInvader, next);
      this.invaderVisual.id = nextInvader.id;
      this.invaderVisual.x = startPos.x;
      this.invaderVisual.y = startPos.y;
      this.invaderVisual.vx = 0;
      this.invaderVisual.parryRecoil = 0;
      this.invaderVisual.parryFlash = 0;
      this.invaderVisual.initialized = true;
    } else if (!nextInvader) {
      this.invaderVisual.id = null;
      this.invaderVisual.initialized = false;
    }

    // Pre-warm custom avatar cache if active
    if (next.settings.avatarId === 'custom') {
      this.sprites.getCustomAvatarImage(next.settings.customAvatarDataUrl);
    }
    if (next.settings.avatarId && next.settings.avatarId !== this.avatarVisual.lastAvatarId) {
      this.avatarVisual.lastAvatarId = next.settings.avatarId;
      this.avatarVisual.bounce = 0.85;
      this.avatarVisual.cheerGlow = 1.2;
    }

    // Clear confirmed pending drag commits if engine already caught up
    for (let i = this.pendingCommits.length - 1; i >= 0; i--) {
      const pc = this.pendingCommits[i];
      if (pc.kind === 'avatar') {
        const avPos = next.settings.avatarPos ?? DEFAULT_AVATAR_POS;
        if (Math.abs(avPos.x - pc.pos.x) < 0.015 && Math.abs(avPos.y - pc.pos.y) < 0.015) {
          this.pendingCommits.splice(i, 1);
        }
        continue;
      }
      if (pc.kind === 'bonfire') {
        const bfPos = next.souls?.bonfirePos ?? DEFAULT_BONFIRE_POS;
        if (Math.abs(bfPos.x - pc.pos.x) < 0.015 && Math.abs(bfPos.y - pc.pos.y) < 0.015) {
          this.pendingCommits.splice(i, 1);
        }
        continue;
      }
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

  private rebuildAttractedBees(snap: GameSnapshot, treatPos: WorldPoint): void {
    const candidates = snap.bees
      .filter((b) => b.hiveId !== null && b.frost < 100)
      .map((b) => {
        const vis = this.beeVisuals.get(b.id);
        const hive = snap.hives.find((h) => h.id === b.hiveId);
        const ref = vis?.initialized
          ? { x: vis.x, y: vis.y }
          : hive
            ? this.getHiveScreenPos(hive)
            : treatPos;
        return { id: b.id, dist: Math.hypot(ref.x - treatPos.x, ref.y - treatPos.y) };
      })
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 8);
    this.attractedBeeIds = new Set(candidates.map((c) => c.id));
  }

  private ensureHiveVisual(id: string): HiveVisual {
    let hv = this.hiveVisuals.get(id);
    if (!hv) {
      hv = {
        id,
        patShake: 0,
        beaconPulse: 0,
        ambientTimer: hashString(id) * 1.2,
        feverNoteTimer: hashString(`${id}:fv`) * 0.25,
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
        arcOffset: (h2 - 0.5) * 2.0,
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

    // Update Keeper Avatar visual timers
    if (this.avatarVisual.bounce > 0) {
      this.avatarVisual.bounce = Math.max(0, this.avatarVisual.bounce - dt * 2.6);
    }
    if (this.avatarVisual.cheerGlow > 0) {
      this.avatarVisual.cheerGlow = Math.max(0, this.avatarVisual.cheerGlow - dt);
    }
    if (snap.settings.showAvatar !== false && !snap.paused) {
      this.avatarVisual.ambientTimer -= dt;
      if (this.avatarVisual.ambientTimer <= 0) {
        this.avatarVisual.ambientTimer = 1.6 + Math.random() * 1.4;
        const avPos = this.getAvatarScreenPos(snap);
        this.vfx.spawnAvatarAmbient(avPos.x, avPos.y, snap.settings.avatarId ?? 'doctor');
      }
    }

    // Update Soulsborne Bonfire, Invader & Lost Souls Orb animations
    const souls = snap.souls;
    if (souls) {
      if (this.bonfireVisual.kindleFlash > 0) {
        this.bonfireVisual.kindleFlash = Math.max(0, this.bonfireVisual.kindleFlash - dt);
      }
      if (this.bonfireVisual.shake > 0) {
        this.bonfireVisual.shake = Math.max(0, this.bonfireVisual.shake - dt * 2.8);
      }
      if (souls.difficulty !== 'casual' && !snap.paused) {
        this.bonfireVisual.emberTimer -= dt;
        if (this.bonfireVisual.emberTimer <= 0) {
          const fuelRatio = clamp(souls.bonfireFuel / 100, 0, 1);
          const boosted = souls.bonfireLitUntil > snap.now || this.bonfireVisual.kindleFlash > 0;
          this.bonfireVisual.emberTimer =
            fuelRatio <= 0 ? 0.55 : boosted ? 0.08 : 0.14 + (1 - fuelRatio) * 0.25;
          const bfPos = this.getBonfireScreenPos(snap);
          this.vfx.spawnBonfireEmber(bfPos.x, bfPos.y, fuelRatio, boosted);
        }
      }

      if (souls.invader) {
        this.invaderVisual.orbitAngle += dt * 1.9;
        if (this.invaderVisual.parryRecoil > 0) {
          this.invaderVisual.parryRecoil = Math.max(0, this.invaderVisual.parryRecoil - dt * 3.8);
        }
        if (this.invaderVisual.parryFlash > 0) {
          this.invaderVisual.parryFlash = Math.max(0, this.invaderVisual.parryFlash - dt * 4.5);
        }
        const targetPos = this.computeInvaderTargetPos(souls.invader, snap);
        if (!this.invaderVisual.initialized) {
          this.invaderVisual.x = targetPos.x;
          this.invaderVisual.y = targetPos.y;
          this.invaderVisual.initialized = true;
        } else {
          const dx = targetPos.x - this.invaderVisual.x;
          const dy = targetPos.y - this.invaderVisual.y;
          if (dt > 0.0001) {
            this.invaderVisual.vx = this.invaderVisual.vx * 0.78 + (dx / dt) * 0.22;
            if (this.invaderVisual.vx > 14) this.invaderVisual.facingRight = true;
            else if (this.invaderVisual.vx < -14) this.invaderVisual.facingRight = false;
          }
          this.invaderVisual.x += dx * 0.18;
          this.invaderVisual.y += dy * 0.18;
        }
        this.invaderVisual.wispTimer -= dt;
        if (this.invaderVisual.wispTimer <= 0 && !snap.paused) {
          this.invaderVisual.wispTimer = 0.12;
          this.vfx.spawnInvaderWisp(this.invaderVisual.x, this.invaderVisual.y);
        }
      }

      if (souls.lostSouls && !snap.paused) {
        this.soulOrbVisual.wispTimer -= dt;
        if (this.soulOrbVisual.wispTimer <= 0) {
          this.soulOrbVisual.wispTimer = 0.16;
          const orbPos = this.getSoulOrbScreenPos(souls.lostSouls);
          this.vfx.spawnSoulWisp(orbPos.x, orbPos.y);
        }
      }
    }

    // Update Desktop Nectar Treat sparkles
    if (snap.nectarTreat && !snap.paused) {
      this.treatSparkleTimer -= dt;
      if (this.treatSparkleTimer <= 0) {
        this.treatSparkleTimer = 0.24 + Math.random() * 0.2;
        const tPos = this.getTreatScreenPos(snap.nectarTreat);
        this.vfx.spawnFlowerPollen(tPos.x, tPos.y - 6 * scale, Math.random() < 0.65 ? '#fff099' : '#38d9c0');
      }
    }

    // Update hives ambient animations & FEVER note storm
    for (const hive of snap.hives) {
      const hv = this.ensureHiveVisual(hive.id);
      const stats = snap.computedHives[hive.id];
      if (hv.patShake > 0) hv.patShake = Math.max(0, hv.patShake - dt * 2.4);
      if (hv.beaconPulse > 0) hv.beaconPulse = Math.max(0, hv.beaconPulse - dt);

      if (stats?.feverActive && !snap.paused) {
        hv.feverNoteTimer -= dt;
        if (hv.feverNoteTimer <= 0) {
          hv.feverNoteTimer = 0.17 + Math.random() * 0.14;
          const pos = this.getHiveScreenPos(hive);
          this.vfx.spawnFeverNotes(pos.x, pos.y, 1);
        }
      }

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
      const aura: BeeVisualAura = stats?.visualAura ?? 'none';

      if (bv.petBounce > 0) bv.petBounce = Math.max(0, bv.petBounce - dt * 2.5);
      if (bv.hitShake > 0) bv.hitShake = Math.max(0, bv.hitShake - dt * 3.2);
      if (bv.evolveGlow > 0) bv.evolveGlow = Math.max(0, bv.evolveGlow - dt);

      if (!snap.paused && !isFrozen) {
        const cycleSec =
          stats && Number.isFinite(stats.effectiveCycleSec) && stats.effectiveCycleSec > 0.2
            ? stats.effectiveCycleSec
            : 4.0;
        bv.visualProgress = (bv.visualProgress + dt / cycleSec) % 1;

        const speedMult = clamp(stats?.effectiveSpeedMult ?? 1, 0.4, 4.5);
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
        const follow = isFrozen ? 0.25 : 0.45;
        bv.x += dx * follow;
        bv.y += dy * follow;
      }

      // E1/E2 starlight trail, v2.0 visualAura motes, chilled snow & warm steam
      if (!snap.paused && !isFrozen) {
        bv.trailTimer -= dt;
        const needsTrail =
          bee.elite >= 1 || isChilled || bee.warmImmunitySec > 0 || aura !== 'none';
        if (needsTrail && bv.trailTimer <= 0) {
          bv.trailTimer =
            aura === 'gothic' ? 0.24 : bee.elite === 2 || aura !== 'none' ? 0.16 : 0.25;
          if (aura !== 'none') {
            this.vfx.spawnVisualAuraTrail(bv.x, bv.y, aura);
          }
          if (bee.elite >= 1 || isChilled || bee.warmImmunitySec > 0) {
            this.vfx.spawnBeeTrail(bv.x, bv.y, bee.elite, isChilled, bee.warmImmunitySec > 0);
          }
        }

        if (bv.visualProgress >= 0.45 && bv.visualProgress <= 0.55 && Math.random() < dt * 4.5) {
          this.vfx.spawnFlowerPollen(bv.x, bv.y + 4 * scale, '#fff099');
        }
      }
    }

    this.vfx.update(dt, snap, this.posResolver);
  }

  private computeBeePosition(bee: BeeEntity, bv: BeeVisual, snap: GameSnapshot): WorldPoint {
    const scale = this.getScale();

    // v2.1 Desktop Nectar Treat attraction: up to 8 active bees swarm & playfully nibble the candy!
    if (snap.nectarTreat && bee.frost < 100 && this.attractedBeeIds.has(bee.id)) {
      const treatPos = this.getTreatScreenPos(snap.nectarTreat);
      const orbitSpeed = 2.4 + (hashString(bee.id) - 0.5) * 0.9;
      const angle = this.elapsed * orbitSpeed + bv.bobPhase * 2;
      const dip = Math.max(0, Math.sin(this.elapsed * 3.8 + bv.bobPhase));
      const baseR = (26 + hashString(`${bee.id}:tr`) * 22) * scale;
      const r = baseR * (1 - dip * 0.42);
      const yLift = -10 * scale - Math.abs(Math.sin(this.elapsed * 5.2 + bv.bobPhase)) * 7 * scale;
      return {
        x: treatPos.x + Math.cos(angle) * r,
        y: treatPos.y + Math.sin(angle) * r * 0.62 + yLift,
      };
    }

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
      const localT = (p - 0.45) / 0.1;
      const sipX = Math.sin(localT * Math.PI * 2 + bv.bobPhase) * 4.5 * scale;
      const sipY = Math.abs(Math.sin(localT * Math.PI * 2)) * 5.5 * scale - 4 * scale;
      return {
        x: flowerAnchor.x + sipX,
        y: flowerAnchor.y + sipY,
      };
    }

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

  private computeInvaderTargetPos(invader: InvaderEntity, snap: GameSnapshot): WorldPoint {
    const scale = this.getScale();
    const targetHive = snap.hives.find((h) => h.id === invader.targetHiveId);
    const center = targetHive
      ? this.getHiveScreenPos(targetHive)
      : this.normToScreen(invader.pos);

    const a = this.invaderVisual.orbitAngle;
    const rx = 74 * scale;
    const ry = 36 * scale;
    const recoilLift = this.invaderVisual.parryRecoil * 26 * scale;
    return {
      x: clamp(center.x + Math.cos(a) * rx, 56 * scale, Math.max(56 * scale, this.width - 56 * scale)),
      y: clamp(
        center.y - 54 * scale + Math.sin(a * 2) * ry - recoilLift,
        74 * scale,
        Math.max(74 * scale, this.height - 64 * scale),
      ),
    };
  }

  // =========================================================================
  // Hit-Testing (strict priority: Invader > LostSouls > Airdrop > Bee > Avatar > Bonfire > Hive > Flower)
  // =========================================================================

  public hitTest(clientX: number, clientY: number): HitTarget | null {
    const snap = this.snapshot;
    if (!snap) return null;
    const scale = this.getScale();

    // 1. Dark Spirit Giant Hornet Invader (top priority for frantic Sekiro parrying!)
    if (snap.souls?.invader && this.invaderVisual.initialized) {
      const r = BASE_INVADER_SIZE * scale * 0.64;
      if (Math.hypot(clientX - this.invaderVisual.x, clientY - this.invaderVisual.y) <= r) {
        return {
          kind: 'invader',
          id: snap.souls.invader.id,
          x: this.invaderVisual.x,
          y: this.invaderVisual.y,
        };
      }
    }

    // 2. Lost Souls Orb (90s corpse-run honey recovery!)
    if (snap.souls?.lostSouls) {
      const orbPos = this.getSoulOrbScreenPos(snap.souls.lostSouls);
      const r = BASE_SOUL_ORB_SIZE * scale * 0.72;
      if (Math.hypot(clientX - orbPos.x, clientY - orbPos.y) <= r) {
        return {
          kind: 'lostSouls',
          id: snap.souls.lostSouls.id,
          x: orbPos.x,
          y: orbPos.y,
        };
      }
    }

    // 3. Airdrop
    if (snap.airdrop) {
      const pos = this.getAirdropScreenPos(snap.airdrop);
      const r = BASE_AIRDROP_SIZE * scale * 0.78;
      if (Math.hypot(clientX - pos.x, clientY - pos.y) <= r) {
        return { kind: 'airdrop', id: snap.airdrop.id, x: pos.x, y: pos.y };
      }
    }

    // 4. Deployed Bees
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

    // 5. Standing Keeper Avatar
    if (snap.settings.showAvatar !== false) {
      const avPos = this.getAvatarScreenPos(snap);
      const half = BASE_AVATAR_SIZE * scale * 0.52;
      if (Math.abs(clientX - avPos.x) <= half && Math.abs(clientY - avPos.y) <= half) {
        return { kind: 'avatar', id: 'avatar', x: avPos.x, y: avPos.y };
      }
    }

    // 6. Soulsborne Bonfire (visible when difficulty !== 'casual')
    if (snap.souls && snap.souls.difficulty !== 'casual') {
      const bfPos = this.getBonfireScreenPos(snap);
      const half = BASE_BONFIRE_SIZE * scale * 0.54;
      if (Math.abs(clientX - bfPos.x) <= half && Math.abs(clientY - bfPos.y) <= half) {
        return { kind: 'bonfire', id: 'bonfire', x: bfPos.x, y: bfPos.y };
      }
    }

    // 7. Hives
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

    // 8. Flowers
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

    // 1. Flowers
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

    // 2. Hives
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

    // 2b. Soulsborne Bonfire (visible whenever difficulty !== 'casual')
    if (snap.souls && snap.souls.difficulty !== 'casual') {
      const bfPos = this.getBonfireScreenPos(snap);
      const isHovered = showHover && this.hoveredTarget?.kind === 'bonfire';
      const isDragging = Boolean(this.dragState?.active && this.dragState.kind === 'bonfire');
      this.drawBonfire(ctx, bfPos, snap, isHovered, isDragging);
    }

    // 2c. Desktop Nectar Treat (golden candy pool on ground, bees swarm over it!)
    if (snap.nectarTreat) {
      this.drawNectarTreat(ctx, snap.nectarTreat, snap);
    }

    // 3. Standing Keeper Avatar (between hives and flying bees for natural foreground depth!)
    if (snap.settings.showAvatar !== false) {
      const avPos = this.getAvatarScreenPos(snap);
      const isHovered = showHover && this.hoveredTarget?.kind === 'avatar';
      const isDragging = Boolean(this.dragState?.active && this.dragState.kind === 'avatar');
      this.drawAvatar(ctx, avPos, snap, isHovered, isDragging);
    }

    // 4. Deployed Bees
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

    // 5. Closure's Honey Airdrop
    if (snap.airdrop) {
      const isHovered = showHover && this.hoveredTarget?.kind === 'airdrop';
      this.drawAirdrop(ctx, snap.airdrop, isHovered);
    }

    // 5b. Soulsborne Lost Souls Orb (90s recovery orb!)
    if (snap.souls?.lostSouls) {
      const isHovered = showHover && this.hoveredTarget?.kind === 'lostSouls';
      this.drawLostSoulsOrb(ctx, snap.souls.lostSouls, snap, isHovered);
    }

    // 5c. Soulsborne Dark Spirit Giant Hornet Invader (foreground boss!)
    if (snap.souls?.invader && this.invaderVisual.initialized) {
      const isHovered = showHover && this.hoveredTarget?.kind === 'invader';
      this.drawInvader(ctx, snap.souls.invader, snap, isHovered);
    }

    // 6. Particles, Floating Harvest Numbers, PRTS Speech Bubbles & Soulsborne Banners
    this.vfx.render(ctx, this.posResolver);
  }

  // =========================================================================
  // Soulsborne Bonfire, Dark Spirit Invader & Lost Souls Orb Rendering
  // =========================================================================

  private drawBonfire(
    ctx: CanvasRenderingContext2D,
    pos: WorldPoint,
    snap: GameSnapshot,
    isHovered: boolean,
    isDragging: boolean,
  ): void {
    const scale = this.getScale();
    const size = BASE_BONFIRE_SIZE * scale;
    const souls = snap.souls;
    const fuel = clamp(souls.bonfireFuel ?? 0, 0, 100);
    const fuelRatio = fuel / 100;
    const isLitBoost = souls.bonfireLitUntil > snap.now || this.bonfireVisual.kindleFlash > 0;
    const isExtinguished = fuel <= 0.1;
    const liftY = isDragging ? -7 * scale : 0;

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y + liftY));

    // Ground ash shadow
    ctx.fillStyle = isDragging ? 'rgba(10, 14, 20, 0.2)' : 'rgba(10, 14, 20, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.43 - liftY * 0.5, size * 0.44, size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dynamic firelight halo (scales with fuel; cold grey mist if extinguished!)
    const flicker = 0.85 + 0.15 * Math.sin(this.elapsed * 13.5) * Math.cos(this.elapsed * 7.2);
    if (isExtinguished) {
      const grad = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.72);
      grad.addColorStop(0, 'rgba(120, 136, 158, 0.24)');
      grad.addColorStop(1, 'rgba(80, 95, 118, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = size * (isLitBoost ? 1.05 : 0.58 + 0.32 * fuelRatio) * flicker;
      const grad = ctx.createRadialGradient(0, 0, size * 0.08, 0, 0, r);
      grad.addColorStop(0, `rgba(255, 224, 120, ${(isLitBoost ? 0.55 : 0.22 + 0.24 * fuelRatio) * flicker})`);
      grad.addColorStop(0.55, `rgba(255, 128, 36, ${(isLitBoost ? 0.3 : 0.12 + 0.14 * fuelRatio) * flicker})`);
      grad.addColorStop(1, 'rgba(232, 72, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing warmth ring during bonfireLitUntil (20s post-kindle buff)
    if (isLitBoost) {
      const p = 0.55 + 0.45 * Math.sin(this.elapsed * 4.6);
      ctx.strokeStyle = `rgba(255, 196, 82, ${0.42 + 0.4 * p})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, size * (0.64 + p * 0.06), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shake wobble when kindled/clicked
    ctx.save();
    if (this.bonfireVisual.shake > 0) {
      const s = this.bonfireVisual.shake;
      ctx.rotate(Math.sin(s * Math.PI * 5) * 0.1 * s);
      ctx.scale(1 + Math.sin(s * Math.PI * 2) * 0.08 * s, 1 - Math.sin(s * Math.PI * 2) * 0.06 * s);
    }

    const bfImg = this.sprites.get(ICON_SPRITES.bonfire);
    if (bfImg) {
      if (isExtinguished) {
        this.sprites.drawSpriteCentered(ctx, bfImg, size, size, '#3b4454', 0.62);
      } else {
        this.sprites.drawSpriteCentered(ctx, bfImg, size, size);
      }
    } else {
      this.sprites.drawFallbackBonfire(ctx, size, !isExtinguished);
    }
    ctx.restore();

    // NG+ Kindling Crown pip if NG+ > 0
    if (souls.ngPlusLevel > 0) {
      this.drawCompactTag(
        ctx,
        size * 0.34,
        -size * 0.4,
        `NG+${souls.ngPlusLevel}`,
        '#ffc95c',
        'rgba(255, 196, 82, 0.72)',
        pos.x,
        pos.y + liftY,
      );
    }

    // Compact Fuel Bar underneath bonfire (always visible in souls mode or when fuel < 95)
    const barY = size * 0.53;
    if (souls.difficulty === 'souls' || fuel < 95 || isHovered) {
      const bw = Math.round(44 * scale);
      const bh = 5;
      const bx = -Math.round(bw / 2);
      ctx.fillStyle = 'rgba(14, 16, 22, 0.88)';
      ctx.fillRect(bx - 1, Math.round(barY) - 1, bw + 2, bh + 2);
      ctx.fillStyle = isExtinguished ? '#64748b' : fuel < 35 ? '#ff5a36' : '#ffaa33';
      ctx.fillRect(bx, Math.round(barY), Math.round(bw * fuelRatio), bh);
    }

    if (isExtinguished && !isHovered) {
      this.drawCompactTag(
        ctx,
        0,
        barY + 15,
        '灰烬已冷 · 点击添薪',
        '#e4566a',
        'rgba(228, 86, 106, 0.75)',
        pos.x,
        pos.y + liftY,
      );
    } else if (souls.difficulty === 'souls' && fuel < 35 && !isHovered) {
      this.drawCompactTag(
        ctx,
        0,
        barY + 15,
        `🔥 余烬 ${Math.round(fuel)}%`,
        '#ff7b29',
        undefined,
        pos.x,
        pos.y + liftY,
      );
    }

    if (isHovered || isDragging) {
      const accent = isExtinguished ? '#e4566a' : '#ffaa33';
      this.drawTacticalBrackets(ctx, size * 0.54, size * 0.54, isDragging ? '#f8e081' : accent);
      const cost = snap.pricing?.kindleBonfireCost?.honey ?? 60;
      const title = isExtinguished
        ? '传火篝火 · 初火已熄!'
        : `传火篝火 · 燃料 ${Math.round(fuel)}%${souls.ngPlusLevel > 0 ? ` (NG+${souls.ngPlusLevel})` : ''}`;
      const subtitle = `🔥 点击添薪 (${formatAmount(cost)} 蜂蜜 · 补满原素瓶)${snap.settings.layoutLocked ? '' : ' · 拖拽'}`;
      this.drawTwoLineTag(ctx, 0, -size * 0.74, title, subtitle, accent, pos.x, pos.y + liftY);
    }

    ctx.restore();
  }

  private drawInvader(
    ctx: CanvasRenderingContext2D,
    invader: InvaderEntity,
    snap: GameSnapshot,
    isHovered: boolean,
  ): void {
    const scale = this.getScale();
    const size = BASE_INVADER_SIZE * scale;
    const vx = this.invaderVisual.x;
    const vy = this.invaderVisual.y;
    const recoilShake =
      this.invaderVisual.parryRecoil > 0
        ? Math.sin(this.invaderVisual.parryRecoil * Math.PI * 6) * 7 * scale
        : 0;
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 8.5);

    ctx.save();
    ctx.translate(Math.round(vx + recoilShake), Math.round(vy));

    // Menacing crimson Dark Spirit phantom halo
    const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, size * 0.92);
    grad.addColorStop(0, `rgba(255, 38, 74, ${0.46 * pulse})`);
    grad.addColorStop(0.55, `rgba(145, 16, 40, ${0.28 * pulse})`);
    grad.addColorStop(1, 'rgba(145, 16, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing crimson invader targeting ring
    ctx.strokeStyle = `rgba(255, 54, 87, ${0.55 + 0.4 * pulse})`;
    ctx.lineWidth = isHovered ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.56 + pulse * 0.06), 0, Math.PI * 2);
    ctx.stroke();

    // Boss sprite (flips horizontally cleanly + white-gold Sekiro parry flash!)
    const img = this.sprites.get(ICON_SPRITES.bossInvader);
    ctx.save();
    if (this.invaderVisual.facingRight) {
      ctx.scale(-1, 1);
    }
    const wingJitter = Math.sin(this.elapsed * 32) * 0.04;
    ctx.rotate(wingJitter);

    if (img) {
      const flash = this.invaderVisual.parryFlash;
      this.sprites.drawSpriteCentered(
        ctx,
        img,
        size,
        size,
        flash > 0.05 ? '#fff4a8' : '#ff264a',
        flash > 0.05 ? flash * 0.72 : 0.14 * pulse,
      );
    } else {
      this.sprites.drawFallbackInvader(ctx, size);
    }
    ctx.restore();

    if (isHovered) {
      this.drawTacticalBrackets(ctx, size * 0.58, size * 0.58, '#fff29c');
    }

    // Crisp Overhead Boss HP Bar + Countdown Bar
    const barW = Math.round(92 * scale);
    const hpH = 7;
    const barX = -Math.round(barW / 2);
    const barY = Math.round(-size * 0.66);
    const hpRatio = clamp(invader.hp / Math.max(1, invader.maxHp), 0, 1);
    const totalLife = Math.max(1000, invader.expiresAt - invader.spawnedAt);
    const remMs = Math.max(0, invader.expiresAt - snap.now);
    const timeRatio = clamp(remMs / totalLife, 0, 1);

    // Boss Nameplate above bar
    ctx.font = `700 11px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(18, 6, 10, 0.92)';
    const displayTitle = invader.title.startsWith('暗灵')
      ? invader.title
      : `暗灵 · ${invader.title}`;
    const titleStr = `${displayTitle} (${invader.hp}/${invader.maxHp})`;
    ctx.strokeText(titleStr, 0, barY - 3);
    ctx.fillStyle = '#ffd6de';
    ctx.fillText(titleStr, 0, barY - 3);

    // HP Bar
    ctx.fillStyle = 'rgba(14, 10, 14, 0.92)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, hpH + 2);
    ctx.fillStyle = this.invaderVisual.parryFlash > 0.15 ? '#fff29c' : '#e61c3c';
    ctx.fillRect(barX, barY, Math.round(barW * hpRatio), hpH);

    // Countdown sliver underneath HP
    ctx.fillStyle = 'rgba(20, 14, 18, 0.86)';
    ctx.fillRect(barX - 1, barY + hpH + 2, barW + 2, 3);
    ctx.fillStyle = '#ff9d2e';
    ctx.fillRect(barX, barY + hpH + 2, Math.round(barW * timeRatio), 3);

    // Pulsing clickable "⚔ 狂点弹反!" pill underneath
    const secLeft = Math.max(0, Math.ceil(remMs / 1000));
    this.drawCompactTag(
      ctx,
      0,
      size * 0.58,
      `⚔ 狂点弹反! (${secLeft}s)`,
      '#ff264a',
      isHovered ? '#fff29c' : 'rgba(255, 54, 87, 0.85)',
      vx,
      vy,
    );

    ctx.restore();
  }

  private drawLostSoulsOrb(
    ctx: CanvasRenderingContext2D,
    orb: LostSoulsOrb,
    snap: GameSnapshot,
    isHovered: boolean,
  ): void {
    const scale = this.getScale();
    const size = BASE_SOUL_ORB_SIZE * scale;
    const pos = this.getSoulOrbScreenPos(orb);
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 4.8);
    const remSec = Math.max(0, Math.ceil((orb.expiresAt - snap.now) / 1000));

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y));

    // Spectral jade-gold beacon glow
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.95);
    grad.addColorStop(0, `rgba(110, 247, 184, ${0.52 * pulse})`);
    grad.addColorStop(0.55, `rgba(255, 240, 153, ${0.24 * pulse})`);
    grad.addColorStop(1, 'rgba(82, 240, 184, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Expanding soul beacon ring
    const ringT = (this.elapsed * 0.9) % 1;
    ctx.strokeStyle = `rgba(110, 247, 184, ${(1 - ringT) * 0.72})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.35 + ringT * 0.55), 0, Math.PI * 2);
    ctx.stroke();

    const img = this.sprites.get(ICON_SPRITES.soulOrb);
    if (img) {
      this.sprites.drawSpriteCentered(ctx, img, size, size);
    } else {
      this.sprites.drawFallbackSoulOrb(ctx, size);
    }

    if (isHovered) {
      this.drawTacticalBrackets(ctx, size * 0.62, size * 0.62, '#7cf7c8');
    }

    const label = isHovered
      ? `点击捡魂 (+${formatAmount(orb.honeyAmount)} 蜂蜜!)`
      : `失落蜜魂 ${formatAmount(orb.honeyAmount)} · ${remSec}s`;
    this.drawCompactTag(
      ctx,
      0,
      size * 0.68,
      label,
      '#52f0b8',
      isHovered ? '#fff29c' : 'rgba(110, 247, 184, 0.7)',
      pos.x,
      pos.y,
    );

    ctx.restore();
  }

  private drawNectarTreat(
    ctx: CanvasRenderingContext2D,
    treat: NectarTreatEntity,
    snap: GameSnapshot,
  ): void {
    const scale = this.getScale();
    const size = BASE_TREAT_SIZE * scale;
    const pos = this.getTreatScreenPos(treat);
    const pulse = 0.7 + 0.3 * Math.sin(this.elapsed * 4.4);
    const totalMs = Math.max(1000, treat.expiresAt - treat.createdAt);
    const remMs = Math.max(0, treat.expiresAt - snap.now);
    const ratio = clamp(remMs / totalMs, 0, 1);
    const remSec = Math.max(0, Math.ceil(remMs / 1000));
    const bob = Math.sin(this.elapsed * 3.4) * 3 * scale;

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y));

    // Glowing golden honey pool beneath the candy
    const poolGrad = ctx.createRadialGradient(0, 6 * scale, 4, 0, 6 * scale, size * 1.12);
    poolGrad.addColorStop(0, `rgba(255, 224, 110, ${0.48 * pulse})`);
    poolGrad.addColorStop(0.55, `rgba(248, 195, 65, ${0.24 * pulse})`);
    poolGrad.addColorStop(1, 'rgba(56, 217, 192, 0)');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.ellipse(0, 6 * scale, size * 1.12, size * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Countdown progress halo ring on ground
    ctx.strokeStyle = 'rgba(248, 224, 129, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.66, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f8e081';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.66, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();

    // Treat sprite gently bobbing
    ctx.save();
    ctx.translate(0, Math.round(bob));
    const img = this.sprites.get(ICON_SPRITES.treatNectar);
    if (img) {
      this.sprites.drawSpriteCentered(ctx, img, size, size);
    } else {
      this.sprites.drawFallbackNectarTreat(ctx, size);
    }
    ctx.restore();

    const label =
      treat.nibbles > 0
        ? `🍬 源石蜜糖 ${remSec}s · 围吃×${treat.nibbles}`
        : `🍬 源石蜜糖 ${remSec}s · +40%速`;
    this.drawCompactTag(ctx, 0, size * 0.72, label, '#f8e081', 'rgba(56, 217, 192, 0.65)', pos.x, pos.y);

    ctx.restore();
  }

  // =========================================================================
  // Customizable Keeper Avatar Rendering (Doctor / Shu / Sakiko / Amiya / Morpheus / Custom)
  // =========================================================================

  private drawAvatar(
    ctx: CanvasRenderingContext2D,
    pos: WorldPoint,
    snap: GameSnapshot,
    isHovered: boolean,
    isDragging: boolean,
  ): void {
    const scale = this.getScale();
    const size = BASE_AVATAR_SIZE * scale;
    const avatarId: AvatarId = snap.settings.avatarId ?? 'doctor';
    const cat = snap.catalog?.avatars?.[avatarId];
    const fallback = AVATAR_FALLBACK_META[avatarId] ?? AVATAR_FALLBACK_META.doctor;

    const displayName =
      avatarId === 'custom'
        ? (snap.settings.customAvatarName?.trim() || cat?.name || fallback.name)
        : (cat?.name ?? fallback.name);
    const displayTitle = cat?.title ?? fallback.title;
    const accent = cat?.accentColor ?? fallback.accent;

    const idleBob = isDragging ? 0 : Math.sin(this.elapsed * 2.4) * 2.4 * scale;
    const clickJump =
      this.avatarVisual.bounce > 0 ? Math.sin(this.avatarVisual.bounce * Math.PI) * 14 * scale : 0;
    const liftY = (isDragging ? -7 * scale : 0) + idleBob - clickJump;

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y + liftY));

    // Soft ground shadow & Rhodes tactical pedestal glow
    const shadowY = size * 0.44 - liftY * 0.45;
    ctx.fillStyle = isDragging ? 'rgba(10, 14, 20, 0.22)' : 'rgba(10, 14, 20, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, shadowY, size * 0.36, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle themed aura pedestal ring
    const glowBoost = this.avatarVisual.cheerGlow > 0 ? 1.55 : 1.0;
    const pulse = 0.72 + 0.28 * Math.sin(this.elapsed * 2.8);
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = clamp(0.38 * pulse * glowBoost, 0, 0.9);
    ctx.lineWidth = this.avatarVisual.cheerGlow > 0 ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.ellipse(0, shadowY, size * 0.42, size * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Soft radial aura behind avatar
    const auraR = size * (this.avatarVisual.cheerGlow > 0 ? 0.84 : 0.64);
    const grad = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, auraR);
    grad.addColorStop(0, `${accent}${this.avatarVisual.cheerGlow > 0 ? '48' : '26'}`);
    grad.addColorStop(1, `${accent}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Gentle idle breathing squash-and-stretch
    ctx.save();
    if (!isDragging) {
      const breath = Math.sin(this.elapsed * 2.4) * 0.018;
      ctx.scale(1 - breath * 0.5, 1 + breath);
    }

    if (avatarId === 'custom') {
      const customImg = this.sprites.getCustomAvatarImage(snap.settings.customAvatarDataUrl);
      if (customImg) {
        this.sprites.drawCustomAvatarFramed(ctx, customImg, size, accent);
      } else {
        this.sprites.drawFallbackAvatar(ctx, 'custom', size);
      }
    } else {
      const spriteId = cat?.spriteId ?? getAvatarSpriteId(avatarId) ?? 'avatar-doctor';
      const img = this.sprites.get(spriteId);
      if (img) {
        this.sprites.drawSpriteCentered(ctx, img, size, size);
      } else {
        this.sprites.drawFallbackAvatar(ctx, avatarId, size);
      }
    }
    ctx.restore();

    // Hover tactical brackets & charming nameplate
    if (isHovered || isDragging) {
      this.drawTacticalBrackets(ctx, size * 0.54, size * 0.54, isDragging ? '#f8e081' : accent);
      const header = `${displayName} · ${displayTitle}`;
      const subHint = snap.settings.layoutLocked
        ? '左键互动打气领蜜'
        : '左键点我互动 · 拖拽自由摆放';
      this.drawTwoLineTag(ctx, 0, -size * 0.72, header, subHint, accent, pos.x, pos.y + liftY);
    }

    ctx.restore();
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

    ctx.fillStyle = isDragging ? 'rgba(12, 16, 22, 0.20)' : 'rgba(12, 16, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.42 - liftY * 0.5, size * 0.34, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    const glowColor = FLOWER_POLLEN_COLORS[flower.type] ?? '#ffd966';
    const grad = ctx.createRadialGradient(0, -size * 0.08, 2, 0, -size * 0.08, size * 0.62);
    grad.addColorStop(0, `${glowColor}38`);
    grad.addColorStop(1, `${glowColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -size * 0.08, size * 0.62, 0, Math.PI * 2);
    ctx.fill();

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
  // Hive Rendering (including Ave Mujica FEVER spotlight & ready ring!)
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
    const feverVal = stats?.fever ?? hive.fever ?? 0;
    const feverActive = Boolean(stats?.feverActive);
    const feverReady = !feverActive && feverVal >= 80;
    const hasFrostDanger = hive.type === 'ice' && (frozenCount > 0 || chilledCount > 0);
    const showFrostBadge = hasFrostDanger && snap.settings.showFrostAlerts;

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y + liftY));

    // Soft ground shadow
    ctx.fillStyle = isDragging ? 'rgba(10, 14, 20, 0.22)' : 'rgba(10, 14, 20, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.44 - liftY * 0.5, size * 0.42, size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ave Mujica FEVER TIME Dramatic Stage Spotlight Halo!
    if (feverActive) {
      const pulse = 0.78 + 0.22 * Math.sin(this.elapsed * 7.5);
      const grad = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 1.05);
      grad.addColorStop(0, `rgba(230, 41, 82, ${0.46 * pulse})`);
      grad.addColorStop(0.5, `rgba(158, 77, 255, ${0.30 * pulse})`);
      grad.addColorStop(1, 'rgba(158, 77, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.05, 0, Math.PI * 2);
      ctx.fill();

      // Rotating crimson-gold gothic stage rings
      ctx.save();
      ctx.rotate(this.elapsed * 1.35);
      ctx.strokeStyle = 'rgba(230, 41, 82, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-this.elapsed * 1.05);
      ctx.strokeStyle = 'rgba(212, 140, 255, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (hive.type === 'farsight') {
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

    // FEVER Ready Pulse Ring (when >= 80% and not yet active)
    if (feverReady) {
      const p = 0.5 + 0.5 * Math.sin(this.elapsed * 5.2);
      ctx.strokeStyle = `rgba(230, 41, 82, ${0.45 + 0.45 * p})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, size * (0.62 + p * 0.06), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Swift Tier-3 8-Neighbor Resonance Ring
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

    // Target-lock Beacon Pulse
    if (hv.beaconPulse > 0) {
      const bp = (hv.beaconPulse % 0.65) / 0.65;
      ctx.strokeStyle = feverActive ? `rgba(212, 140, 255, ${bp})` : `rgba(228, 86, 106, ${bp})`;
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

    // Always-visible compact status pip pill underneath
    const pipY = size * 0.56;
    if (feverActive) {
      const sec = Math.max(1, Math.ceil(stats?.feverRemainingSec ?? 0));
      this.drawCompactTag(
        ctx,
        0,
        pipY,
        `♪ FEVER ${sec}s`,
        '#e62952',
        'rgba(212, 140, 255, 0.78)',
        pos.x,
        pos.y + liftY,
      );
    } else if (showFrostBadge) {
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
    } else if (feverReady) {
      this.drawCompactTag(
        ctx,
        0,
        pipY,
        `♪ FEVER ${Math.floor(feverVal)}%`,
        '#e62952',
        'rgba(248, 224, 129, 0.65)',
        pos.x,
        pos.y + liftY,
      );
    } else if (!isHovered && !isDragging) {
      this.drawMiniHivePip(
        ctx,
        0,
        pipY,
        hive.type,
        beeCount,
        stats?.swiftTier3Active ?? false,
        feverVal,
      );
    }

    // Hover tactical reticle & rich label
    if (isHovered || isDragging) {
      const color = feverActive || feverReady
        ? '#e62952'
        : hive.type === 'ice'
          ? '#7de2fc'
          : hive.type === 'farsight'
            ? '#f8e081'
            : '#38d9c0';
      this.drawTacticalBrackets(ctx, size * 0.56, size * 0.56, isDragging ? '#f8e081' : color);

      const honeyRate = stats ? `${formatAmount(stats.estHoneyPerSec)}/s` : '0/s';
      const icePart =
        hive.type === 'ice' && stats ? ` · ❄${formatAmount(stats.estIceHoneyPerSec)}/s` : '';
      const feverPart = feverActive
        ? ` · ♪FEVER`
        : feverVal > 0
          ? ` · ♪${Math.floor(feverVal)}%`
          : '';
      const header = `${hive.name} [${beeCount}/12] · 🍯${honeyRate}${icePart}${feverPart}`;

      let subHint: string;
      if (feverReady) {
        subHint = '单击引爆 FEVER 狂潮 · 双击打开编队';
      } else if (hive.type === 'ice') {
        const autoValve =
          typeof stats?.autoDefrostTimer === 'number'
            ? ` · 热阀${Math.max(1, Math.ceil(10 - stats.autoDefrostTimer))}s`
            : '';
        subHint =
          hive.patCooldownSec > 0.1
            ? `轻拍冷却 ${Math.ceil(hive.patCooldownSec)}s${autoValve} · 双击编队`
            : `单击轻拍除霜${autoValve} · 双击打开编队`;
      } else {
        subHint = snap.settings.layoutLocked
          ? '双击打开 4×3 编队终端'
          : '双击打开编队 · 拖拽摆放位置';
      }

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
    feverVal: number,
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

    // Tiny crimson-violet FEVER gauge sliver if charging
    if (feverVal > 0) {
      const fw = Math.round(w * clamp(feverVal / 100, 0, 1));
      ctx.fillStyle = 'rgba(20, 12, 24, 0.85)';
      ctx.fillRect(rx, ry + h + 1, w, 3);
      ctx.fillStyle = '#e62952';
      ctx.fillRect(rx, ry + h + 1, fw, 3);
    }
    ctx.restore();
  }

  // =========================================================================
  // Bee Rendering (Ave Mujica sprite, visualAura, 2-frame flap, E1/E2, Frost)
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
    const aura: BeeVisualAura = stats?.visualAura ?? 'none';

    let offsetX = 0;
    let offsetY = 0;

    if (isChilled) {
      offsetX += Math.sin(this.elapsed * 46 + vis.bobPhase) * 1.8 * scale;
      offsetY += Math.cos(this.elapsed * 38 + vis.bobPhase) * 0.9 * scale;
    } else if (isFrozen) {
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

    // v2.0 Equipment / Covenant Visual Aura (rendered cleanly behind the bee!)
    if (aura !== 'none') {
      this.drawBeeVisualAura(ctx, aura, size, vis.bobPhase);
    }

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

    // Warm Immunity cozy ring (or Estus Surge emerald-gold haste ring!)
    const isEstusSurge = (snap.souls?.estusHasteUntil ?? 0) > snap.now;
    if (isEstusSurge && !isFrozen) {
      const p = 0.55 + 0.45 * Math.sin(this.elapsed * 7.0 + vis.bobPhase);
      ctx.strokeStyle = `rgba(110, 247, 184, ${0.58 * p})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.52, 0, Math.PI * 2);
      ctx.stroke();
    } else if (bee.warmImmunitySec > 0 && !isFrozen) {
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

    // Carrying Honey Drop tucked beneath returning bee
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

    // Draw Bee Sprite via getBeeEntitySpriteId (routes Ave Mujica bees to masquerade sprite!)
    const flap = !isFrozen && Math.floor(vis.wingTimer) % 2 === 1;
    const spriteId = getBeeEntitySpriteId(bee, flap);
    const baseSpriteId = getBeeEntitySpriteId(bee, false);
    const beeImg = this.sprites.get(spriteId) ?? this.sprites.get(baseSpriteId);

    const chillRatio = isChilled ? clamp((bee.frost - 50) / 50, 0, 1) : 0;
    const tintColor = isFrozen ? '#8be3ff' : isChilled ? '#7de2fc' : undefined;
    const tintAlpha = isFrozen ? 0.36 : isChilled ? 0.26 + chillRatio * 0.24 : 0;

    ctx.save();
    if (vis.petBounce > 0) {
      const b = vis.petBounce;
      const sx = 1 + Math.sin(b * Math.PI * 2) * 0.16 * b;
      const sy = 1 - Math.sin(b * Math.PI * 2) * 0.14 * b;
      ctx.scale(sx, sy);
    } else if (vis.hitShake > 0) {
      const h = vis.hitShake;
      const sx = 1 - Math.sin(h * Math.PI * 3) * 0.12 * h;
      const sy = 1 + Math.sin(h * Math.PI * 3) * 0.1 * h;
      ctx.scale(sx, sy);
    }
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

    // v2.1 Adorable Orbiting Translucent Violet Carlton Plushie (`carlton_doll`)!
    const carltonCharge = stats?.carltonCharge ?? bee.carltonCharge ?? 0;
    const wearingCarlton =
      carltonCharge > 0 ||
      (Array.isArray(bee.equipIds) && bee.equipIds.some((eid) => this.carltonEquipIds.has(eid)));
    if (wearingCarlton) {
      this.drawOrbitingCarlton(ctx, size, vis.bobPhase, carltonCharge);
    }

    // Composite Crystalline Ice-Block Overlay when FROZEN
    if (isFrozen) {
      const iceOverlay = this.sprites.get(ICON_SPRITES.frozenOverlay);
      const iceSize = size * 1.12;
      if (iceOverlay) {
        this.sprites.drawSpriteCentered(ctx, iceOverlay, iceSize, iceSize);
      } else {
        this.sprites.drawFallbackFrozenOverlay(ctx, iceSize);
      }

      const glint = 0.5 + 0.5 * Math.sin(this.elapsed * 5.2 + vis.bobPhase);
      if (glint > 0.65) {
        const gx = Math.round(-size * 0.32);
        const gy = Math.round(-size * 0.32);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx - 3, gy, 7, 1);
        ctx.fillRect(gx, gy - 3, 1, 7);
      }
    }

    // E1 / E2 Miniature Elite Crest Badge (unflipped!)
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

    // Mini Frost Progress Bar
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

    // Hover Feedback & Frozen "点我解冻" Hint
    const originX = vis.x + offsetX;
    const originY = vis.y + offsetY;
    if (isHovered) {
      const isGothic = bee.faction === 'avemujica' || bee.aveMujicaMember != null;
      const accent = isFrozen
        ? '#7de2fc'
        : isChilled
          ? '#7de2fc'
          : isGothic
            ? '#e62952'
            : '#f8e081';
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
        const memberName = bee.aveMujicaMember
          ? snap.catalog?.aveMujicaMembers?.[bee.aveMujicaMember]?.name
          : undefined;
        const name = memberName ?? snap.catalog?.bees?.[bee.type]?.name ?? BEE_TYPE_LABELS[bee.type];
        const tierStr = bee.elite > 0 ? ` E${bee.elite}` : '';
        this.drawCompactTag(
          ctx,
          0,
          -size * 0.72,
          `${name}${tierStr} · 左键互动`,
          accent,
          undefined,
          originX,
          originY,
        );
      }
    } else if (isFrozen && snap.settings.showFrostAlerts) {
      const bob = Math.sin(this.elapsed * 4.5 + vis.bobPhase) * 2;
      this.drawCompactTag(ctx, 0, -size * 0.68 + bob, '❄ 解冻', '#7de2fc', undefined, originX, originY);
    }

    ctx.restore();
  }

  private drawBeeVisualAura(
    ctx: CanvasRenderingContext2D,
    aura: BeeVisualAura,
    size: number,
    phase: number,
  ): void {
    const pulse = 0.75 + 0.25 * Math.sin(this.elapsed * 4.8 + phase);

    switch (aura) {
      case 'gold': {
        const r = size * 0.72;
        const grad = ctx.createRadialGradient(0, 0, size * 0.14, 0, 0, r);
        grad.addColorStop(0, `rgba(255, 232, 120, ${0.42 * pulse})`);
        grad.addColorStop(1, 'rgba(248, 200, 76, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'molten': {
        const r = size * 0.76;
        const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, r);
        grad.addColorStop(0, `rgba(255, 130, 40, ${0.46 * pulse})`);
        grad.addColorStop(0.6, `rgba(255, 68, 34, ${0.22 * pulse})`);
        grad.addColorStop(1, 'rgba(255, 68, 34, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 164, 62, ${0.65 * pulse})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, size * (0.5 + 0.04 * pulse), 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'radiant': {
        const r = size * 0.78;
        const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, r);
        grad.addColorStop(0, `rgba(255, 244, 158, ${0.48 * pulse})`);
        grad.addColorStop(0.55, `rgba(255, 54, 87, ${0.22 * pulse})`);
        grad.addColorStop(1, 'rgba(255, 54, 87, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Crisp tactical prism cross glints
        ctx.strokeStyle = `rgba(255, 244, 158, ${0.7 * pulse})`;
        ctx.lineWidth = 1.2;
        const arm = size * 0.56;
        ctx.beginPath();
        ctx.moveTo(-arm, 0);
        ctx.lineTo(-size * 0.34, 0);
        ctx.moveTo(size * 0.34, 0);
        ctx.lineTo(arm, 0);
        ctx.moveTo(0, -arm);
        ctx.lineTo(0, -size * 0.34);
        ctx.moveTo(0, size * 0.34);
        ctx.lineTo(0, arm);
        ctx.stroke();
        break;
      }

      case 'gothic': {
        const r = size * 0.8;
        const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, r);
        grad.addColorStop(0, `rgba(230, 41, 82, ${0.44 * pulse})`);
        grad.addColorStop(0.55, `rgba(158, 77, 255, ${0.26 * pulse})`);
        grad.addColorStop(1, 'rgba(158, 77, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(this.elapsed * 1.4 + phase);
        ctx.strokeStyle = `rgba(212, 140, 255, ${0.62 * pulse})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'tidal': {
        const r = size * 0.76;
        const grad = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, r);
        grad.addColorStop(0, `rgba(56, 232, 212, ${0.40 * pulse})`);
        grad.addColorStop(0.6, `rgba(92, 212, 247, ${0.20 * pulse})`);
        grad.addColorStop(1, 'rgba(92, 212, 247, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        const waveT = (this.elapsed * 0.9 + phase) % 1;
        ctx.strokeStyle = `rgba(125, 226, 252, ${(1 - waveT) * 0.6})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, size * (0.34 + waveT * 0.34), 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      default:
        break;
    }
  }

  private drawOrbitingCarlton(
    ctx: CanvasRenderingContext2D,
    beeSize: number,
    phase: number,
    charge: number,
  ): void {
    const angle = this.elapsed * 2.5 + phase;
    const ox = Math.cos(angle) * beeSize * 0.68;
    const oy = Math.sin(angle) * beeSize * 0.36 - beeSize * 0.22;
    const dollSize = Math.max(14, Math.round(beeSize * 0.46));
    const pct = clamp(charge / 100, 0, 1);

    ctx.save();
    ctx.translate(Math.round(ox), Math.round(oy));

    // Soft dreamy lavender aura behind Carlton
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, dollSize * 0.88);
    grad.addColorStop(0, `rgba(201, 179, 255, ${0.42 + pct * 0.3})`);
    grad.addColorStop(1, 'rgba(166, 124, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, dollSize * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // Frost absorption charge arc around Carlton (0..100 -> burst!)
    if (pct > 0.02) {
      ctx.strokeStyle = pct > 0.75 ? '#fff2c2' : '#c9b3ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, dollSize * 0.64, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.88;
    const carltonImg = this.sprites.get(EQUIP_SPRITE_IDS.carlton_doll);
    if (carltonImg) {
      this.sprites.drawSpriteCentered(ctx, carltonImg, dollSize, dollSize);
    } else {
      this.sprites.drawFallbackCarlton(ctx, dollSize);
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

    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 44 * scale);
    grad.addColorStop(0, `rgba(248, 224, 129, ${0.42 * pulse})`);
    grad.addColorStop(0.6, `rgba(56, 217, 192, ${0.18 * pulse})`);
    grad.addColorStop(1, 'rgba(56, 217, 192, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 44 * scale, 0, Math.PI * 2);
    ctx.fill();

    const ringT = (this.elapsed * 0.75) % 1;
    ctx.strokeStyle = `rgba(248, 224, 129, ${(1 - ringT) * 0.65})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 4 * scale, (18 + ringT * 26) * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(swayAngle);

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

    ctx.fillStyle = '#f8e081';
    ctx.beginPath();
    ctx.arc(0, py + 4 * scale, pw * 0.24, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38d9c0';
    ctx.fillRect(Math.round(-pw * 0.44), Math.round(py + 1 * scale), Math.round(pw * 0.88), Math.max(2, Math.round(3 * scale)));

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

    const cw = Math.round(28 * scale);
    const ch = Math.round(24 * scale);
    const cx = -Math.round(cw / 2);
    const cy = Math.round(2 * scale);

    ctx.fillStyle = '#222834';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = isHovered ? '#fff49e' : '#f8e081';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cw, ch);

    ctx.fillStyle = '#38d9c0';
    ctx.fillRect(cx + 2, cy + 2, 3, 3);
    ctx.fillRect(cx + cw - 5, cy + 2, 3, 3);
    ctx.fillRect(cx + 2, cy + ch - 5, 3, 3);
    ctx.fillRect(cx + cw - 5, cy + ch - 5, 3, 3);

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
    ctx.moveTo(-hw, -hh + len);
    ctx.lineTo(-hw, -hh);
    ctx.lineTo(-hw + len, -hh);
    ctx.moveTo(hw - len, -hh);
    ctx.lineTo(hw, -hh);
    ctx.lineTo(hw, -hh + len);
    ctx.moveTo(hw, hh - len);
    ctx.lineTo(hw, hh);
    ctx.lineTo(hw - len, hh);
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

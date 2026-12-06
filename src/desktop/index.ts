/**
 * Transparent Desktop Pet Overlay Entry (`src/desktop/index.ts`, v2.0).
 * Runs the 60fps pixel-art canvas renderer, Arknights PRTS mini HUD pill (with Armory & FEVER badges),
 * real-time Windows click-through hit-testing, bee/hive/flower/airdrop/Keeper-Avatar interactions,
 * and clean listener teardown.
 */

import './overlay.css';
import type { ActionResult, GameAction, GameSnapshot } from '../shared/types';
import { OverlayHud } from './hud';
import { SpriteBank } from './sprites';
import type { DragState } from './types';
import { DesktopWorld } from './world';

const DRAG_THRESHOLD_PX = 6;
const DOUBLE_CLICK_MS = 340;
const HOVER_RECHECK_INTERVAL_SEC = 0.08;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

class DesktopOverlayApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly sprites: SpriteBank;
  private readonly world: DesktopWorld;
  private readonly hud: OverlayHud;

  private snapshot: GameSnapshot | null = null;
  private interactive = false;
  private destroyed = false;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hoverCheckAccum = 0;

  private hasPointer = false;
  private lastClientX = -1;
  private lastClientY = -1;

  private dragState: DragState | null = null;
  private activePointerId: number | null = null;
  private lastHiveClickId: string | null = null;
  private lastHiveClickAt = 0;

  private unsubscribeState: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, hudContainer: HTMLElement) {
    this.canvas = canvas;
    this.sprites = new SpriteBank();
    this.world = new DesktopWorld(canvas, this.sprites);

    this.hud = new OverlayHud(hudContainer, this.sprites, {
      onOpenPanel: (tab, hiveId) => {
        window.arkBee.openPanel({ tab, hiveId });
      },
      onJumpToFreezingHive: (hiveId) => {
        this.world.pulseHiveBeacon(hiveId, '#e4566a');
        window.arkBee.openPanel({ tab: 'hives', hiveId });
      },
      onTriggerFever: (hiveId, isActive) => {
        if (isActive) {
          this.world.pulseHiveBeacon(hiveId, '#d48cff');
          window.arkBee.openPanel({ tab: 'hives', hiveId });
          return;
        }
        void this.dispatchAction({ type: 'TRIGGER_FEVER', hiveId }).then((res) => {
          if (!res || !res.ok) {
            this.world.pulseHiveBeacon(hiveId, '#e62952');
            window.arkBee.openPanel({ tab: 'hives', hiveId });
          }
        });
      },
      onDrinkEstus: () => {
        void this.dispatchAction({ type: 'DRINK_ESTUS' });
      },
      onStrikeInvader: () => {
        this.world.triggerInvaderParryVisual();
        void this.dispatchAction({ type: 'STRIKE_INVADER' });
      },
      onDropTreat: () => {
        const pos = this.world.getSmartTreatDropPos();
        void this.dispatchAction({ type: 'DROP_NECTAR_TREAT', pos });
      },
      onToggleClickThroughLock: () => {
        if (!this.snapshot) return;
        const next = !this.snapshot.settings.clickThroughLock;
        void this.dispatchAction({ type: 'UPDATE_SETTINGS', patch: { clickThroughLock: next } });
      },
      onToggleLayoutLock: () => {
        if (!this.snapshot) return;
        const next = !this.snapshot.settings.layoutLocked;
        void this.dispatchAction({ type: 'UPDATE_SETTINGS', patch: { layoutLocked: next } });
      },
      onDragStateChanged: (dragging) => {
        if (dragging) {
          this.setInteractive(true);
        } else if (this.hasPointer) {
          this.evaluatePointer(this.lastClientX, this.lastClientY);
        } else {
          this.setInteractive(false);
        }
      },
    });
  }

  public async start(): Promise<void> {
    if (!window.arkBee) return;

    this.setInteractive(false, true);
    this.bindEvents();

    this.unsubscribeState = window.arkBee.onStateUpdate(({ snapshot, events }) => {
      if (this.destroyed) return;
      this.applySnapshot(snapshot, events);
    });

    const initial = await window.arkBee.getState();
    if (this.destroyed) return;
    this.applySnapshot(initial, []);

    this.lastFrameMs = performance.now();
    this.rafId = window.requestAnimationFrame(this.onFrame);
  }

  private applySnapshot(
    next: GameSnapshot,
    events: Parameters<DesktopWorld['syncSnapshot']>[1],
  ): void {
    const prevClickLock = this.snapshot?.settings.clickThroughLock ?? false;
    this.snapshot = next;
    this.world.syncSnapshot(next, events);
    this.hud.update(next);

    if (next.settings.clickThroughLock) {
      this.cancelActiveDrag();
      this.world.setHoveredTarget(null);
      this.canvas.style.cursor = 'default';
      this.setInteractive(false);
    } else if (prevClickLock && this.hasPointer) {
      this.evaluatePointer(this.lastClientX, this.lastClientY);
    }
  }

  private async dispatchAction(action: GameAction): Promise<ActionResult | null> {
    try {
      return await window.arkBee.dispatch(action);
    } catch {
      return null;
    }
  }

  private setInteractive(next: boolean, force = false): void {
    const effective = this.snapshot?.settings.clickThroughLock ? false : next;
    if (!force && effective === this.interactive) return;
    this.interactive = effective;
    window.arkBee?.setOverlayInteractive(effective);
  }

  private evaluatePointer(clientX: number, clientY: number): void {
    if (this.snapshot?.settings.clickThroughLock) {
      this.world.setHoveredTarget(null);
      this.canvas.style.cursor = 'default';
      this.setInteractive(false);
      return;
    }

    if (this.dragState || this.hud.isDragging()) {
      this.canvas.style.cursor = 'grabbing';
      this.setInteractive(true);
      return;
    }

    if (this.hud.isPointInside(clientX, clientY)) {
      this.world.setHoveredTarget(null);
      this.canvas.style.cursor = 'default';
      this.setInteractive(true);
      return;
    }

    const hit = this.world.hitTest(clientX, clientY);
    this.world.setHoveredTarget(hit);

    if (!hit) {
      this.canvas.style.cursor = 'default';
      this.setInteractive(false);
      return;
    }

    if (
      hit.kind === 'bee' ||
      hit.kind === 'airdrop' ||
      hit.kind === 'invader' ||
      hit.kind === 'lostSouls'
    ) {
      this.canvas.style.cursor = 'pointer';
    } else {
      this.canvas.style.cursor = this.snapshot?.settings.layoutLocked ? 'pointer' : 'grab';
    }
    this.setInteractive(true);
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================

  private bindEvents(): void {
    window.addEventListener('mousemove', this.onWindowMouseMove, { passive: true });
    window.addEventListener('pointermove', this.onWindowPointerMove);
    window.addEventListener('pointerup', this.onWindowPointerUp);
    window.addEventListener('pointercancel', this.onWindowPointerUp);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('mouseleave', this.onDocumentMouseLeave);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('beforeunload', this.destroy);
  }

  private readonly onWindowMouseMove = (e: MouseEvent): void => {
    this.hasPointer = true;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;
    this.evaluatePointer(e.clientX, e.clientY);
  };

  private readonly onCanvasPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (!this.snapshot || this.snapshot.settings.clickThroughLock) return;
    if (this.hud.isPointInside(e.clientX, e.clientY)) return;

    this.hasPointer = true;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;

    const hit = this.world.hitTest(e.clientX, e.clientY);
    if (!hit) {
      this.setInteractive(false);
      return;
    }

    // Shift + Left-Click on any hive, flower, or avatar drops a Desktop Nectar Treat right there!
    if (e.shiftKey && (hit.kind === 'hive' || hit.kind === 'flower' || hit.kind === 'avatar')) {
      const pos = this.world.screenToNorm(e.clientX, e.clientY);
      void this.dispatchAction({ type: 'DROP_NECTAR_TREAT', pos });
      return;
    }

    if (hit.kind === 'invader') {
      this.world.triggerInvaderParryVisual();
      void this.dispatchAction({ type: 'STRIKE_INVADER' });
      return;
    }

    if (hit.kind === 'lostSouls') {
      void this.dispatchAction({ type: 'RETRIEVE_SOULS' });
      return;
    }

    if (hit.kind === 'airdrop') {
      void this.dispatchAction({ type: 'CLAIM_AIRDROP' });
      return;
    }

    if (hit.kind === 'bee') {
      const bee = this.snapshot.bees.find((b) => b.id === hit.id);
      this.world.triggerBeeClickVisual(hit.id, (bee?.frost ?? 0) >= 50);
      void this.dispatchAction({ type: 'INTERACT_BEE', beeId: hit.id });
      return;
    }

    // Hive, Flower, Keeper Avatar, or Soulsborne Bonfire: prepare click / double-click / drag
    this.dragState = {
      kind: hit.kind,
      id: hit.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: hit.x - e.clientX,
      offsetY: hit.y - e.clientY,
      currentX: hit.x,
      currentY: hit.y,
      active: false,
    };
    this.activePointerId = e.pointerId;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    this.setInteractive(true);
  };

  private readonly onWindowPointerMove = (e: PointerEvent): void => {
    this.hasPointer = true;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;

    if (!this.dragState) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    const dist = Math.hypot(
      e.clientX - this.dragState.startClientX,
      e.clientY - this.dragState.startClientY,
    );

    if (!this.dragState.active && dist >= DRAG_THRESHOLD_PX) {
      if (this.snapshot?.settings.layoutLocked) {
        return;
      }
      this.dragState.active = true;
      this.canvas.style.cursor = 'grabbing';
    }

    if (this.dragState.active) {
      const pad = 28;
      this.dragState.currentX = clamp(
        e.clientX + this.dragState.offsetX,
        pad,
        Math.max(pad, window.innerWidth - pad),
      );
      this.dragState.currentY = clamp(
        e.clientY + this.dragState.offsetY,
        pad,
        Math.max(pad, window.innerHeight - pad),
      );
      this.world.setDragState(this.dragState);
      this.setInteractive(true);
    }
  };

  private readonly onWindowPointerUp = (e: PointerEvent): void => {
    if (!this.dragState) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    const finished = this.dragState;
    const pointerId = this.activePointerId;
    this.dragState = null;
    this.activePointerId = null;
    this.world.setDragState(null);

    if (pointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture(pointerId)) {
          this.canvas.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore
      }
    }

    if (finished.active) {
      const pos = this.world.screenToNorm(finished.currentX, finished.currentY);
      this.world.commitDraggedPosition(finished.kind, finished.id, pos);
      if (finished.kind === 'hive') {
        void this.dispatchAction({ type: 'MOVE_HIVE_POS', hiveId: finished.id, pos });
      } else if (finished.kind === 'flower') {
        void this.dispatchAction({ type: 'MOVE_FLOWER_POS', flowerId: finished.id, pos });
      } else if (finished.kind === 'bonfire') {
        void this.dispatchAction({ type: 'MOVE_BONFIRE_POS', pos });
      } else {
        void this.dispatchAction({ type: 'MOVE_AVATAR_POS', pos });
      }
    } else if (e.type === 'pointerup' && this.snapshot) {
      if (finished.kind === 'hive') {
        this.handleHiveClick(finished.id);
      } else if (finished.kind === 'flower') {
        this.world.triggerFlowerClickVisual(finished.id);
      } else if (finished.kind === 'bonfire') {
        this.world.triggerBonfireClickVisual();
        const costHoney = this.snapshot.pricing?.kindleBonfireCost?.honey ?? 60;
        void this.dispatchAction({ type: 'KINDLE_BONFIRE' }).then((res) => {
          if (res && !res.ok && costHoney > 0) {
            this.world.showBonfireCostHint(costHoney);
          }
        });
      } else if (finished.kind === 'avatar') {
        this.world.triggerAvatarClickVisual();
        void this.dispatchAction({ type: 'INTERACT_AVATAR' });
      }
    }

    this.evaluatePointer(e.clientX, e.clientY);
  };

  private handleHiveClick(hiveId: string): void {
    const now = performance.now();
    if (this.lastHiveClickId === hiveId && now - this.lastHiveClickAt <= DOUBLE_CLICK_MS) {
      this.lastHiveClickId = null;
      this.lastHiveClickAt = 0;
      window.arkBee.openPanel({ tab: 'hives', hiveId });
      return;
    }

    this.lastHiveClickId = hiveId;
    this.lastHiveClickAt = now;

    const hive = this.snapshot?.hives.find((h) => h.id === hiveId);
    if (!hive) return;

    this.world.triggerHiveTapVisual(hiveId);

    // If FEVER is charged and ready, clicking the hive triggers FEVER TIME!
    const stats = this.snapshot?.computedHives[hiveId];
    const feverGauge = stats?.fever ?? hive.fever ?? 0;
    if (!stats?.feverActive && feverGauge >= 80) {
      void this.dispatchAction({ type: 'TRIGGER_FEVER', hiveId }).then((res) => {
        if ((!res || !res.ok) && hive.type === 'ice') {
          if (hive.patCooldownSec > 0.15) {
            this.world.showPatCooldownHint(hiveId, hive.patCooldownSec);
          } else {
            void this.dispatchAction({ type: 'PAT_HIVE', hiveId });
          }
        }
      });
      return;
    }

    if (hive.type === 'ice') {
      if (hive.patCooldownSec > 0.15) {
        this.world.showPatCooldownHint(hiveId, hive.patCooldownSec);
      } else {
        void this.dispatchAction({ type: 'PAT_HIVE', hiveId });
      }
    }
  }

  private cancelActiveDrag(): void {
    if (!this.dragState) return;
    if (this.activePointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture(this.activePointerId)) {
          this.canvas.releasePointerCapture(this.activePointerId);
        }
      } catch {
        // ignore
      }
    }
    this.dragState = null;
    this.activePointerId = null;
    this.world.setDragState(null);
  }

  private readonly onWindowResize = (): void => {
    this.world.resize();
  };

  private readonly onWindowBlur = (): void => {
    if (this.dragState || this.hud.isDragging()) return;
    this.hasPointer = false;
    this.world.setHoveredTarget(null);
    this.canvas.style.cursor = 'default';
    this.setInteractive(false);
  };

  private readonly onDocumentMouseLeave = (): void => {
    if (this.dragState || this.hud.isDragging()) return;
    this.hasPointer = false;
    this.world.setHoveredTarget(null);
    this.canvas.style.cursor = 'default';
    this.setInteractive(false);
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  // =========================================================================
  // 60fps Animation Loop
  // =========================================================================

  private readonly onFrame = (nowMs: number): void => {
    if (this.destroyed) return;

    const dt = clamp((nowMs - this.lastFrameMs) / 1000, 0, 0.05);
    this.lastFrameMs = nowMs;

    this.world.update(dt);
    this.world.render();

    if (this.hasPointer && !this.dragState && !this.hud.isDragging()) {
      this.hoverCheckAccum += dt;
      if (this.hoverCheckAccum >= HOVER_RECHECK_INTERVAL_SEC) {
        this.hoverCheckAccum = 0;
        this.evaluatePointer(this.lastClientX, this.lastClientY);
      }
    }

    this.rafId = window.requestAnimationFrame(this.onFrame);
  };

  // =========================================================================
  // Clean Teardown
  // =========================================================================

  public readonly destroy = (): void => {
    if (this.destroyed) return;
    this.destroyed = true;

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.unsubscribeState?.();
    this.unsubscribeState = null;

    this.cancelActiveDrag();
    this.hud.destroy();

    window.removeEventListener('mousemove', this.onWindowMouseMove);
    window.removeEventListener('pointermove', this.onWindowPointerMove);
    window.removeEventListener('pointerup', this.onWindowPointerUp);
    window.removeEventListener('pointercancel', this.onWindowPointerUp);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('mouseleave', this.onDocumentMouseLeave);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('beforeunload', this.destroy);

    this.setInteractive(false, true);
  };
}

function bootstrap(): void {
  const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement | null;
  const hudEl = document.getElementById('overlay-hud');
  if (!canvas || !hudEl) return;

  const app = new DesktopOverlayApp(canvas, hudEl);
  app.start().catch(() => {
    // Gracefully absorb shutdown/disconnect errors without spamming console
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}

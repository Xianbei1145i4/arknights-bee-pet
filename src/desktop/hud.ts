/**
 * Compact Draggable Arknights PRTS Mini HUD Pill (`#overlay-hud`).
 * Displays live Honey / Ice Honey / Skill Points, urgent Ice Hive freeze-alert badge,
 * PRTS Terminal launcher, Layout Lock toggle, and Click-Through Lock toggle.
 */

import { ICON_SPRITES } from '../shared/assets';
import type { GameSnapshot } from '../shared/types';
import type { SpriteBank } from './sprites';
import { formatAmount } from './vfx';

const HUD_POS_KEY = 'arkbee.overlayHudPos.v1';

interface SavedHudPos {
  left: number;
  top: number;
}

export interface OverlayHudCallbacks {
  onOpenPanel: (tab: 'hives' | 'shop' | 'tech', hiveId?: string) => void;
  onJumpToFreezingHive: (hiveId: string) => void;
  onToggleClickThroughLock: () => void;
  onToggleLayoutLock: () => void;
  onDragStateChanged: (dragging: boolean) => void;
}

export class OverlayHud {
  private readonly container: HTMLElement;
  private readonly callbacks: OverlayHudCallbacks;
  private readonly pill: HTMLDivElement;
  private readonly gripBtn: HTMLDivElement;

  private readonly honeyItem: HTMLButtonElement;
  private readonly honeyValEl: HTMLSpanElement;

  private readonly iceItem: HTMLButtonElement;
  private readonly iceValEl: HTMLSpanElement;

  private readonly pointItem: HTMLButtonElement;
  private readonly pointValEl: HTMLSpanElement;

  private readonly frostAlertBtn: HTMLButtonElement;
  private readonly frostAlertTextEl: HTMLSpanElement;

  private readonly openPanelBtn: HTMLButtonElement;
  private readonly layoutLockBtn: HTMLButtonElement;
  private readonly clickLockBtn: HTMLButtonElement;
  private readonly collapseBtn: HTMLButtonElement;
  private readonly lockHintBadge: HTMLSpanElement;

  private snapshot: GameSnapshot | null = null;
  private coldestHiveId: string | null = null;
  private collapsed = false;

  private dragging = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private customPos: SavedHudPos | null = null;

  private readonly onWindowPointerMove: (e: PointerEvent) => void;
  private readonly onWindowPointerUp: () => void;
  private readonly onWindowResize: () => void;

  constructor(container: HTMLElement, sprites: SpriteBank, callbacks: OverlayHudCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.container.innerHTML = '';

    this.pill = document.createElement('div');
    this.pill.className = 'prts-hud-pill';
    this.pill.setAttribute('role', 'toolbar');
    this.pill.setAttribute('aria-label', 'PRTS 桌面迷你终端');

    // Drag grip
    this.gripBtn = document.createElement('div');
    this.gripBtn.className = 'prts-hud-grip';
    this.gripBtn.title = '拖拽移动迷你状态栏（双击还原右下角）';
    this.gripBtn.innerHTML = '<span></span><span></span><span></span>';
    this.pill.appendChild(this.gripBtn);

    // PRTS Terminal quick-open button
    this.openPanelBtn = document.createElement('button');
    this.openPanelBtn.type = 'button';
    this.openPanelBtn.className = 'prts-hud-brand';
    this.openPanelBtn.title = '打开 PRTS 蜂群管理终端';
    const appImg = this.createIcon(sprites.getUrl(ICON_SPRITES.appIcon), 'PRTS');
    const brandLabel = document.createElement('span');
    brandLabel.className = 'prts-hud-brand-text';
    brandLabel.textContent = 'PRTS';
    this.openPanelBtn.append(appImg, brandLabel);
    this.pill.appendChild(this.openPanelBtn);

    // Resource group
    const resGroup = document.createElement('div');
    resGroup.className = 'prts-hud-resources';

    this.honeyItem = document.createElement('button');
    this.honeyItem.type = 'button';
    this.honeyItem.className = 'prts-hud-stat prts-stat-honey';
    this.honeyValEl = document.createElement('span');
    this.honeyValEl.className = 'prts-hud-val';
    this.honeyValEl.textContent = '0';
    this.honeyItem.append(this.createIcon(sprites.getUrl(ICON_SPRITES.honey), '蜂蜜'), this.honeyValEl);

    this.iceItem = document.createElement('button');
    this.iceItem.type = 'button';
    this.iceItem.className = 'prts-hud-stat prts-stat-ice is-hidden';
    this.iceValEl = document.createElement('span');
    this.iceValEl.className = 'prts-hud-val';
    this.iceValEl.textContent = '0';
    this.iceItem.append(this.createIcon(sprites.getUrl(ICON_SPRITES.iceHoney), '冰蜂蜜'), this.iceValEl);

    this.pointItem = document.createElement('button');
    this.pointItem.type = 'button';
    this.pointItem.className = 'prts-hud-stat prts-stat-point';
    this.pointValEl = document.createElement('span');
    this.pointValEl.className = 'prts-hud-val';
    this.pointValEl.textContent = '0';
    this.pointItem.append(this.createIcon(sprites.getUrl(ICON_SPRITES.skillPoints), '研发点数'), this.pointValEl);

    resGroup.append(this.honeyItem, this.iceItem, this.pointItem);
    this.pill.appendChild(resGroup);

    // Freeze Alert Badge (appears when Ice Hive bees are chilled/frozen)
    this.frostAlertBtn = document.createElement('button');
    this.frostAlertBtn.type = 'button';
    this.frostAlertBtn.className = 'prts-hud-frost is-hidden';
    this.frostAlertTextEl = document.createElement('span');
    this.frostAlertBtn.appendChild(this.frostAlertTextEl);
    this.pill.appendChild(this.frostAlertBtn);

    // Quick toggle buttons
    const actionsGroup = document.createElement('div');
    actionsGroup.className = 'prts-hud-actions';

    this.layoutLockBtn = document.createElement('button');
    this.layoutLockBtn.type = 'button';
    this.layoutLockBtn.className = 'prts-hud-icon-btn';
    this.layoutLockBtn.textContent = '✥';
    this.layoutLockBtn.title = '桌面布局可拖拽（点击锁定位置）';

    this.clickLockBtn = document.createElement('button');
    this.clickLockBtn.type = 'button';
    this.clickLockBtn.className = 'prts-hud-icon-btn';
    this.clickLockBtn.textContent = '◎';
    this.clickLockBtn.title = '切换鼠标穿透锁定（锁定后需从托盘或面板解锁）';

    this.collapseBtn = document.createElement('button');
    this.collapseBtn.type = 'button';
    this.collapseBtn.className = 'prts-hud-icon-btn prts-hud-collapse';
    this.collapseBtn.textContent = '▸';
    this.collapseBtn.title = '收起 / 展开迷你栏';

    actionsGroup.append(this.layoutLockBtn, this.clickLockBtn, this.collapseBtn);
    this.pill.appendChild(actionsGroup);

    // Click-through lock status indicator
    this.lockHintBadge = document.createElement('span');
    this.lockHintBadge.className = 'prts-hud-lock-hint is-hidden';
    this.lockHintBadge.textContent = '穿透锁定';
    this.pill.appendChild(this.lockHintBadge);

    this.container.appendChild(this.pill);

    // Restore custom dragged position if saved
    this.customPos = this.loadSavedPos();
    this.applyPosition();

    // Prevent clicks on HUD from bleeding into canvas
    this.pill.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });

    // Wire button actions
    this.openPanelBtn.addEventListener('click', () => {
      this.callbacks.onOpenPanel('hives');
    });
    this.honeyItem.addEventListener('click', () => {
      this.callbacks.onOpenPanel('shop');
    });
    this.iceItem.addEventListener('click', () => {
      this.callbacks.onOpenPanel('hives', this.coldestHiveId ?? undefined);
    });
    this.pointItem.addEventListener('click', () => {
      this.callbacks.onOpenPanel('tech');
    });
    this.frostAlertBtn.addEventListener('click', () => {
      if (this.coldestHiveId) {
        this.callbacks.onJumpToFreezingHive(this.coldestHiveId);
      } else {
        this.callbacks.onOpenPanel('hives');
      }
    });
    this.layoutLockBtn.addEventListener('click', () => {
      this.callbacks.onToggleLayoutLock();
    });
    this.clickLockBtn.addEventListener('click', () => {
      this.callbacks.onToggleClickThroughLock();
    });
    this.collapseBtn.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.pill.classList.toggle('is-collapsed', this.collapsed);
      this.collapseBtn.textContent = this.collapsed ? '◂' : '▸';
      this.clampPositionToViewport();
    });

    // HUD Dragging
    this.gripBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = this.pill.getBoundingClientRect();
      this.dragging = true;
      this.dragOffsetX = e.clientX - rect.left;
      this.dragOffsetY = e.clientY - rect.top;
      this.pill.classList.add('is-dragging');
      this.callbacks.onDragStateChanged(true);
    });

    this.gripBtn.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this.customPos = null;
      this.clearSavedPos();
      this.applyPosition();
    });

    this.onWindowPointerMove = (e: PointerEvent) => {
      if (!this.dragging) return;
      const rect = this.pill.getBoundingClientRect();
      const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
      const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
      const left = Math.max(8, Math.min(maxLeft, e.clientX - this.dragOffsetX));
      const top = Math.max(8, Math.min(maxTop, e.clientY - this.dragOffsetY));
      this.customPos = { left, top };
      this.applyPosition();
    };

    this.onWindowPointerUp = () => {
      if (!this.dragging) return;
      this.dragging = false;
      this.pill.classList.remove('is-dragging');
      if (this.customPos) {
        this.savePos(this.customPos);
      }
      this.callbacks.onDragStateChanged(false);
    };

    this.onWindowResize = () => {
      this.clampPositionToViewport();
    };

    window.addEventListener('pointermove', this.onWindowPointerMove);
    window.addEventListener('pointerup', this.onWindowPointerUp);
    window.addEventListener('resize', this.onWindowResize);
  }

  private createIcon(src: string, alt: string): HTMLImageElement {
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt;
    img.className = 'prts-hud-icon';
    img.draggable = false;
    return img;
  }

  public update(snapshot: GameSnapshot): void {
    this.snapshot = snapshot;

    // Honey
    this.honeyValEl.textContent = formatAmount(Math.floor(snapshot.currencies.honey));
    this.honeyItem.title = `蜂蜜 ${Math.floor(snapshot.currencies.honey)}（+${formatAmount(snapshot.rates.honeyPerSec)}/s）· 点击打开采购中心`;

    // Ice Honey (visible once Ice Hive unlocked or any ice honey owned/produced)
    const hasIceContext =
      snapshot.currencies.iceHoney > 0 ||
      snapshot.rates.iceHoneyPerSec > 0 ||
      snapshot.hives.some((h) => h.type === 'ice') ||
      snapshot.unlockedTech.includes('unlock_ice_hive');
    this.iceItem.classList.toggle('is-hidden', !hasIceContext);
    this.iceValEl.textContent = formatAmount(Math.floor(snapshot.currencies.iceHoney));
    this.iceItem.title = `冰蜂蜜 ${Math.floor(snapshot.currencies.iceHoney)}（+${formatAmount(snapshot.rates.iceHoneyPerSec)}/s）`;

    // Skill Points
    const pts = Math.floor(snapshot.currencies.skillPoints);
    this.pointValEl.textContent = `${pts}`;
    this.pointItem.classList.toggle('has-points', pts > 0);
    this.pointItem.title = `研发点数 ${pts} · 点击前往协议研发加点`;

    // Freeze Alert Detection (find the most urgent Ice Hive!)
    let totalFrozen = 0;
    let totalChilled = 0;
    let worstHiveId: string | null = null;
    let worstScore = 0;

    for (const hive of snapshot.hives) {
      if (hive.type !== 'ice') continue;
      const stats = snapshot.computedHives[hive.id];
      if (!stats) continue;
      totalFrozen += stats.frozenCount;
      totalChilled += stats.chilledCount;
      const score = stats.frozenCount * 100 + stats.chilledCount * 10;
      if (score > worstScore) {
        worstScore = score;
        worstHiveId = hive.id;
      }
    }
    this.coldestHiveId = worstHiveId;

    const showAlert = snapshot.settings.showFrostAlerts && (totalFrozen > 0 || totalChilled > 0);
    this.frostAlertBtn.classList.toggle('is-hidden', !showAlert);
    this.frostAlertBtn.classList.toggle('is-critical', totalFrozen > 0);
    if (showAlert) {
      this.frostAlertTextEl.textContent =
        totalFrozen > 0 ? `❄ ${totalFrozen} 冻结!` : `❄ ${totalChilled} 低温`;
      this.frostAlertBtn.title =
        totalFrozen > 0
          ? `警报：${totalFrozen} 只蜜蜂已冻成冰块！点击立即跳转该冰蜂巢`
          : `${totalChilled} 只蜜蜂处于寒冷状态，点击查看冰蜂巢`;
    }

    // Settings state
    const { layoutLocked, clickThroughLock } = snapshot.settings;
    this.layoutLockBtn.classList.toggle('is-active', layoutLocked);
    this.layoutLockBtn.textContent = layoutLocked ? '🔒' : '✥';
    this.layoutLockBtn.title = layoutLocked
      ? '桌面布局已锁定（点击解锁蜂箱/花朵拖拽）'
      : '桌面布局可拖拽（点击锁定防误触）';

    this.clickLockBtn.classList.toggle('is-active', clickThroughLock);
    this.pill.classList.toggle('is-click-locked', clickThroughLock);
    this.lockHintBadge.classList.toggle('is-hidden', !clickThroughLock);
    this.pill.classList.toggle('is-paused', snapshot.paused);
  }

  public isPointInside(clientX: number, clientY: number): boolean {
    const rect = this.pill.getBoundingClientRect();
    const pad = 2;
    return (
      clientX >= rect.left - pad &&
      clientX <= rect.right + pad &&
      clientY >= rect.top - pad &&
      clientY <= rect.bottom + pad
    );
  }

  public isDragging(): boolean {
    return this.dragging;
  }

  private applyPosition(): void {
    if (this.customPos) {
      this.pill.style.left = `${Math.round(this.customPos.left)}px`;
      this.pill.style.top = `${Math.round(this.customPos.top)}px`;
      this.pill.style.right = 'auto';
      this.pill.style.bottom = 'auto';
    } else {
      this.pill.style.left = 'auto';
      this.pill.style.top = 'auto';
      this.pill.style.right = '18px';
      this.pill.style.bottom = '16px';
    }
  }

  private clampPositionToViewport(): void {
    if (!this.customPos) return;
    const rect = this.pill.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
    this.customPos = {
      left: Math.max(8, Math.min(maxLeft, this.customPos.left)),
      top: Math.max(8, Math.min(maxTop, this.customPos.top)),
    };
    this.applyPosition();
  }

  private loadSavedPos(): SavedHudPos | null {
    try {
      const raw = window.localStorage.getItem(HUD_POS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SavedHudPos>;
      if (typeof parsed.left === 'number' && typeof parsed.top === 'number') {
        return { left: parsed.left, top: parsed.top };
      }
    } catch {
      // ignore storage errors
    }
    return null;
  }

  private savePos(pos: SavedHudPos): void {
    try {
      window.localStorage.setItem(HUD_POS_KEY, JSON.stringify(pos));
    } catch {
      // ignore storage errors
    }
  }

  private clearSavedPos(): void {
    try {
      window.localStorage.removeItem(HUD_POS_KEY);
    } catch {
      // ignore storage errors
    }
  }

  public destroy(): void {
    window.removeEventListener('pointermove', this.onWindowPointerMove);
    window.removeEventListener('pointerup', this.onWindowPointerUp);
    window.removeEventListener('resize', this.onWindowResize);
    this.container.innerHTML = '';
  }
}

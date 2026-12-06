/**
 * Crisp Pixel-Art Sprite Preloader (v2.0 — all 59 sprites + dynamic custom avatar data-URL cache),
 * Silhouette Tinter, and Graceful Pixel Fallbacks.
 * Loads sprites via `window.arkBee.assetUrl(...)` (`ark-asset://local/sprites/*.svg`)
 * and renders SVG sprites with `ctx.imageSmoothingEnabled = false`.
 */

import {
  AVATAR_SPRITE_IDS,
  EQUIP_SPRITE_IDS,
  FACTION_SPRITE_IDS,
  getBeeSpriteId,
  getFlowerSpriteId,
  getHiveSpriteId,
  ICON_SPRITES,
} from '../shared/assets';
import type {
  AvatarId,
  BeeType,
  FlowerType,
  GameCatalog,
  HiveType,
} from '../shared/types';

type LoadStatus = 'loading' | 'loaded' | 'error';

interface SpriteEntry {
  img: HTMLImageElement;
  status: LoadStatus;
}

interface CustomAvatarCache {
  url: string;
  img: HTMLImageElement;
  status: LoadStatus;
}

const ALL_BEE_TYPES: BeeType[] = ['worker', 'swift', 'steadfast', 'assist', 'precision'];
const ALL_HIVE_TYPES: HiveType[] = ['standard', 'farsight', 'ice'];
const ALL_FLOWER_TYPES: FlowerType[] = ['gold', 'sun', 'clover', 'frost', 'osmanthus'];

const BEE_ACCENTS: Record<BeeType, { primary: string; stripe: string; accent: string }> = {
  worker: { primary: '#f8e081', stripe: '#392423', accent: '#e4566a' },
  swift: { primary: '#fae67a', stripe: '#1b4f56', accent: '#38d9c0' },
  steadfast: { primary: '#f5cf64', stripe: '#526275', accent: '#ff8f2e' },
  assist: { primary: '#faea8c', stripe: '#75489c', accent: '#c678ff' },
  precision: { primary: '#f7dc72', stripe: '#252730', accent: '#ff3657' },
};

const HIVE_COLORS: Record<HiveType, { roof: string; body: string; accent: string }> = {
  standard: { roof: '#526275', body: '#f5cb62', accent: '#38d9c0' },
  farsight: { roof: '#273042', body: '#f5c84c', accent: '#38e8d4' },
  ice: { roof: '#d6f8ff', body: '#8ae3ff', accent: '#49a8e3' },
};

const FLOWER_COLORS: Record<FlowerType, { petal: string; core: string; stem: string }> = {
  gold: { petal: '#f8cc46', core: '#eb8e24', stem: '#46b85e' },
  sun: { petal: '#f7cb36', core: '#5e3624', stem: '#48ba5d' },
  clover: { petal: '#44c767', core: '#ffe875', stem: '#248f48' },
  frost: { petal: '#7de0ff', core: '#fff08f', stem: '#3895d6' },
  osmanthus: { petal: '#ffd447', core: '#eb8e21', stem: '#369462' },
};

const AVATAR_FALLBACK_COLORS: Record<AvatarId, { hood: string; accent: string; body: string }> = {
  doctor: { hood: '#222b38', accent: '#38d9c0', body: '#314259' },
  shu: { hood: '#eaf7f2', accent: '#45e6c8', body: '#34b896' },
  sakiko: { hood: '#c8d6eb', accent: '#e62952', body: '#241529' },
  amiya: { hood: '#4a3d38', accent: '#2fa89c', body: '#2c5a6e' },
  morpheus: { hood: '#8e6ce6', accent: '#c9b3ff', body: '#272042' },
  custom: { hood: '#252b36', accent: '#f8e081', body: '#3a4559' },
};

function normalizeSpriteId(spriteId: string): string {
  return spriteId.replace(/^sprites\//, '').replace(/\.svg$/i, '');
}

function spriteRelativePath(spriteId: string): string {
  const id = normalizeSpriteId(spriteId);
  return `sprites/${id}.svg`;
}

export class SpriteBank {
  private readonly cache = new Map<string, SpriteEntry>();
  private customAvatar: CustomAvatarCache | null = null;
  private tintCanvas: HTMLCanvasElement | null = null;
  private tintCtx: CanvasRenderingContext2D | null = null;

  constructor() {
    this.preloadCoreSprites();
  }

  private resolveUrl(spriteId: string): string {
    const rel = spriteRelativePath(spriteId);
    if (typeof window !== 'undefined' && window.arkBee?.assetUrl) {
      return window.arkBee.assetUrl(rel);
    }
    return `ark-asset://local/${rel}`;
  }

  public preload(spriteId: string): void {
    const id = normalizeSpriteId(spriteId);
    if (!id || this.cache.has(id)) return;

    const img = new Image();
    img.decoding = 'async';
    const entry: SpriteEntry = { img, status: 'loading' };
    this.cache.set(id, entry);

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        entry.status = 'loaded';
      } else {
        entry.status = 'error';
      }
    };
    img.onerror = () => {
      entry.status = 'error';
    };
    img.src = this.resolveUrl(id);
  }

  /**
   * Preloads all 67 v2.1 pixel-art sprites (v1 bees/hives/flowers/icons +
   * Ave Mujica bee, 8 faction emblems, 16 equip icons incl. Carlton doll,
   * 5 Keeper Avatars incl. Morpheus, fever/crate/treat/mission icons,
   * and 4 Soulsborne Crisis sprites).
   */
  public preloadCoreSprites(): void {
    for (const bee of ALL_BEE_TYPES) {
      this.preload(getBeeSpriteId(bee, false));
      this.preload(getBeeSpriteId(bee, true));
    }
    for (const hive of ALL_HIVE_TYPES) {
      this.preload(getHiveSpriteId(hive));
    }
    for (const flower of ALL_FLOWER_TYPES) {
      this.preload(getFlowerSpriteId(flower));
    }
    for (const iconId of Object.values(ICON_SPRITES)) {
      this.preload(iconId);
    }
    for (const factionId of Object.values(FACTION_SPRITE_IDS)) {
      this.preload(factionId);
    }
    for (const equipId of Object.values(EQUIP_SPRITE_IDS)) {
      this.preload(equipId);
    }
    for (const avatarSpriteId of Object.values(AVATAR_SPRITE_IDS)) {
      this.preload(avatarSpriteId);
    }
  }

  public preloadFromCatalog(catalog?: GameCatalog | null): void {
    if (!catalog) return;
    for (const entry of Object.values(catalog.bees)) {
      this.preload(entry.spriteId);
      this.preload(entry.flapSpriteId);
    }
    for (const entry of Object.values(catalog.hives)) {
      this.preload(entry.spriteId);
    }
    for (const entry of Object.values(catalog.flowers)) {
      this.preload(entry.spriteId);
    }
    if (catalog.factions) {
      for (const entry of Object.values(catalog.factions)) {
        this.preload(entry.spriteId);
      }
    }
    if (catalog.equips) {
      for (const entry of Object.values(catalog.equips)) {
        this.preload(entry.spriteId);
      }
    }
    if (catalog.avatars) {
      for (const entry of Object.values(catalog.avatars)) {
        if (entry.spriteId) this.preload(entry.spriteId);
      }
    }
  }

  public get(spriteId: string): HTMLImageElement | null {
    const id = normalizeSpriteId(spriteId);
    let entry = this.cache.get(id);
    if (!entry) {
      this.preload(id);
      entry = this.cache.get(id);
    }
    if (entry && entry.status === 'loaded' && entry.img.complete && entry.img.naturalWidth > 0) {
      return entry.img;
    }
    return null;
  }

  /**
   * Loads and caches the user-uploaded `customAvatarDataUrl` cleanly without leaking memory
   * when the user changes their uploaded portrait.
   */
  public getCustomAvatarImage(dataUrl: string | null | undefined): HTMLImageElement | null {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      this.customAvatar = null;
      return null;
    }

    if (!this.customAvatar || this.customAvatar.url !== dataUrl) {
      const img = new Image();
      img.decoding = 'async';
      const entry: CustomAvatarCache = { url: dataUrl, img, status: 'loading' };
      this.customAvatar = entry;

      img.onload = () => {
        if (this.customAvatar === entry) {
          entry.status = img.naturalWidth > 0 && img.naturalHeight > 0 ? 'loaded' : 'error';
        }
      };
      img.onerror = () => {
        if (this.customAvatar === entry) {
          entry.status = 'error';
        }
      };
      img.src = dataUrl;
      return null;
    }

    if (
      this.customAvatar.status === 'loaded' &&
      this.customAvatar.img.complete &&
      this.customAvatar.img.naturalWidth > 0
    ) {
      return this.customAvatar.img;
    }
    return null;
  }

  public getUrl(spriteId: string): string {
    return this.resolveUrl(spriteId);
  }

  /**
   * Draw an image centered at (0, 0) with size (w, h), optionally applying a
   * silhouette-accurate translucent tint (used for Chilled frost blue overlay).
   */
  public drawSpriteCentered(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    w: number,
    h: number,
    tintColor?: string,
    tintAlpha = 0,
  ): void {
    const rw = Math.max(2, Math.round(w));
    const rh = Math.max(2, Math.round(h));
    const dx = -Math.round(rw / 2);
    const dy = -Math.round(rh / 2);

    ctx.imageSmoothingEnabled = false;

    if (!tintColor || tintAlpha <= 0.01) {
      ctx.drawImage(img, dx, dy, rw, rh);
      return;
    }

    const superScale = 2;
    const tw = rw * superScale;
    const th = rh * superScale;
    const tctx = this.ensureTintCanvas(tw, th);
    if (!tctx || !this.tintCanvas) {
      ctx.drawImage(img, dx, dy, rw, rh);
      return;
    }

    tctx.clearRect(0, 0, tw, th);
    tctx.imageSmoothingEnabled = false;
    tctx.globalCompositeOperation = 'source-over';
    tctx.globalAlpha = 1;
    tctx.drawImage(img, 0, 0, tw, th);

    tctx.globalCompositeOperation = 'source-atop';
    tctx.fillStyle = tintColor;
    tctx.globalAlpha = Math.min(0.85, Math.max(0, tintAlpha));
    tctx.fillRect(0, 0, tw, th);

    tctx.globalCompositeOperation = 'source-over';
    tctx.globalAlpha = 1;

    ctx.drawImage(this.tintCanvas, 0, 0, tw, th, dx, dy, rw, rh);
  }

  /**
   * Draws a user-uploaded custom avatar photo smoothly inside a crisp circular
   * Arknights Rhodes Island tactical portrait frame.
   */
  public drawCustomAvatarFramed(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    size: number,
    accentColor = '#f8e081',
  ): void {
    const r = Math.max(12, Math.round(size * 0.44));

    ctx.save();
    // Outer dark obsidian backing medallion
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.fillStyle = '#14171f';
    ctx.fill();

    // Smooth circular clipped cover draw for custom photo
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const nw = img.naturalWidth || 1;
    const nh = img.naturalHeight || 1;
    const coverScale = Math.max((r * 2) / nw, (r * 2) / nh);
    const dw = nw * coverScale;
    const dh = nh * coverScale;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    // Crisp rim highlight + tactical corner ticks
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r + 3.5, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  private ensureTintCanvas(w: number, h: number): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined') return null;
    if (!this.tintCanvas) {
      this.tintCanvas = document.createElement('canvas');
      this.tintCanvas.width = Math.max(64, w);
      this.tintCanvas.height = Math.max(64, h);
      this.tintCtx = this.tintCanvas.getContext('2d');
    }
    if (this.tintCanvas.width < w || this.tintCanvas.height < h) {
      this.tintCanvas.width = Math.max(this.tintCanvas.width, w);
      this.tintCanvas.height = Math.max(this.tintCanvas.height, h);
      this.tintCtx = this.tintCanvas.getContext('2d');
    }
    return this.tintCtx;
  }

  // =========================================================================
  // Graceful Pixel-Art Canvas Fallbacks (Swarm DNA: #451c1e outline)
  // =========================================================================

  public drawFallbackBee(
    ctx: CanvasRenderingContext2D,
    type: BeeType,
    size: number,
    flap: boolean,
  ): void {
    const p = size / 20;
    const ox = -size / 2;
    const oy = -size / 2;
    const palette = BEE_ACCENTS[type] ?? BEE_ACCENTS.worker;

    const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(ox + gx * p),
        Math.round(oy + gy * p),
        Math.max(1, Math.round(gw * p)),
        Math.max(1, Math.round(gh * p)),
      );
    };

    if (flap) {
      px(11, 7, 5, 2, 'rgba(216,232,252,0.9)');
    } else {
      px(11, 4, 5, 3, 'rgba(216,232,252,0.92)');
    }

    px(3, 6, 12, 1, '#451c1e');
    px(2, 7, 14, 7, '#451c1e');
    px(4, 14, 10, 1, '#451c1e');

    px(3, 7, 12, 6, palette.primary);

    px(8, 7, 2, 6, palette.stripe);
    px(12, 7, 2, 6, palette.stripe);

    px(4, 9, 2, 2, '#221116');
    px(4, 9, 1, 1, '#ffffff');
    px(3, 11, 1, 1, '#f58ea0');

    px(4, 4, 4, 2, palette.accent);

    px(16, 10, 2, 1, '#451c1e');
  }

  public drawFallbackFrozenOverlay(ctx: CanvasRenderingContext2D, size: number): void {
    const p = size / 20;
    const ox = -size / 2;
    const oy = -size / 2;

    ctx.fillStyle = 'rgba(139, 227, 255, 0.36)';
    ctx.fillRect(Math.round(ox + 2 * p), Math.round(oy + 2 * p), Math.round(16 * p), Math.round(14 * p));

    ctx.strokeStyle = 'rgba(35, 100, 158, 0.9)';
    ctx.lineWidth = Math.max(2, Math.round(p));
    ctx.strokeRect(Math.round(ox + 2 * p), Math.round(oy + 2 * p), Math.round(16 * p), Math.round(14 * p));

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(Math.round(ox + 3 * p), Math.round(oy + 3 * p), Math.round(3 * p), Math.round(p));
    ctx.fillRect(Math.round(ox + 3 * p), Math.round(oy + 4 * p), Math.round(p), Math.round(2 * p));

    ctx.fillStyle = 'rgba(110, 210, 255, 0.85)';
    ctx.fillRect(Math.round(ox + 5 * p), Math.round(oy + 16 * p), Math.round(2 * p), Math.round(2 * p));
    ctx.fillRect(Math.round(ox + 12 * p), Math.round(oy + 16 * p), Math.round(2 * p), Math.round(3 * p));
  }

  public drawFallbackHive(ctx: CanvasRenderingContext2D, type: HiveType, size: number): void {
    const p = size / 24;
    const ox = -size / 2;
    const oy = -size / 2;
    const c = HIVE_COLORS[type] ?? HIVE_COLORS.standard;

    const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(ox + gx * p),
        Math.round(oy + gy * p),
        Math.max(1, Math.round(gw * p)),
        Math.max(1, Math.round(gh * p)),
      );
    };

    px(4, 4, 16, 4, '#451c1e');
    px(5, 5, 14, 3, c.roof);
    px(4, 8, 16, 12, '#451c1e');
    px(5, 9, 14, 10, c.body);
    px(10, 10, 4, 2, c.accent);
    px(10, 15, 4, 4, '#451c1e');
    px(11, 16, 2, 3, '#221116');
  }

  public drawFallbackFlower(ctx: CanvasRenderingContext2D, type: FlowerType, size: number): void {
    const p = size / 20;
    const ox = -size / 2;
    const oy = -size / 2;
    const c = FLOWER_COLORS[type] ?? FLOWER_COLORS.gold;

    const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(ox + gx * p),
        Math.round(oy + gy * p),
        Math.max(1, Math.round(gw * p)),
        Math.max(1, Math.round(gh * p)),
      );
    };

    px(9, 11, 2, 7, c.stem);
    px(6, 14, 3, 2, c.stem);
    px(11, 13, 3, 2, c.stem);

    px(7, 4, 6, 8, '#451c1e');
    px(5, 6, 10, 4, '#451c1e');
    px(8, 5, 4, 6, c.petal);
    px(6, 7, 8, 2, c.petal);
    px(9, 7, 2, 2, c.core);
  }

  public drawFallbackAvatar(
    ctx: CanvasRenderingContext2D,
    avatarId: AvatarId,
    size: number,
  ): void {
    const p = size / 24;
    const ox = -size / 2;
    const oy = -size / 2;
    const c = AVATAR_FALLBACK_COLORS[avatarId] ?? AVATAR_FALLBACK_COLORS.doctor;

    const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(ox + gx * p),
        Math.round(oy + gy * p),
        Math.max(1, Math.round(gw * p)),
        Math.max(1, Math.round(gh * p)),
      );
    };

    // Outline
    px(6, 3, 12, 9, '#181e28');
    px(5, 12, 14, 9, '#181e28');
    // Hood / hair
    px(7, 4, 10, 7, c.hood);
    // Visor / eyes
    px(8, 8, 8, 2, c.accent);
    // Robe / coat
    px(6, 13, 12, 7, c.body);
    px(10, 14, 4, 3, c.accent);
  }

  public drawFallbackBonfire(
    ctx: CanvasRenderingContext2D,
    size: number,
    lit: boolean,
  ): void {
    const p = size / 24;
    const ox = -size / 2;
    const oy = -size / 2;
    const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(ox + gx * p),
        Math.round(oy + gy * p),
        Math.max(1, Math.round(gw * p)),
        Math.max(1, Math.round(gh * p)),
      );
    };
    // Ash mound
    px(4, 17, 16, 4, '#2a2c34');
    px(6, 16, 12, 3, '#4c4f5c');
    // Coiled sword
    px(11, 4, 2, 14, '#9aa4b5');
    px(9, 7, 6, 2, '#6d7687');
    if (lit) {
      px(8, 12, 8, 5, '#e8481c');
      px(9, 10, 6, 6, '#ff9d2e');
      px(10, 12, 4, 4, '#fff39c');
    }
  }

  public drawFallbackInvader(ctx: CanvasRenderingContext2D, size: number): void {
    const p = size / 24;
    const ox = -size / 2;
    const oy = -size / 2;
    const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(ox + gx * p),
        Math.round(oy + gy * p),
        Math.max(1, Math.round(gw * p)),
        Math.max(1, Math.round(gh * p)),
      );
    };
    // Menacing crimson-rimmed hornet
    px(12, 4, 7, 4, 'rgba(255, 80, 105, 0.72)');
    px(3, 8, 17, 9, '#ff264a');
    px(4, 9, 15, 7, '#1d121a');
    px(9, 9, 2, 7, '#a81934');
    px(14, 9, 2, 7, '#a81934');
    px(5, 11, 3, 2, '#ffeb6b');
    px(19, 12, 4, 2, '#ff264a');
  }

  public drawFallbackSoulOrb(ctx: CanvasRenderingContext2D, size: number): void {
    const r = Math.max(6, size * 0.34);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#52f0b8';
    ctx.fill();
    ctx.strokeStyle = '#fff5b3';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  public drawFallbackNectarTreat(ctx: CanvasRenderingContext2D, size: number): void {
    const r = Math.max(6, size * 0.32);
    ctx.save();
    ctx.fillStyle = '#38d9c0';
    ctx.fillRect(-Math.round(r * 1.45), -Math.round(r * 0.55), Math.round(r * 0.6), Math.round(r * 1.1));
    ctx.fillRect(Math.round(r * 0.85), -Math.round(r * 0.55), Math.round(r * 0.6), Math.round(r * 1.1));
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#f8cb42';
    ctx.fill();
    ctx.strokeStyle = '#451c1e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(-Math.round(r * 0.4), -Math.round(r * 0.4), 4, 4);
    ctx.restore();
  }

  public drawFallbackCarlton(ctx: CanvasRenderingContext2D, size: number): void {
    const r = Math.max(4, size * 0.38);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(186, 158, 255, 0.85)';
    ctx.fill();
    ctx.strokeStyle = '#fff2c2';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffe36b';
    ctx.fillRect(-3, -2, 2, 2);
    ctx.fillRect(1, -2, 2, 2);
    ctx.restore();
  }
}

/**
 * Crisp Pixel-Art Sprite Preloader, Silhouette Tinter, and Graceful Pixel Fallbacks.
 * Loads sprites via `window.arkBee.assetUrl(...)` (`ark-asset://local/sprites/*.svg`)
 * and renders with `ctx.imageSmoothingEnabled = false`.
 */

import {
  getBeeSpriteId,
  getFlowerSpriteId,
  getHiveSpriteId,
  ICON_SPRITES,
} from '../shared/assets';
import type { BeeType, FlowerType, GameCatalog, HiveType } from '../shared/types';

type LoadStatus = 'loading' | 'loaded' | 'error';

interface SpriteEntry {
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

function normalizeSpriteId(spriteId: string): string {
  return spriteId.replace(/^sprites\//, '').replace(/\.svg$/i, '');
}

function spriteRelativePath(spriteId: string): string {
  const id = normalizeSpriteId(spriteId);
  return `sprites/${id}.svg`;
}

export class SpriteBank {
  private readonly cache = new Map<string, SpriteEntry>();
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

    // Wings
    if (flap) {
      px(11, 7, 5, 2, 'rgba(216,232,252,0.9)');
    } else {
      px(11, 4, 5, 3, 'rgba(216,232,252,0.92)');
    }

    // Body outline (#451c1e)
    px(3, 6, 12, 1, '#451c1e');
    px(2, 7, 14, 7, '#451c1e');
    px(4, 14, 10, 1, '#451c1e');

    // Body golden fill
    px(3, 7, 12, 6, palette.primary);

    // Stripes
    px(8, 7, 2, 6, palette.stripe);
    px(12, 7, 2, 6, palette.stripe);

    // Eye & blush (facing left)
    px(4, 9, 2, 2, '#221116');
    px(4, 9, 1, 1, '#ffffff');
    px(3, 11, 1, 1, '#f58ea0');

    // Crown / class accent on head
    px(4, 4, 4, 2, palette.accent);

    // Stinger on right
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

    // Specular ice highlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(Math.round(ox + 3 * p), Math.round(oy + 3 * p), Math.round(3 * p), Math.round(p));
    ctx.fillRect(Math.round(ox + 3 * p), Math.round(oy + 4 * p), Math.round(p), Math.round(2 * p));

    // Hanging icicles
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

    // Roof
    px(4, 4, 16, 4, '#451c1e');
    px(5, 5, 14, 3, c.roof);
    // Body
    px(4, 8, 16, 12, '#451c1e');
    px(5, 9, 14, 10, c.body);
    // Accent emblem
    px(10, 10, 4, 2, c.accent);
    // Doorway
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

    // Stem & leaves
    px(9, 11, 2, 7, c.stem);
    px(6, 14, 3, 2, c.stem);
    px(11, 13, 3, 2, c.stem);

    // Petals
    px(7, 4, 6, 8, '#451c1e');
    px(5, 6, 10, 4, '#451c1e');
    px(8, 5, 4, 6, c.petal);
    px(6, 7, 8, 2, c.petal);
    // Core
    px(9, 7, 2, 2, c.core);
  }
}

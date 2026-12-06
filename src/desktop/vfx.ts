/**
 * Canvas VFX System (v2.0): Pixel-Art Particles, Floating Numbers & Arknights/Ave Mujica PRTS Speech Bubbles.
 */

import { ICON_SPRITES } from '../shared/assets';
import { playSfx } from '../shared/sfx';
import type {
  AvatarId,
  BeeVisualAura,
  GameEvent,
  GameSnapshot,
} from '../shared/types';
import type { SpriteBank } from './sprites';
import type {
  BubbleSeverity,
  FloatingText,
  Particle,
  SoulsBanner,
  SoulsBannerTone,
  SpeechBubble,
  WorldPoint,
} from './types';

const MAX_PARTICLES = 280;
const MAX_FLOATING_TEXTS = 40;
const MAX_BUBBLES = 2;

const HEART_MATRIX = [
  [0, 1, 0, 1, 0],
  [1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1],
  [0, 1, 1, 1, 0],
  [0, 0, 1, 0, 0],
];

const NOTE_MATRIX = [
  [0, 0, 1, 1, 1],
  [0, 0, 1, 0, 1],
  [0, 0, 1, 0, 0],
  [0, 1, 1, 0, 0],
  [1, 1, 1, 0, 0],
  [0, 1, 0, 0, 0],
];

const RAINBOW_COLORS = ['#ff6b98', '#fff099', '#6ef7b8', '#7de2fc', '#c678ff', '#ffae42'];
const GOTHIC_NOTE_COLORS = ['#ff3657', '#d48cff', '#ffe885', '#e62952'];

const DAILY_CHATTER: string[] = [
  '博士，今日桌面花蜜含糖量 100%，建议多喝温水。',
  '嗡嗡——罗德岛后勤部提醒您，记得伸个懒腰！',
  '别只顾着刷源石锭了，也来看看你的小蜜蜂呀~',
  'PRTS 提示：左键轻戳桌面蜜蜂可互动领蜜哦。',
];

const CLASS_CHATTER: Record<string, string[]> = {
  worker: ['勤恳采蜜中——蜂蜜仓库稳步充盈！', '基础工蜂报告：桌面的花朵今天格外香甜！'],
  swift: ['灵巧盟约已就位！周围四格全速冲刺！', '嗡——极速巡航，顺便给队友充能盟约层！'],
  steadfast: ['坚守蜜蜂护航中，这点风雪奈何不了我！', '重装采蜜完成，满满一罐高糖花蜜！'],
  assist: ['助力花粉已播撒，今天也是丰收的一天！', '馥郁催化启动，周围同伴干劲倍增~'],
  precision: ['精准锁定花蕊——暴击采蜜，零浪费！', '弱点校准完毕，准备零损耗收割！'],
};

const AVEMUJICA_CHATTER: string[] = [
  '你为什么要在罗德岛蜂箱敲钢琴？！',
  '请把你们剩余的采蜜人生，全部交给我吧！',
  '一辈子的养蜂……只要能和大家一起采蜜！',
  '……（默默把产蜜干到全箱第一，递出一根黄瓜）',
  '海铃蜂兼职 30 个蜂箱，信誉保证，绝不违约。',
  '9万蜂蜜会输吗？会赢的！热度拉满！',
];

const FROZEN_CHATTER: string[] = [
  '警报！再不管的话蜜蜂就要全冻死了！快戳我解冻！',
  '已化作冰块……博士快用鼠标给我搓暖！',
  '好冷啊博士！冰蜂巢快变成冰雕展啦！',
];

const CHILLED_CHATTER: string[] = [
  '博士，冰蜂巢温度骤降，蜜蜂都在抖翅膀了！',
  '阿嚏——谢拉格的寒风钻进蜂箱啦……',
];

const SOULS_GROUND_MESSAGES: string[] = [
  '前有冰蜂巢，因此需要火焰。',
  '小心背后，然后赞美太阳！ \\[T]/',
  '犹豫就会败北（指冰蜂巢蜜蜂全冻僵）。',
  '不要放弃，小蜜蜂！',
  '我只是个平平无奇的 30k 蜂蜜传火人。',
  '弱点：火焰，或者鼠标左键连点。',
];

export interface EntityPosResolver {
  getBeePos(beeId: string): WorldPoint | null;
  getHivePos(hiveId: string): WorldPoint | null;
  getFlowerPos(flowerId: string): WorldPoint | null;
  getAirdropPos(): WorldPoint | null;
  getAvatarPos(): WorldPoint | null;
  getBonfirePos(): WorldPoint | null;
  getInvaderPos(): WorldPoint | null;
  getSoulOrbPos(): WorldPoint | null;
  getViewport(): { width: number; height: number };
  onBeeBounce?(beeId: string): void;
  onBeeHitShake?(beeId: string): void;
  onBeeEvolve?(beeId: string): void;
  onHivePat?(hiveId: string): void;
  onHiveFever?(hiveId: string): void;
  onAvatarCheer?(): void;
  onBonfireKindled?(): void;
  onInvaderParried?(): void;
}

export function formatAmount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  if (abs >= 100) return Math.round(value).toString();
  if (abs >= 10) return Number.isInteger(value) ? value.toString() : value.toFixed(1).replace(/\.0$/, '');
  return value < 1 && value > 0 ? value.toFixed(1) : Math.round(value * 10) / 10 + '';
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class VfxSystem {
  private readonly sprites?: SpriteBank;
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private bubbles: SpeechBubble[] = [];
  private banners: SoulsBanner[] = [];

  private nextBubbleId = 1;
  private lastHarvestPopupByHive = new Map<string, number>();
  private lastStackPopupByHive = new Map<string, number>();
  private lastBubbleByEntity = new Map<string, number>();
  private lastFrostAlertBubbleAt = 0;
  private ambientChatterCooldown = 14;

  constructor(sprites?: SpriteBank) {
    this.sprites = sprites;
  }

  public reset(): void {
    this.particles = [];
    this.floatingTexts = [];
    this.bubbles = [];
    this.banners = [];
    this.lastHarvestPopupByHive.clear();
    this.lastStackPopupByHive.clear();
    this.lastBubbleByEntity.clear();
  }

  public spawnSoulsBanner(
    title: string,
    subtitle: string,
    tone: SoulsBannerTone,
    duration = 3.2,
  ): void {
    // Keep only the freshest dramatic Souls banner on screen so transitions stay crisp
    this.banners = [
      {
        title,
        subtitle,
        tone,
        age: 0,
        maxAge: duration,
      },
    ];
  }

  public spawnParticle(p: Omit<Particle, 'age'>): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push({ ...p, age: 0 });
  }

  public spawnFloatingText(ft: Omit<FloatingText, 'age'>): void {
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      const idx = this.floatingTexts.findIndex((t) => !t.isCrit);
      if (idx >= 0) {
        this.floatingTexts.splice(idx, 1);
      } else {
        this.floatingTexts.shift();
      }
    }
    this.floatingTexts.push({ ...ft, age: 0 });
  }

  public spawnBubble(opts: {
    text: string;
    severity: BubbleSeverity;
    anchorKind: 'bee' | 'hive' | 'avatar' | 'bonfire' | 'screen';
    anchorId?: string;
    fallbackX: number;
    fallbackY: number;
    duration?: number;
    force?: boolean;
  }): void {
    const clean = opts.text.trim();
    if (!clean) return;

    const now = performance.now();
    const key =
      opts.anchorKind === 'avatar' || opts.anchorKind === 'bonfire'
        ? opts.anchorKind
        : opts.anchorId
          ? `${opts.anchorKind}:${opts.anchorId}`
          : 'screen';

    if (!opts.force) {
      const prevAt = this.lastBubbleByEntity.get(key) ?? 0;
      if (now - prevAt < 3500) return;
    }

    const existingIdx = this.bubbles.findIndex(
      (b) => b.anchorKind === opts.anchorKind && b.anchorId === opts.anchorId,
    );
    if (existingIdx >= 0) {
      this.bubbles.splice(existingIdx, 1);
    }

    while (this.bubbles.length >= MAX_BUBBLES) {
      const dropIdx = this.bubbles.findIndex((b) => b.severity !== 'alert');
      this.bubbles.splice(dropIdx >= 0 ? dropIdx : 0, 1);
    }

    this.lastBubbleByEntity.set(key, now);
    this.bubbles.push({
      id: `b_${this.nextBubbleId++}`,
      text: clean,
      severity: opts.severity,
      anchorKind: opts.anchorKind,
      anchorId: opts.anchorId,
      fallbackX: opts.fallbackX,
      fallbackY: opts.fallbackY,
      age: 0,
      maxAge: opts.duration ?? (opts.severity === 'alert' ? 5.2 : 4.2),
    });
  }

  // =========================================================================
  // Ambient Emitters (called softly from World renderer)
  // =========================================================================

  public spawnFlowerPollen(x: number, y: number, color: string): void {
    this.spawnParticle({
      kind: 'sparkle',
      x: x + randomRange(-12, 12),
      y: y + randomRange(-10, 4),
      vx: randomRange(-8, 12),
      vy: randomRange(-24, -10),
      gravity: -2,
      size: randomRange(2.5, 4),
      color,
      maxAge: randomRange(0.9, 1.5),
      rotation: 0,
      vRot: 0,
    });
  }

  public spawnBeeTrail(
    x: number,
    y: number,
    elite: 0 | 1 | 2,
    chilled: boolean,
    warmed: boolean,
  ): void {
    if (elite === 2) {
      const gold = Math.random() < 0.65;
      this.spawnParticle({
        kind: 'sparkle',
        x: x + randomRange(-6, 6),
        y: y + randomRange(-4, 6),
        vx: randomRange(-12, 12),
        vy: randomRange(-14, 6),
        gravity: 4,
        size: randomRange(2.5, 4.5),
        color: gold ? '#fff099' : '#38e8d4',
        maxAge: randomRange(0.45, 0.75),
        rotation: 0,
        vRot: 0,
      });
    } else if (elite === 1) {
      this.spawnParticle({
        kind: 'pixel',
        x: x + randomRange(-5, 5),
        y: y + randomRange(-3, 5),
        vx: randomRange(-8, 8),
        vy: randomRange(-10, 4),
        gravity: 3,
        size: 3,
        color: Math.random() < 0.5 ? '#8ee8ff' : '#f8e081',
        maxAge: 0.45,
        rotation: 0,
        vRot: 0,
      });
    }

    if (chilled) {
      this.spawnParticle({
        kind: 'snow',
        x: x + randomRange(-10, 10),
        y: y + randomRange(-6, 6),
        vx: randomRange(-10, 10),
        vy: randomRange(8, 22),
        gravity: 10,
        size: randomRange(2, 3.5),
        color: '#ccf6ff',
        maxAge: 0.65,
        rotation: 0,
        vRot: 0,
      });
    } else if (warmed) {
      this.spawnParticle({
        kind: 'steam',
        x: x + randomRange(-8, 8),
        y: y - 4,
        vx: randomRange(-6, 6),
        vy: randomRange(-22, -10),
        gravity: -4,
        size: randomRange(4, 6),
        color: 'rgba(255, 224, 178, 0.75)',
        maxAge: 0.6,
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnVisualAuraTrail(x: number, y: number, aura: BeeVisualAura): void {
    switch (aura) {
      case 'gold':
        this.spawnParticle({
          kind: 'sparkle',
          x: x + randomRange(-8, 8),
          y: y + randomRange(-6, 6),
          vx: randomRange(-10, 10),
          vy: randomRange(-18, -6),
          gravity: 2,
          size: randomRange(2.5, 4),
          color: Math.random() < 0.6 ? '#fff099' : '#f8c84c',
          maxAge: 0.6,
          rotation: 0,
          vRot: 0,
        });
        break;

      case 'molten':
        this.spawnParticle({
          kind: Math.random() < 0.35 ? 'steam' : 'pixel',
          x: x + randomRange(-9, 9),
          y: y + randomRange(-4, 8),
          vx: randomRange(-12, 12),
          vy: randomRange(-32, -14),
          gravity: -12,
          size: randomRange(2.8, 4.8),
          color: Math.random() < 0.5 ? '#ff6a2b' : '#ffbe3d',
          maxAge: 0.62,
          rotation: 0,
          vRot: 0,
        });
        break;

      case 'radiant':
        this.spawnParticle({
          kind: 'sparkle',
          x: x + randomRange(-7, 7),
          y: y + randomRange(-6, 6),
          vx: randomRange(-14, 14),
          vy: randomRange(-14, 8),
          gravity: 0,
          size: randomRange(3, 4.8),
          color: Math.random() < 0.55 ? '#fff49e' : '#ff3657',
          maxAge: 0.52,
          rotation: 0,
          vRot: 0,
        });
        break;

      case 'gothic':
        this.spawnParticle({
          kind: 'note',
          x: x + randomRange(-10, 10),
          y: y - randomRange(2, 10),
          vx: randomRange(-14, 14),
          vy: randomRange(-28, -14),
          gravity: -2,
          size: randomRange(1.5, 2.2),
          color: pick(GOTHIC_NOTE_COLORS),
          maxAge: randomRange(0.75, 1.15),
          rotation: randomRange(0, Math.PI * 2),
          vRot: 4.5,
        });
        break;

      case 'tidal':
        this.spawnParticle({
          kind: 'pixel',
          x: x + randomRange(-9, 9),
          y: y + randomRange(-5, 7),
          vx: randomRange(-12, 12),
          vy: randomRange(-14, 8),
          gravity: 14,
          size: randomRange(2.5, 4),
          color: Math.random() < 0.5 ? '#38e8d4' : '#7de2fc',
          maxAge: 0.62,
          rotation: 0,
          vRot: 0,
        });
        break;

      default:
        break;
    }
  }

  public spawnFeverNotes(x: number, y: number, count = 2): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        kind: 'note',
        x: x + randomRange(-34, 34),
        y: y + randomRange(-16, 16),
        vx: randomRange(-24, 24),
        vy: randomRange(-62, -30),
        gravity: -4,
        size: randomRange(1.8, 2.6),
        color: pick(GOTHIC_NOTE_COLORS),
        maxAge: randomRange(0.95, 1.45),
        rotation: randomRange(0, Math.PI * 2),
        vRot: randomRange(3.5, 5.5),
      });
    }
  }

  public spawnHiveAmbient(x: number, y: number, mode: 'snow' | 'ember' | 'farsight'): void {
    if (mode === 'snow') {
      this.spawnParticle({
        kind: 'snow',
        x: x + randomRange(-28, 28),
        y: y - randomRange(18, 32),
        vx: randomRange(-14, 14),
        vy: randomRange(14, 30),
        gravity: 4,
        size: randomRange(2.5, 4),
        color: '#d6f8ff',
        maxAge: randomRange(1.0, 1.6),
        rotation: 0,
        vRot: 0,
      });
    } else if (mode === 'ember') {
      this.spawnParticle({
        kind: 'pixel',
        x: x + randomRange(-22, 22),
        y: y + randomRange(-8, 12),
        vx: randomRange(-10, 10),
        vy: randomRange(-34, -18),
        gravity: -4,
        size: randomRange(2.5, 4),
        color: Math.random() < 0.5 ? '#ffae33' : '#fff39c',
        maxAge: randomRange(0.7, 1.15),
        rotation: 0,
        vRot: 0,
      });
    } else {
      this.spawnParticle({
        kind: 'sparkle',
        x: x + randomRange(-26, 26),
        y: y + randomRange(-24, 14),
        vx: randomRange(-8, 8),
        vy: randomRange(-22, -10),
        gravity: 0,
        size: randomRange(2.5, 4),
        color: Math.random() < 0.55 ? '#f8e081' : '#38e8d4',
        maxAge: randomRange(0.75, 1.25),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnAvatarAmbient(x: number, y: number, avatarId: AvatarId): void {
    if (avatarId === 'shu') {
      this.spawnParticle({
        kind: 'rice',
        x: x + randomRange(-22, 22),
        y: y + randomRange(-18, 8),
        vx: randomRange(-10, 10),
        vy: randomRange(-24, -12),
        gravity: -2,
        size: randomRange(3, 4.5),
        color: '#ffe36b',
        secondaryColor: '#45e6c8',
        maxAge: randomRange(0.95, 1.45),
        rotation: randomRange(0, Math.PI),
        vRot: randomRange(-2.5, 2.5),
      });
    } else if (avatarId === 'sakiko') {
      this.spawnParticle({
        kind: 'note',
        x: x + randomRange(-22, 22),
        y: y - randomRange(6, 22),
        vx: randomRange(-12, 12),
        vy: randomRange(-28, -14),
        gravity: -2,
        size: 1.8,
        color: pick(GOTHIC_NOTE_COLORS),
        maxAge: 1.05,
        rotation: randomRange(0, Math.PI * 2),
        vRot: 4,
      });
    } else if (avatarId === 'morpheus') {
      this.spawnParticle({
        kind: 'sparkle',
        x: x + randomRange(-22, 22),
        y: y + randomRange(-22, 8),
        vx: randomRange(-10, 10),
        vy: randomRange(-22, -10),
        gravity: -2,
        size: randomRange(2.6, 4.2),
        color: Math.random() < 0.6 ? '#c9b3ff' : '#fff2c2',
        maxAge: randomRange(0.95, 1.4),
        rotation: 0,
        vRot: 0,
      });
    } else {
      this.spawnParticle({
        kind: 'sparkle',
        x: x + randomRange(-20, 20),
        y: y + randomRange(-20, 8),
        vx: randomRange(-8, 8),
        vy: randomRange(-20, -10),
        gravity: 0,
        size: 2.8,
        color: avatarId === 'custom' ? '#f8e081' : '#38d9c0',
        maxAge: 1.0,
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnTreatNibble(x: number, y: number): void {
    this.spawnParticle({
      kind: 'heart',
      x: x + randomRange(-8, 8),
      y: y - randomRange(6, 14),
      vx: randomRange(-14, 14),
      vy: randomRange(-36, -20),
      gravity: 8,
      size: 1.8,
      color: '#ff94b8',
      maxAge: 0.85,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 3; i++) {
      this.spawnParticle({
        kind: 'sparkle',
        x: x + randomRange(-10, 10),
        y: y + randomRange(-6, 6),
        vx: randomRange(-24, 24),
        vy: randomRange(-32, -10),
        gravity: 40,
        size: randomRange(2.5, 3.8),
        color: i % 2 === 0 ? '#fff099' : '#38d9c0',
        maxAge: 0.65,
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnCarltonBurst(x: number, y: number): void {
    this.spawnParticle({
      kind: 'ripple',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 92,
      color: '#c9b3ff',
      secondaryColor: '#fff2c2',
      maxAge: 0.88,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18 + randomRange(-0.15, 0.15);
      const spd = randomRange(42, 128);
      this.spawnParticle({
        kind: i % 2 === 0 ? 'sparkle' : 'pixel',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        gravity: 35,
        size: randomRange(2.8, 5.2),
        color: i % 3 === 0 ? '#fff4c2' : i % 2 === 0 ? '#c9b3ff' : '#a67cff',
        maxAge: randomRange(0.75, 1.25),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnBonfireEmber(x: number, y: number, fuelRatio: number, boosted: boolean): void {
    if (fuelRatio <= 0.01) {
      // Cold grey ash smoke drifting upward
      this.spawnParticle({
        kind: 'steam',
        x: x + randomRange(-12, 12),
        y: y - randomRange(2, 10),
        vx: randomRange(-8, 8),
        vy: randomRange(-24, -12),
        gravity: -4,
        size: randomRange(4, 7),
        color: 'rgba(130, 140, 156, 0.55)',
        maxAge: randomRange(0.9, 1.4),
        rotation: 0,
        vRot: 0,
      });
      return;
    }

    const spread = boosted ? 18 : 13;
    const speedBoost = boosted ? 1.35 : 0.75 + fuelRatio * 0.5;
    this.spawnParticle({
      kind: 'flame',
      x: x + randomRange(-spread, spread),
      y: y + randomRange(-10, 6),
      vx: randomRange(-12, 12),
      vy: randomRange(-46, -22) * speedBoost,
      gravity: -10,
      size: randomRange(3, boosted ? 6 : 4.6),
      color: Math.random() < 0.35 ? '#fff39c' : Math.random() < 0.7 ? '#ff9d2e' : '#e8481c',
      maxAge: randomRange(0.55, 1.05),
      rotation: 0,
      vRot: 0,
    });
  }

  public spawnSoulWisp(x: number, y: number): void {
    this.spawnParticle({
      kind: Math.random() < 0.5 ? 'sparkle' : 'pixel',
      x: x + randomRange(-14, 14),
      y: y + randomRange(-6, 10),
      vx: randomRange(-10, 10),
      vy: randomRange(-36, -16),
      gravity: -4,
      size: randomRange(2.5, 4.2),
      color: Math.random() < 0.55 ? '#52f0b8' : '#fff5b3',
      maxAge: randomRange(0.75, 1.25),
      rotation: 0,
      vRot: 0,
    });
  }

  public spawnInvaderWisp(x: number, y: number): void {
    this.spawnParticle({
      kind: 'pixel',
      x: x + randomRange(-24, 24),
      y: y + randomRange(-16, 16),
      vx: randomRange(-18, 18),
      vy: randomRange(-24, 12),
      gravity: 6,
      size: randomRange(3, 5),
      color: Math.random() < 0.6 ? '#ff264a' : '#8a1126',
      maxAge: 0.55,
      rotation: 0,
      vRot: 0,
    });
  }

  public spawnSekiroParry(x: number, y: number): void {
    this.spawnParticle({
      kind: 'parry-clash',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 38,
      color: '#fff6b8',
      secondaryColor: '#ff7b24',
      maxAge: 0.36,
      rotation: randomRange(-0.35, 0.35),
      vRot: 0,
    });
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 62,
      color: '#ffd659',
      maxAge: 0.42,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 12; i++) {
      const a = randomRange(0, Math.PI * 2);
      const spd = randomRange(75, 185);
      this.spawnParticle({
        kind: i % 3 === 0 ? 'sparkle' : 'pixel',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        gravity: 280,
        size: randomRange(2.5, 4.8),
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#ffe066' : '#ff5a2b',
        maxAge: randomRange(0.35, 0.68),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnEstusBurst(x: number, y: number): void {
    this.spawnParticle({
      kind: 'ripple',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 118,
      color: '#52f0b8',
      secondaryColor: '#ffe36b',
      maxAge: 0.85,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18;
      const spd = randomRange(42, 125);
      this.spawnParticle({
        kind: i % 2 === 0 ? 'sparkle' : 'pixel',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        gravity: 65,
        size: randomRange(3, 5.5),
        color: i % 2 === 0 ? '#6ef7b8' : '#fff099',
        maxAge: randomRange(0.7, 1.15),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  // =========================================================================
  // Discrete Burst Helpers
  // =========================================================================

  public spawnHearts(x: number, y: number, count = 4): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        kind: 'heart',
        x: x + randomRange(-12, 12),
        y: y - randomRange(6, 16),
        vx: randomRange(-24, 24),
        vy: randomRange(-58, -32),
        gravity: 16,
        size: randomRange(1.8, 2.6),
        color: i % 2 === 0 ? '#ff6b98' : '#ff9cb8',
        maxAge: randomRange(0.85, 1.25),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnIceShatter(x: number, y: number, heavy: boolean): void {
    const shards = heavy ? 14 : 7;
    for (let i = 0; i < shards; i++) {
      const angle = (Math.PI * 2 * i) / shards + randomRange(-0.25, 0.25);
      const speed = randomRange(heavy ? 55 : 35, heavy ? 135 : 85);
      this.spawnParticle({
        kind: 'ice-shard',
        x: x + randomRange(-6, 6),
        y: y + randomRange(-6, 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (heavy ? 40 : 20),
        gravity: 240,
        size: randomRange(3, heavy ? 6.5 : 4.5),
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#8be3ff' : '#4db8f0',
        maxAge: randomRange(0.55, 0.95),
        rotation: randomRange(0, Math.PI),
        vRot: randomRange(-8, 8),
      });
    }

    const steams = heavy ? 5 : 3;
    for (let i = 0; i < steams; i++) {
      this.spawnParticle({
        kind: 'steam',
        x: x + randomRange(-10, 10),
        y: y + randomRange(-8, 4),
        vx: randomRange(-16, 16),
        vy: randomRange(-44, -22),
        gravity: -8,
        size: randomRange(5, 9),
        color: 'rgba(255, 232, 195, 0.85)',
        maxAge: randomRange(0.55, 0.9),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnCritBurst(x: number, y: number): void {
    this.spawnParticle({
      kind: 'crosshair',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 24,
      color: '#ff3657',
      secondaryColor: '#fff099',
      maxAge: 0.45,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + randomRange(-0.2, 0.2);
      const spd = randomRange(42, 95);
      this.spawnParticle({
        kind: 'sparkle',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        gravity: 60,
        size: randomRange(3, 5),
        color: i % 2 === 0 ? '#fff099' : '#ff4564',
        maxAge: randomRange(0.45, 0.75),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnRadiantLaser(fromX: number, fromY: number, toX: number, toY: number): void {
    this.spawnParticle({
      kind: 'laser',
      x: fromX,
      y: fromY,
      endX: toX,
      endY: toY,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 4,
      color: '#fff49e',
      secondaryColor: '#ff3657',
      maxAge: 0.36,
      rotation: 0,
      vRot: 0,
    });
    this.spawnCritBurst(toX, toY);
  }

  public spawnRainbowBurst(x: number, y: number, count = 16): void {
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 56,
      color: '#c678ff',
      maxAge: 0.68,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + randomRange(-0.2, 0.2);
      const spd = randomRange(45, 130);
      this.spawnParticle({
        kind: i % 2 === 0 ? 'sparkle' : 'pixel',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 36,
        gravity: 140,
        size: randomRange(3, 5.5),
        color: RAINBOW_COLORS[i % RAINBOW_COLORS.length],
        maxAge: randomRange(0.7, 1.15),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnAmmoVolley(x: number, y: number): void {
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 52,
      color: '#ffe66b',
      maxAge: 0.55,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 14; i++) {
      const a = randomRange(-Math.PI * 0.9, -Math.PI * 0.1);
      const spd = randomRange(65, 150);
      this.spawnParticle({
        kind: i % 2 === 0 ? 'sparkle' : 'pixel',
        x: x + randomRange(-8, 8),
        y: y - 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 190,
        size: randomRange(3, 5),
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#ffe66b' : '#7de2fc',
        maxAge: randomRange(0.6, 1.05),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnFeverExplosion(x: number, y: number): void {
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 112,
      color: '#e62952',
      maxAge: 0.85,
      rotation: 0,
      vRot: 0,
    });
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 82,
      color: '#c678ff',
      maxAge: 0.65,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + randomRange(-0.18, 0.18);
      const spd = randomRange(48, 138);
      this.spawnParticle({
        kind: i % 3 === 0 ? 'sparkle' : 'note',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        gravity: 55,
        size: i % 3 === 0 ? randomRange(3.5, 5.5) : randomRange(1.8, 2.6),
        color: pick(GOTHIC_NOTE_COLORS),
        maxAge: randomRange(0.95, 1.45),
        rotation: randomRange(0, Math.PI * 2),
        vRot: randomRange(3.5, 5.5),
      });
    }
  }

  public spawnAegirWave(x: number, y: number): void {
    this.spawnParticle({
      kind: 'ripple',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 108,
      color: '#38e8d4',
      secondaryColor: '#5cd4f7',
      maxAge: 0.95,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const spd = randomRange(40, 95);
      this.spawnParticle({
        kind: 'sparkle',
        x: x + Math.cos(a) * 16,
        y: y + Math.sin(a) * 16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        gravity: 25,
        size: randomRange(2.8, 4.5),
        color: i % 2 === 0 ? '#7ef9e8' : '#5cd4f7',
        maxAge: randomRange(0.65, 1.0),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnAvatarCheer(x: number, y: number, avatarId: AvatarId): void {
    if (avatarId === 'shu') {
      this.spawnParticle({
        kind: 'ring',
        x,
        y,
        vx: 0,
        vy: 0,
        gravity: 0,
        size: 68,
        color: '#45e6c8',
        maxAge: 0.72,
        rotation: 0,
        vRot: 0,
      });
      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14 + randomRange(-0.2, 0.2);
        const spd = randomRange(38, 105);
        this.spawnParticle({
          kind: i % 2 === 0 ? 'rice' : 'sparkle',
          x: x + randomRange(-10, 10),
          y: y - randomRange(4, 14),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          gravity: 110,
          size: randomRange(3.2, 5.2),
          color: i % 2 === 0 ? '#ffe36b' : '#45e6c8',
          secondaryColor: '#e09a24',
          maxAge: randomRange(0.8, 1.25),
          rotation: randomRange(0, Math.PI),
          vRot: randomRange(-5, 5),
        });
      }
      return;
    }

    if (avatarId === 'sakiko') {
      this.spawnParticle({
        kind: 'ring',
        x,
        y,
        vx: 0,
        vy: 0,
        gravity: 0,
        size: 70,
        color: '#e62952',
        maxAge: 0.72,
        rotation: 0,
        vRot: 0,
      });
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        const spd = randomRange(36, 100);
        this.spawnParticle({
          kind: i % 3 === 0 ? 'sparkle' : 'note',
          x: x + randomRange(-8, 8),
          y: y - 10,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 32,
          gravity: 50,
          size: i % 3 === 0 ? 4 : randomRange(1.8, 2.5),
          color: pick(GOTHIC_NOTE_COLORS),
          maxAge: randomRange(0.85, 1.3),
          rotation: randomRange(0, Math.PI * 2),
          vRot: 4.5,
        });
      }
      return;
    }

    if (avatarId === 'amiya') {
      this.spawnParticle({
        kind: 'ring',
        x,
        y,
        vx: 0,
        vy: 0,
        gravity: 0,
        size: 64,
        color: '#2fa89c',
        maxAge: 0.68,
        rotation: 0,
        vRot: 0,
      });
      this.spawnHearts(x, y - 12, 4);
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const spd = randomRange(38, 92);
        this.spawnParticle({
          kind: 'sparkle',
          x,
          y: y - 8,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 24,
          gravity: 65,
          size: randomRange(3, 4.6),
          color: i % 2 === 0 ? '#38d9c0' : '#f8e081',
          maxAge: 0.85,
          rotation: 0,
          vRot: 0,
        });
      }
      return;
    }

    if (avatarId === 'morpheus') {
      this.spawnCarltonBurst(x, y - 6);
      return;
    }

    // doctor & custom
    const accent = avatarId === 'custom' ? '#f8e081' : '#38d9c0';
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 64,
      color: accent,
      maxAge: 0.68,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const spd = randomRange(42, 105);
      this.spawnParticle({
        kind: i % 2 === 0 ? 'sparkle' : 'pixel',
        x,
        y: y - 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 28,
        gravity: 90,
        size: randomRange(3, 5),
        color: i % 2 === 0 ? accent : '#fff099',
        maxAge: randomRange(0.65, 1.05),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnCelebrationBurst(x: number, y: number, count = 20): void {
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 48,
      color: '#f8e081',
      maxAge: 0.65,
      rotation: 0,
      vRot: 0,
    });
    const colors = ['#fff099', '#f8e081', '#38e8d4', '#ff7ea8', '#c678ff'];
    for (let i = 0; i < count; i++) {
      const a = randomRange(0, Math.PI * 2);
      const spd = randomRange(50, 155);
      this.spawnParticle({
        kind: i % 3 === 0 ? 'sparkle' : 'pixel',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 55,
        gravity: 210,
        size: randomRange(3, 5.5),
        color: colors[i % colors.length],
        maxAge: randomRange(0.75, 1.3),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnThermalWave(x: number, y: number, radius: number, color = '#ff9d3b'): void {
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: radius,
      color,
      maxAge: 0.7,
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const spd = randomRange(38, 92);
      this.spawnParticle({
        kind: i % 2 === 0 ? 'steam' : 'pixel',
        x: x + Math.cos(a) * 14,
        y: y + Math.sin(a) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        gravity: -15,
        size: randomRange(3.5, 6.5),
        color: i % 2 === 0 ? 'rgba(255, 224, 165, 0.85)' : '#ffae33',
        maxAge: randomRange(0.55, 0.9),
        rotation: 0,
        vRot: 0,
      });
    }
  }

  // =========================================================================
  // Engine Event Handling (v1 + v2.0 Stronghold / Equip / FEVER / Avatar)
  // =========================================================================

  public handleGameEvents(
    events: GameEvent[],
    snapshot: GameSnapshot,
    resolver: EntityPosResolver,
  ): void {
    const now = performance.now();
    const { showSpeechBubbles, showFrostAlerts, cozyFloatingText } = snapshot.settings;
    const sfxOpts = snapshot.settings;
    const viewport = resolver.getViewport();
    const deployedCount = snapshot.bees.filter((b) => b.hiveId !== null).length;

    for (const ev of events) {
      switch (ev.type) {
        case 'HARVEST': {
          const hivePos = resolver.getHivePos(ev.hiveId) ?? resolver.getBeePos(ev.beeId);
          if (!hivePos) break;
          const beePos = resolver.getBeePos(ev.beeId);
          const flowerPos = ev.flowerId ? resolver.getFlowerPos(ev.flowerId) : null;

          const throttleMs = deployedCount > 24 ? 520 : deployedCount > 10 ? 240 : 0;
          const lastAt = this.lastHarvestPopupByHive.get(ev.hiveId) ?? 0;
          const isSpecial = Boolean(ev.rainbow || ev.radiantLaser || ev.ammoVolley);
          const suppressRoutine = cozyFloatingText !== false && deployedCount > 8;
          const mustShow =
            ev.isCrit ||
            isSpecial ||
            ev.iceHoney >= 0.5 ||
            (!suppressRoutine && now - lastAt >= throttleMs);

          if (ev.radiantLaser) {
            const origin = flowerPos ?? beePos ?? { x: hivePos.x - 42, y: hivePos.y - 36 };
            this.spawnRadiantLaser(origin.x, origin.y, hivePos.x, hivePos.y - 12);
          } else if (ev.rainbow) {
            this.spawnRainbowBurst(hivePos.x, hivePos.y - 14, 14);
          } else if (ev.ammoVolley) {
            this.spawnAmmoVolley(hivePos.x, hivePos.y - 12);
          } else if (ev.isCrit) {
            this.spawnCritBurst(hivePos.x, hivePos.y - 16);
          } else if (mustShow) {
            this.spawnParticle({
              kind: 'sparkle',
              x: hivePos.x + randomRange(-14, 14),
              y: hivePos.y - randomRange(10, 22),
              vx: randomRange(-12, 12),
              vy: randomRange(-30, -14),
              gravity: 10,
              size: 3.5,
              color: ev.iceHoney > 0 ? '#7de2fc' : '#f8e081',
              maxAge: 0.65,
              rotation: 0,
              vRot: 0,
            });
          }

          if (mustShow) {
            this.lastHarvestPopupByHive.set(ev.hiveId, now);
            const jitterX = randomRange(-22, 22);
            let mainText: string;
            let color: string;
            let strokeColor: string;
            let scale = 0.96;

            if (ev.rainbow) {
              mainText = `✦ 虹彩 +${formatAmount(ev.honey)} 蜂蜜`;
              color = '#ffd6ff';
              strokeColor = '#4a1259';
              scale = 1.2;
            } else if (ev.radiantLaser) {
              mainText = `⚡ 耀光 +${formatAmount(ev.honey)} 蜂蜜`;
              color = '#fff49e';
              strokeColor = '#991834';
              scale = 1.22;
            } else if (ev.ammoVolley) {
              mainText = `✦ 铳翼礼花 +${formatAmount(ev.pollen)} 花粉`;
              color = '#ffe875';
              strokeColor = '#3a2210';
              scale = 1.14;
            } else if (ev.isCrit) {
              mainText = `CRIT! +${formatAmount(ev.honey)} 蜂蜜`;
              color = '#fff29c';
              strokeColor = '#9e1933';
              scale = 1.18;
            } else {
              mainText = `+${formatAmount(ev.honey)} 蜂蜜`;
              color = '#f8e081';
              strokeColor = '#2a1610';
            }

            this.spawnFloatingText({
              x: hivePos.x + jitterX,
              y: hivePos.y - 28,
              vy: ev.isCrit || isSpecial ? -44 : -32,
              text: mainText,
              color,
              strokeColor,
              scale,
              maxAge: ev.isCrit || isSpecial ? 1.55 : 1.15,
              isCrit: ev.isCrit || isSpecial,
            });

            if (ev.iceHoney >= 0.1) {
              this.spawnFloatingText({
                x: hivePos.x + jitterX + randomRange(-10, 14),
                y: hivePos.y - 46,
                vy: -36,
                text: `+${formatAmount(ev.iceHoney)} 冰蜂蜜`,
                color: '#8be8ff',
                strokeColor: '#133252',
                scale: ev.isCrit || ev.rainbow ? 1.05 : 0.92,
                maxAge: 1.3,
                isCrit: false,
              });
            }
          }
          break;
        }

        case 'BEE_PETTED': {
          playSfx('pet', sfxOpts);
          resolver.onBeeBounce?.(ev.beeId);
          const pos = resolver.getBeePos(ev.beeId) ?? { x: viewport.width * 0.5, y: viewport.height * 0.5 };
          this.spawnHearts(pos.x, pos.y - 6, 5);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 26,
            vy: -38,
            text: `+${formatAmount(ev.honeyBonus)} 蜂蜜 ♥`,
            color: '#ff9cb8',
            strokeColor: '#451c1e',
            scale: 1.05,
            maxAge: 1.35,
            isCrit: false,
          });
          if (showSpeechBubbles && ev.line) {
            const bee = snapshot.bees.find((b) => b.id === ev.beeId);
            const isGothic = bee?.faction === 'avemujica' || bee?.aveMujicaMember != null;
            this.spawnBubble({
              text: ev.line,
              severity: isGothic ? 'gothic' : 'celebrate',
              anchorKind: 'bee',
              anchorId: ev.beeId,
              fallbackX: pos.x,
              fallbackY: pos.y,
              duration: 3.8,
              force: true,
            });
          }
          break;
        }

        case 'BEE_WARMED': {
          playSfx('thaw', sfxOpts);
          resolver.onBeeHitShake?.(ev.beeId);
          const pos = resolver.getBeePos(ev.beeId) ?? { x: viewport.width * 0.5, y: viewport.height * 0.5 };
          this.spawnIceShatter(pos.x, pos.y, ev.thawed);
          if (ev.thawed) {
            this.spawnHearts(pos.x, pos.y - 8, 3);
          }
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 28,
            vy: -40,
            text: ev.thawed ? '解冻! 暖洋洋 10s' : `搓暖 -${Math.round(Math.abs(ev.frostDelta))}`,
            color: ev.thawed ? '#fff099' : '#9be8ff',
            strokeColor: ev.thawed ? '#6b2c12' : '#163554',
            scale: ev.thawed ? 1.12 : 1.0,
            maxAge: 1.45,
            isCrit: ev.thawed,
          });
          if (showSpeechBubbles && ev.line && ev.thawed) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'bee',
              anchorId: ev.beeId,
              fallbackX: pos.x,
              fallbackY: pos.y,
              duration: 4.0,
              force: true,
            });
          }
          break;
        }

        case 'BEE_CHILLED': {
          const pos = resolver.getBeePos(ev.beeId) ?? resolver.getHivePos(ev.hiveId);
          if (pos) {
            this.spawnIceShatter(pos.x, pos.y, false);
            if ((showSpeechBubbles || showFrostAlerts) && now - this.lastFrostAlertBubbleAt > 8500) {
              this.lastFrostAlertBubbleAt = now;
              this.spawnBubble({
                text: ev.line || pick(CHILLED_CHATTER),
                severity: 'warn',
                anchorKind: 'bee',
                anchorId: ev.beeId,
                fallbackX: pos.x,
                fallbackY: pos.y,
                duration: 4.5,
              });
            }
          }
          break;
        }

        case 'BEE_FROZEN': {
          const pos = resolver.getBeePos(ev.beeId) ?? resolver.getHivePos(ev.hiveId);
          if (pos) {
            this.spawnIceShatter(pos.x, pos.y, true);
            this.spawnFloatingText({
              x: pos.x,
              y: pos.y - 26,
              vy: -24,
              text: '❄ 冻僵了!',
              color: '#8be8ff',
              strokeColor: '#10243d',
              scale: 1.1,
              maxAge: 1.6,
              isCrit: false,
            });
            if (showFrostAlerts && now - this.lastFrostAlertBubbleAt > 6000) {
              this.lastFrostAlertBubbleAt = now;
              this.spawnBubble({
                text: ev.line || pick(FROZEN_CHATTER),
                severity: 'alert',
                anchorKind: 'bee',
                anchorId: ev.beeId,
                fallbackX: pos.x,
                fallbackY: pos.y,
                duration: 5.5,
                force: true,
              });
            }
          }
          break;
        }

        case 'HIVE_PATTED': {
          playSfx('thaw', sfxOpts);
          resolver.onHivePat?.(ev.hiveId);
          const pos = resolver.getHivePos(ev.hiveId);
          if (pos) {
            this.spawnIceShatter(pos.x, pos.y - 8, false);
            this.spawnThermalWave(pos.x, pos.y, 58, '#ffae42');
            this.spawnFloatingText({
              x: pos.x,
              y: pos.y - 36,
              vy: -36,
              text: `轻拍除霜 -${Math.round(Math.abs(ev.frostDelta))}`,
              color: '#ffd670',
              strokeColor: '#451c1e',
              scale: 1.05,
              maxAge: 1.4,
              isCrit: false,
            });
          }
          break;
        }

        case 'HEAT_PULSE': {
          playSfx('defrost5', sfxOpts);
          resolver.onHivePat?.(ev.hiveId);
          const pos = resolver.getHivePos(ev.hiveId);
          if (pos) {
            this.spawnThermalWave(pos.x, pos.y, 92, '#ff7b29');
            this.spawnFloatingText({
              x: pos.x,
              y: pos.y - 42,
              vy: -40,
              text: `🔥 热能脉冲 -${Math.round(Math.abs(ev.frostDelta))}`,
              color: '#fff099',
              strokeColor: '#7a250d',
              scale: 1.16,
              maxAge: 1.6,
              isCrit: true,
            });
          }
          break;
        }

        case 'BEE_EVOLVED': {
          playSfx('evolve', sfxOpts);
          resolver.onBeeEvolve?.(ev.beeId);
          const pos = resolver.getBeePos(ev.beeId) ?? { x: viewport.width * 0.5, y: viewport.height * 0.45 };
          this.spawnCelebrationBurst(pos.x, pos.y, ev.newElite === 2 ? 28 : 18);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 34,
            vy: -42,
            text: ev.newElite === 2 ? '✦ 精英化二阶 E2!' : '✦ 精英化一阶 E1!',
            color: ev.newElite === 2 ? '#fff49e' : '#8be8ff',
            strokeColor: '#3b1c17',
            scale: 1.24,
            maxAge: 2.0,
            isCrit: true,
          });
          if (showSpeechBubbles) {
            this.spawnBubble({
              text:
                ev.line ||
                (ev.newElite === 2
                  ? '精英化二阶完成！蜂蜜产线全功率运转！愿金冠照耀桌面！'
                  : '精英化一阶完成！该蜜蜂已换装战术徽章，效率大幅提升！'),
              severity: 'celebrate',
              anchorKind: 'bee',
              anchorId: ev.beeId,
              fallbackX: pos.x,
              fallbackY: pos.y,
              duration: 5.0,
              force: true,
            });
          }
          break;
        }

        case 'AIRDROP_SPAWNED': {
          const pos = resolver.getAirdropPos() ?? {
            x: ev.airdrop.pos.x * viewport.width,
            y: ev.airdrop.pos.y * viewport.height,
          };
          this.spawnParticle({
            kind: 'ring',
            x: pos.x,
            y: pos.y,
            vx: 0,
            vy: 0,
            gravity: 0,
            size: 64,
            color: '#f8e081',
            maxAge: 0.85,
            rotation: 0,
            vRot: 0,
          });
          if (showSpeechBubbles) {
            this.spawnBubble({
              text: '可露希尔蜜糖空投已投放至桌面，快点击领取补给！',
              severity: 'info',
              anchorKind: 'screen',
              fallbackX: viewport.width - 170,
              fallbackY: viewport.height - 96,
              duration: 4.5,
            });
          }
          break;
        }

        case 'AIRDROP_CLAIMED': {
          playSfx('crate', sfxOpts);
          const pos = resolver.getAirdropPos() ?? {
            x: viewport.width * 0.5,
            y: viewport.height * 0.4,
          };
          this.spawnCelebrationBurst(pos.x, pos.y, 26);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 24,
            vy: -44,
            text: `空投 +${formatAmount(ev.honey)} 蜂蜜!`,
            color: '#fff29c',
            strokeColor: '#451c1e',
            scale: 1.22,
            maxAge: 1.8,
            isCrit: true,
          });
          if (ev.pollen >= 1) {
            this.spawnFloatingText({
              x: pos.x + 12,
              y: pos.y - 46,
              vy: -38,
              text: `+${formatAmount(ev.pollen)} 花粉`,
              color: '#ffe07d',
              strokeColor: '#451c1e',
              scale: 1.0,
              maxAge: 1.6,
              isCrit: false,
            });
          }
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'screen',
              fallbackX: pos.x,
              fallbackY: pos.y - 40,
              duration: 4.2,
              force: true,
            });
          }
          break;
        }

        case 'PRTS_MESSAGE': {
          const isAlert = ev.severity === 'alert';
          if ((isAlert && (showFrostAlerts || showSpeechBubbles)) || showSpeechBubbles) {
            const beePos = ev.beeId ? resolver.getBeePos(ev.beeId) : null;
            this.spawnBubble({
              text: ev.text,
              severity: ev.severity,
              anchorKind: beePos && ev.beeId ? 'bee' : 'screen',
              anchorId: beePos ? ev.beeId : undefined,
              fallbackX: beePos ? beePos.x : viewport.width - 170,
              fallbackY: beePos ? beePos.y : viewport.height - 96,
              duration: isAlert ? 5.2 : 4.2,
              force: ev.severity === 'celebrate' || isAlert,
            });
          }
          break;
        }

        // =====================================================================
        // v2.0 Stronghold Protocol, Equipment, Ave Mujica FEVER & Keeper Avatar
        // =====================================================================

        case 'fever_start': {
          playSfx('fever', sfxOpts);
          resolver.onHiveFever?.(ev.hiveId);
          const pos = resolver.getHivePos(ev.hiveId) ?? {
            x: viewport.width * 0.5,
            y: viewport.height * 0.5,
          };
          this.spawnFeverExplosion(pos.x, pos.y);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 44,
            vy: -42,
            text: `♪ FEVER TIME! (${Math.round(ev.durationSec)}s)`,
            color: '#ffd4f0',
            strokeColor: '#7a0f2c',
            scale: 1.28,
            maxAge: 2.2,
            isCrit: true,
          });
          if (showSpeechBubbles) {
            this.spawnBubble({
              text: ev.line || '【毋畏遗忘 · FEVER TIME！】舞台灯光点亮，全箱冰块震碎！',
              severity: 'gothic',
              anchorKind: 'hive',
              anchorId: ev.hiveId,
              fallbackX: pos.x,
              fallbackY: pos.y - 46,
              duration: 5.2,
              force: true,
            });
          }
          break;
        }

        case 'equip_drop': {
          playSfx('crate', sfxOpts);
          const pos =
            (ev.beeId ? resolver.getBeePos(ev.beeId) : null) ??
            (ev.hiveId ? resolver.getHivePos(ev.hiveId) : null) ?? {
              x: viewport.width - 160,
              y: viewport.height - 110,
            };
          const equipName =
            snapshot.catalog?.equips?.[ev.instance.itemId]?.name ?? ev.instance.itemId;

          this.spawnParticle({
            kind: 'crate',
            x: pos.x,
            y: pos.y - 14,
            vx: randomRange(-12, 12),
            vy: -46,
            gravity: 34,
            size: 24,
            color: '#f8e081',
            maxAge: 1.45,
            rotation: 0,
            vRot: 0,
          });
          this.spawnCelebrationBurst(pos.x, pos.y - 10, 12);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 40,
            vy: -38,
            text: `📦 装备掉落: ${equipName}`,
            color: '#fff29c',
            strokeColor: '#3b2010',
            scale: 1.12,
            maxAge: 1.85,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: ev.hiveId ? 'hive' : 'screen',
              anchorId: ev.hiveId,
              fallbackX: pos.x,
              fallbackY: pos.y - 44,
              duration: 4.0,
            });
          }
          break;
        }

        case 'equip_merge': {
          playSfx('merge', sfxOpts);
          const pos = resolver.getAvatarPos() ?? {
            x: viewport.width - 180,
            y: viewport.height - 110,
          };
          const equipName =
            snapshot.catalog?.equips?.[ev.result.itemId]?.name ?? ev.result.itemId;
          const isCombo = ev.result.tier === 'combo';
          if (isCombo) {
            this.spawnRainbowBurst(pos.x, pos.y - 16, 20);
          } else {
            this.spawnCelebrationBurst(pos.x, pos.y - 16, 14);
          }
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 42,
            vy: -38,
            text: isCombo ? `✦ 神话锻造: ${equipName}!` : `⚒ 装备进阶: ${equipName}`,
            color: isCombo ? '#ffd8ff' : '#fff099',
            strokeColor: isCombo ? '#4e125c' : '#3a2210',
            scale: isCombo ? 1.2 : 1.08,
            maxAge: 1.85,
            isCrit: isCombo,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: isCombo ? 'gothic' : 'celebrate',
              anchorKind: 'screen',
              fallbackX: viewport.width - 180,
              fallbackY: viewport.height - 96,
              duration: 4.4,
              force: isCombo,
            });
          }
          break;
        }

        case 'miracle_proc': {
          playSfx('evolve', sfxOpts);
          const pos =
            resolver.getBeePos(ev.beeId) ??
            resolver.getHivePos(ev.hiveId) ?? {
              x: viewport.width * 0.5,
              y: viewport.height * 0.45,
            };
          this.spawnRainbowBurst(pos.x, pos.y - 12, 20);
          const detail =
            ev.kind === 'skill_point'
              ? `+${ev.amount} 研发点!`
              : ev.kind === 'equip_drop'
                ? '天降装备!'
                : `虹彩 +${formatAmount(ev.amount)} 蜂蜜!`;
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 36,
            vy: -42,
            text: `✨ 奇迹降临 · ${detail}`,
            color: '#ffe0ff',
            strokeColor: '#4c1460',
            scale: 1.22,
            maxAge: 1.9,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'bee',
              anchorId: ev.beeId,
              fallbackX: pos.x,
              fallbackY: pos.y,
              duration: 4.5,
              force: true,
            });
          }
          break;
        }

        case 'aegir_wave': {
          const hivePos = resolver.getHivePos(ev.hiveId);
          if (hivePos) {
            this.spawnAegirWave(hivePos.x, hivePos.y);
            this.spawnFloatingText({
              x: hivePos.x,
              y: hivePos.y - 40,
              vy: -38,
              text: `🌊 深海潮汐 +${formatAmount(ev.totalHoney)} 蜂蜜`,
              color: '#8cf9ef',
              strokeColor: '#0e3447',
              scale: 1.15,
              maxAge: 1.65,
              isCrit: true,
            });
          }
          for (const bid of ev.beeIds.slice(0, 6)) {
            const bp = resolver.getBeePos(bid);
            if (bp) {
              this.spawnParticle({
                kind: 'ripple',
                x: bp.x,
                y: bp.y,
                vx: 0,
                vy: 0,
                gravity: 0,
                size: 38,
                color: '#38e8d4',
                secondaryColor: '#7de2fc',
                maxAge: 0.65,
                rotation: 0,
                vRot: 0,
              });
            }
          }
          break;
        }

        case 'covenant_stack': {
          const pos =
            (ev.beeId ? resolver.getBeePos(ev.beeId) : null) ?? resolver.getHivePos(ev.hiveId);
          if (!pos) break;
          const prev = this.lastStackPopupByHive.get(ev.hiveId) ?? 0;
          if (now - prev >= 1400) {
            this.lastStackPopupByHive.set(ev.hiveId, now);
            const factionName = snapshot.catalog?.factions?.[ev.faction]?.name ?? ev.faction;
            const accent = snapshot.catalog?.factions?.[ev.faction]?.accentColor ?? '#38d9c0';
            this.spawnParticle({
              kind: 'sparkle',
              x: pos.x,
              y: pos.y - 14,
              vx: 0,
              vy: -28,
              gravity: 0,
              size: 4,
              color: accent,
              maxAge: 0.65,
              rotation: 0,
              vRot: 0,
            });
            this.spawnFloatingText({
              x: pos.x + randomRange(-16, 16),
              y: pos.y - 34,
              vy: -28,
              text: `${factionName} +${ev.delta}层 (${ev.totalStacks})`,
              color: accent,
              strokeColor: '#121822',
              scale: 0.9,
              maxAge: 1.15,
              isCrit: false,
            });
          }
          break;
        }

        case 'AVATAR_CHEER': {
          playSfx(ev.avatarId === 'morpheus' ? 'carlton' : 'pet', sfxOpts);
          resolver.onAvatarCheer?.();
          const pos = resolver.getAvatarPos() ?? {
            x: ev.pos.x * viewport.width,
            y: ev.pos.y * viewport.height,
          };
          this.spawnAvatarCheer(pos.x, pos.y, ev.avatarId);
          if (ev.honeyBonus > 0) {
            this.spawnFloatingText({
              x: pos.x,
              y: pos.y - 42,
              vy: -40,
              text:
                ev.avatarId === 'shu'
                  ? `+${formatAmount(ev.honeyBonus)} 蜂蜜 · 岁稔祝福`
                  : `+${formatAmount(ev.honeyBonus)} 蜂蜜`,
              color: ev.avatarId === 'sakiko' ? '#ffd4f0' : '#fff099',
              strokeColor: ev.avatarId === 'sakiko' ? '#6e1028' : '#2a1c10',
              scale: 1.12,
              maxAge: 1.55,
              isCrit: true,
            });
          }
          if (ev.text) {
            const severity: BubbleSeverity =
              ev.avatarId === 'sakiko'
                ? 'gothic'
                : ev.avatarId === 'shu' || ev.avatarId === 'custom'
                  ? 'celebrate'
                  : 'info';
            this.spawnBubble({
              text: ev.text,
              severity,
              anchorKind: 'avatar',
              fallbackX: pos.x,
              fallbackY: pos.y - 44,
              duration: 4.5,
              force: true,
            });
          }
          break;
        }

        // =====================================================================
        // v2.5 Soulsborne Crisis Protocol Events
        // =====================================================================

        case 'BONFIRE_LIT': {
          playSfx('bonfire', sfxOpts);
          resolver.onBonfireKindled?.();
          const pos = resolver.getBonfirePos() ?? {
            x: viewport.width * 0.56,
            y: viewport.height * 0.85,
          };
          this.spawnThermalWave(pos.x, pos.y, 96, '#ff9d2e');
          for (let i = 0; i < 16; i++) {
            this.spawnBonfireEmber(pos.x, pos.y, 1, true);
          }
          this.spawnSoulsBanner('BONFIRE LIT', '篝火已点燃', 'gold', 3.0);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 42,
            vy: -38,
            text:
              ev.estusRefilled > 0
                ? `🔥 薪火 ${Math.round(ev.fuel)}% · 原素瓶补满`
                : `🔥 篝火已点燃 (${Math.round(ev.fuel)}%)`,
            color: '#fff29c',
            strokeColor: '#5c1f0c',
            scale: 1.12,
            maxAge: 1.65,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'bonfire',
              fallbackX: pos.x,
              fallbackY: pos.y - 44,
              duration: 4.2,
              force: true,
            });
          }
          break;
        }

        case 'ESTUS_DRINK': {
          playSfx('estus', sfxOpts);
          const origin =
            resolver.getAvatarPos() ??
            resolver.getBonfirePos() ?? {
              x: viewport.width * 0.5,
              y: viewport.height * 0.6,
            };
          this.spawnEstusBurst(origin.x, origin.y);
          for (const h of snapshot.hives.slice(0, 9)) {
            const hp = resolver.getHivePos(h.id);
            if (hp) {
              this.spawnParticle({
                kind: 'ripple',
                x: hp.x,
                y: hp.y,
                vx: 0,
                vy: 0,
                gravity: 0,
                size: 72,
                color: '#6ef7b8',
                secondaryColor: '#ffe36b',
                maxAge: 0.72,
                rotation: 0,
                vRot: 0,
              });
            }
          }
          this.spawnFloatingText({
            x: origin.x,
            y: origin.y - 42,
            vy: -40,
            text: `🧪 原素澎湃! 全箱解冻 +50% 速 (${Math.round(ev.hasteDurationSec)}s)`,
            color: '#9affd4',
            strokeColor: '#0e3b2c',
            scale: 1.18,
            maxAge: 1.85,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'screen',
              fallbackX: viewport.width - 180,
              fallbackY: viewport.height - 96,
              duration: 4.2,
              force: true,
            });
          }
          break;
        }

        case 'INVADER_SPAWN': {
          const pos = resolver.getInvaderPos() ?? {
            x: ev.invader.pos.x * viewport.width,
            y: ev.invader.pos.y * viewport.height,
          };
          this.spawnParticle({
            kind: 'ring',
            x: pos.x,
            y: pos.y,
            vx: 0,
            vy: 0,
            gravity: 0,
            size: 112,
            color: '#e61c3c',
            maxAge: 0.85,
            rotation: 0,
            vRot: 0,
          });
          const invLabel = ev.invader.title.startsWith('暗灵')
            ? ev.invader.title
            : `暗灵【${ev.invader.title}】`;
          this.spawnSoulsBanner(
            'DARK SPIRIT INVADED',
            `${invLabel} 已入侵`,
            'crimson',
            3.4,
          );
          if (showSpeechBubbles || showFrostAlerts) {
            this.spawnBubble({
              text: ev.line || `${invLabel}已入侵！速点桌面弹反！`,
              severity: 'alert',
              anchorKind: 'screen',
              fallbackX: pos.x,
              fallbackY: pos.y - 54,
              duration: 5.0,
              force: true,
            });
          }
          break;
        }

        case 'INVADER_PARRY': {
          playSfx('parry', sfxOpts);
          resolver.onInvaderParried?.();
          const pos = resolver.getInvaderPos() ?? {
            x: ev.pos.x * viewport.width,
            y: ev.pos.y * viewport.height,
          };
          this.spawnSekiroParry(pos.x, pos.y);
          this.spawnFloatingText({
            x: pos.x + randomRange(-18, 18),
            y: pos.y - 36,
            vy: -48,
            text: `铛! PARRY! (${ev.hp}/${ev.maxHp})`,
            color: '#fff49e',
            strokeColor: '#8c1a14',
            scale: 1.28,
            maxAge: 1.1,
            isCrit: true,
          });
          break;
        }

        case 'ENEMY_FELLED': {
          playSfx('enemy_felled', sfxOpts);
          const pos = resolver.getInvaderPos() ?? {
            x: ev.pos.x * viewport.width,
            y: ev.pos.y * viewport.height,
          };
          this.spawnSekiroParry(pos.x, pos.y);
          this.spawnCelebrationBurst(pos.x, pos.y, 30);
          this.spawnSoulsBanner('ENEMY FELLED', '强敌已讨伐', 'gold', 3.5);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 32,
            vy: -44,
            text: `+${formatAmount(ev.honeyReward)} 蜂蜜 · 战利品!`,
            color: '#fff29c',
            strokeColor: '#4a1b0e',
            scale: 1.24,
            maxAge: 2.0,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'screen',
              fallbackX: viewport.width - 180,
              fallbackY: viewport.height - 96,
              duration: 4.8,
              force: true,
            });
          }
          break;
        }

        case 'HONEY_LOST': {
          playSfx('honey_lost', sfxOpts);
          const pos = resolver.getSoulOrbPos() ?? {
            x: ev.orb.pos.x * viewport.width,
            y: ev.orb.pos.y * viewport.height,
          };
          this.spawnParticle({
            kind: 'ring',
            x: pos.x,
            y: pos.y,
            vx: 0,
            vy: 0,
            gravity: 0,
            size: 88,
            color: '#c41834',
            maxAge: 0.85,
            rotation: 0,
            vRot: 0,
          });
          this.spawnSoulsBanner('HONEY LOST', '蜜已失落 · 90秒内速点击捡魂', 'dark-crimson', 3.6);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 36,
            vy: -30,
            text: `-${formatAmount(ev.honeyLost)} 蜂蜜 (点击捡魂!)`,
            color: '#ff96a6',
            strokeColor: '#3d0814',
            scale: 1.18,
            maxAge: 2.1,
            isCrit: true,
          });
          if (showSpeechBubbles || showFrostAlerts) {
            this.spawnBubble({
              text: ev.line || 'HONEY LOST！失落蜜魂已掉落桌面，90 秒内速去跑尸拾回！',
              severity: 'alert',
              anchorKind: 'screen',
              fallbackX: pos.x,
              fallbackY: pos.y - 46,
              duration: 5.4,
              force: true,
            });
          }
          break;
        }

        case 'SOULS_RETRIEVED': {
          playSfx('mission', sfxOpts);
          const pos = resolver.getSoulOrbPos() ?? {
            x: ev.pos.x * viewport.width,
            y: ev.pos.y * viewport.height,
          };
          this.spawnEstusBurst(pos.x, pos.y);
          this.spawnSoulsBanner('SOULS RETRIEVED', '魂已拾回', 'emerald', 3.2);
          const total = ev.honeyRecovered + ev.bonusHoney;
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 34,
            vy: -42,
            text: `+${formatAmount(total)} 蜜魂夺回!`,
            color: '#8effd2',
            strokeColor: '#0c3626',
            scale: 1.24,
            maxAge: 1.9,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'screen',
              fallbackX: pos.x,
              fallbackY: pos.y - 44,
              duration: 4.5,
              force: true,
            });
          }
          break;
        }

        case 'NG_PLUS_ASCEND': {
          playSfx('enemy_felled', sfxOpts);
          const pos = resolver.getBonfirePos() ?? {
            x: viewport.width * 0.5,
            y: viewport.height * 0.5,
          };
          this.spawnCelebrationBurst(pos.x, pos.y, 34);
          this.spawnThermalWave(pos.x, pos.y, 130, '#ffae33');
          this.spawnSoulsBanner(
            `NG+${ev.ngPlusLevel} ASCENDED`,
            '传火周目开启 · 愿薪王指引蜂群',
            'amber',
            3.8,
          );
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'bonfire',
              fallbackX: pos.x,
              fallbackY: pos.y - 48,
              duration: 5.2,
              force: true,
            });
          }
          break;
        }

        // =====================================================================
        // v2.1 Guided Missions, Ice Hive 10s-Defrost-5, Nectar Treat & Carlton
        // =====================================================================

        case 'MISSION_CLAIMED': {
          playSfx('mission', sfxOpts);
          const pos = resolver.getAvatarPos() ?? {
            x: viewport.width - 170,
            y: viewport.height - 96,
          };
          this.spawnCelebrationBurst(pos.x, pos.y - 12, 18);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 44,
            vy: -38,
            text: `✦ 指令达成 · ${ev.title}`,
            color: '#fff29c',
            strokeColor: '#19313d',
            scale: 1.14,
            maxAge: 1.85,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'screen',
              fallbackX: viewport.width - 180,
              fallbackY: viewport.height - 96,
              duration: 4.2,
              force: true,
            });
          }
          break;
        }

        case 'DEFROST_5_BURST': {
          if (!ev.auto || ev.thawedCount > 0) {
            playSfx('defrost5', sfxOpts);
          }
          resolver.onHivePat?.(ev.hiveId);
          const pos = resolver.getHivePos(ev.hiveId);
          if (pos) {
            // Sweeping cyan-to-warm defrost rings over the Ice Hive
            this.spawnParticle({
              kind: 'ripple',
              x: pos.x,
              y: pos.y,
              vx: 0,
              vy: 0,
              gravity: 0,
              size: 104,
              color: '#7de2fc',
              secondaryColor: '#ffbe4d',
              maxAge: 0.82,
              rotation: 0,
              vRot: 0,
            });
            this.spawnThermalWave(pos.x, pos.y, 76, '#ffae42');
            this.spawnFloatingText({
              x: pos.x,
              y: pos.y - 42,
              vy: -38,
              text: ev.auto
                ? `❄ 自动热阀 · 解霜 ${ev.thawedCount} 只`
                : `❄ 脉冲解冻! 解冻 ${ev.thawedCount} 只`,
              color: '#b8f4ff',
              strokeColor: '#163554',
              scale: ev.auto ? 1.0 : 1.16,
              maxAge: 1.55,
              isCrit: !ev.auto,
            });
            if (!ev.auto && showSpeechBubbles && ev.line) {
              this.spawnBubble({
                text: ev.line,
                severity: 'celebrate',
                anchorKind: 'hive',
                anchorId: ev.hiveId,
                fallbackX: pos.x,
                fallbackY: pos.y - 46,
                duration: 3.8,
              });
            }
          }
          for (const bid of ev.beeIds.slice(0, 5)) {
            resolver.onBeeHitShake?.(bid);
            const bp = resolver.getBeePos(bid);
            if (bp) {
              this.spawnIceShatter(bp.x, bp.y, true);
            }
          }
          break;
        }

        case 'NECTAR_TREAT_DROP': {
          playSfx('treat', sfxOpts);
          const pos = {
            x: ev.treat.pos.x * viewport.width,
            y: ev.treat.pos.y * viewport.height,
          };
          this.spawnParticle({
            kind: 'ripple',
            x: pos.x,
            y: pos.y,
            vx: 0,
            vy: 0,
            gravity: 0,
            size: 84,
            color: '#f8e081',
            secondaryColor: '#38d9c0',
            maxAge: 0.78,
            rotation: 0,
            vRot: 0,
          });
          this.spawnTreatNibble(pos.x, pos.y);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 34,
            vy: -36,
            text: '🍬 源石蜜糖投放! +40% 速',
            color: '#fff29c',
            strokeColor: '#451c1e',
            scale: 1.14,
            maxAge: 1.65,
            isCrit: true,
          });
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'screen',
              fallbackX: pos.x,
              fallbackY: pos.y - 44,
              duration: 3.8,
              force: true,
            });
          }
          break;
        }

        case 'CARLTON_REVIVE': {
          playSfx('carlton', sfxOpts);
          resolver.onBeeBounce?.(ev.beeId);
          const pos =
            resolver.getBeePos(ev.beeId) ??
            resolver.getHivePos(ev.hiveId) ?? {
              x: viewport.width * 0.5,
              y: viewport.height * 0.5,
            };
          this.spawnCarltonBurst(pos.x, pos.y);
          this.spawnFloatingText({
            x: pos.x,
            y: pos.y - 36,
            vy: -42,
            text: `✦ 卡尔顿梦境重生! +${formatAmount(ev.honeyBonus)} 蜂蜜`,
            color: '#e5d4ff',
            strokeColor: '#341c5c',
            scale: 1.2,
            maxAge: 1.9,
            isCrit: true,
          });
          if (ev.frostCleared > 0) {
            this.spawnFloatingText({
              x: pos.x + 8,
              y: pos.y - 54,
              vy: -34,
              text: `全箱驱寒 -${Math.round(ev.frostCleared)}`,
              color: '#9ceeff',
              strokeColor: '#1a2e4a',
              scale: 0.96,
              maxAge: 1.5,
              isCrit: false,
            });
          }
          if (showSpeechBubbles && ev.line) {
            this.spawnBubble({
              text: ev.line,
              severity: 'gothic',
              anchorKind: 'bee',
              anchorId: ev.beeId,
              fallbackX: pos.x,
              fallbackY: pos.y - 34,
              duration: 4.5,
              force: true,
            });
          }
          break;
        }
      }
    }
  }

  // =========================================================================
  // Update & Ambient PRTS / Ave Mujica / Avatar Chatter
  // =========================================================================

  public update(dt: number, snapshot: GameSnapshot | null, resolver: EntityPosResolver): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dt;
      if (ft.age >= ft.maxAge) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.28, dt);
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.bubbles.splice(i, 1);
      }
    }

    for (let i = this.banners.length - 1; i >= 0; i--) {
      const bn = this.banners[i];
      bn.age += dt;
      if (bn.age >= bn.maxAge) {
        this.banners.splice(i, 1);
      }
    }

    if (snapshot && !snapshot.paused && snapshot.settings.showSpeechBubbles) {
      this.ambientChatterCooldown -= dt;
      if (this.ambientChatterCooldown <= 0) {
        this.ambientChatterCooldown = randomRange(22, 34);
        if (this.bubbles.length === 0) {
          this.triggerAmbientChatter(snapshot, resolver);
        }
      }
    }
  }

  private triggerAmbientChatter(snapshot: GameSnapshot, resolver: EntityPosResolver): void {
    const deployed = snapshot.bees.filter((b) => b.hiveId !== null);

    // 1. Prioritize urgent frozen bee reminder
    const frozenBees = deployed.filter((b) => b.frost >= 100);
    if (frozenBees.length > 0 && snapshot.settings.showFrostAlerts) {
      const target = pick(frozenBees);
      const pos = resolver.getBeePos(target.id);
      if (pos) {
        this.spawnBubble({
          text: pick(FROZEN_CHATTER),
          severity: 'alert',
          anchorKind: 'bee',
          anchorId: target.id,
          fallbackX: pos.x,
          fallbackY: pos.y,
          duration: 5.0,
        });
        return;
      }
    }

    // 2. Chilled bee reminder
    const chilledBees = deployed.filter((b) => b.frost >= 50 && b.frost < 100);
    if (chilledBees.length > 0 && snapshot.settings.showFrostAlerts && Math.random() < 0.6) {
      const target = pick(chilledBees);
      const pos = resolver.getBeePos(target.id);
      if (pos) {
        this.spawnBubble({
          text: pick(CHILLED_CHATTER),
          severity: 'warn',
          anchorKind: 'bee',
          anchorId: target.id,
          fallbackX: pos.x,
          fallbackY: pos.y,
          duration: 4.4,
        });
        return;
      }
    }

    // 3. Keeper Avatar charming idle voice line (when visible on desktop)
    if (snapshot.settings.showAvatar !== false && Math.random() < 0.28) {
      const avPos = resolver.getAvatarPos();
      const avatarId = snapshot.settings.avatarId ?? 'doctor';
      const entry = snapshot.catalog?.avatars?.[avatarId];
      if (avPos && entry && entry.chatter.length > 0) {
        this.spawnBubble({
          text: pick(entry.chatter),
          severity: avatarId === 'sakiko' ? 'gothic' : avatarId === 'shu' ? 'celebrate' : 'info',
          anchorKind: 'avatar',
          fallbackX: avPos.x,
          fallbackY: avPos.y - 44,
          duration: 4.6,
        });
        return;
      }
    }

    // 3b. Soulsborne ground-message banter near Bonfire when not casual
    if (snapshot.souls && snapshot.souls.difficulty !== 'casual' && Math.random() < 0.2) {
      const bfPos = resolver.getBonfirePos();
      if (bfPos) {
        this.spawnBubble({
          text: pick(SOULS_GROUND_MESSAGES),
          severity: snapshot.souls.bonfireFuel <= 0 ? 'warn' : 'celebrate',
          anchorKind: 'bonfire',
          fallbackX: bfPos.x,
          fallbackY: bfPos.y - 44,
          duration: 4.6,
        });
        return;
      }
    }

    if (deployed.length === 0) return;

    // 4. Ave Mujica banter when collab bees are flying
    const aveBees = deployed.filter((b) => b.faction === 'avemujica' || b.aveMujicaMember != null);
    if (aveBees.length > 0 && Math.random() < 0.32) {
      const target = pick(aveBees);
      const pos = resolver.getBeePos(target.id);
      if (pos) {
        const memberQuote = target.aveMujicaMember
          ? snapshot.catalog?.aveMujicaMembers?.[target.aveMujicaMember]?.quote
          : undefined;
        this.spawnBubble({
          text: memberQuote && Math.random() < 0.55 ? memberQuote : pick(AVEMUJICA_CHATTER),
          severity: 'gothic',
          anchorKind: 'bee',
          anchorId: target.id,
          fallbackX: pos.x,
          fallbackY: pos.y,
          duration: 4.5,
        });
        return;
      }
    }

    // 5. Swift Tier-3 Resonance brag
    const tier3Hive = snapshot.hives.find((h) => snapshot.computedHives[h.id]?.swiftTier3Active);
    if (tier3Hive && Math.random() < 0.25) {
      const swiftInHive = deployed.find((b) => b.hiveId === tier3Hive.id && b.type === 'swift');
      if (swiftInHive) {
        const pos = resolver.getBeePos(swiftInHive.id);
        if (pos) {
          this.spawnBubble({
            text: '【灵巧盟约·三阶激活】八向加速气流展开，桌面起飞！',
            severity: 'info',
            anchorKind: 'bee',
            anchorId: swiftInHive.id,
            fallbackX: pos.x,
            fallbackY: pos.y,
            duration: 4.4,
          });
          return;
        }
      }
    }

    // 6. Random bee operator line or caring Doctor reminder
    const target = pick(deployed);
    const pos = resolver.getBeePos(target.id);
    if (!pos) return;
    const pool = Math.random() < 0.45 ? DAILY_CHATTER : (CLASS_CHATTER[target.type] ?? DAILY_CHATTER);
    this.spawnBubble({
      text: pick(pool),
      severity: 'info',
      anchorKind: 'bee',
      anchorId: target.id,
      fallbackX: pos.x,
      fallbackY: pos.y,
      duration: 4.2,
    });
  }

  // =========================================================================
  // Canvas Rendering
  // =========================================================================

  public render(ctx: CanvasRenderingContext2D, resolver: EntityPosResolver): void {
    this.renderParticles(ctx);
    this.renderFloatingTexts(ctx);
    this.renderSpeechBubbles(ctx, resolver);
    this.renderSoulsBanners(ctx, resolver);
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const t = p.age / p.maxAge;
      const alpha = Math.max(0, 1 - t * t);
      ctx.save();
      ctx.globalAlpha = alpha;

      switch (p.kind) {
        case 'pixel': {
          const s = Math.max(1.5, p.size * (1 - t * 0.35));
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.round(s), Math.round(s));
          break;
        }

        case 'sparkle': {
          const s = p.size * (0.7 + 0.5 * Math.sin(t * Math.PI));
          ctx.fillStyle = p.color;
          const rx = Math.round(p.x);
          const ry = Math.round(p.y);
          const arm = Math.max(2, Math.round(s));
          ctx.fillRect(rx - arm, ry - 1, arm * 2 + 1, 2);
          ctx.fillRect(rx - 1, ry - arm, 2, arm * 2 + 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(rx - 1, ry - 1, 2, 2);
          break;
        }

        case 'heart': {
          const cell = Math.max(1.5, p.size);
          const halfW = (HEART_MATRIX[0].length * cell) / 2;
          const halfH = (HEART_MATRIX.length * cell) / 2;
          ctx.fillStyle = p.color;
          for (let r = 0; r < HEART_MATRIX.length; r++) {
            for (let c = 0; c < HEART_MATRIX[r].length; c++) {
              if (HEART_MATRIX[r][c]) {
                ctx.fillRect(
                  Math.round(p.x - halfW + c * cell),
                  Math.round(p.y - halfH + r * cell),
                  Math.ceil(cell),
                  Math.ceil(cell),
                );
              }
            }
          }
          break;
        }

        case 'note': {
          const sway = Math.sin(p.rotation) * 5;
          const cell = Math.max(1.5, p.size);
          const halfW = (NOTE_MATRIX[0].length * cell) / 2;
          const halfH = (NOTE_MATRIX.length * cell) / 2;
          const ox = p.x + sway - halfW;
          const oy = p.y - halfH;
          // Crisp dark backdrop for legibility on bright wallpapers
          ctx.fillStyle = 'rgba(18, 10, 22, 0.7)';
          for (let r = 0; r < NOTE_MATRIX.length; r++) {
            for (let c = 0; c < NOTE_MATRIX[r].length; c++) {
              if (NOTE_MATRIX[r][c]) {
                ctx.fillRect(
                  Math.round(ox + c * cell) + 1,
                  Math.round(oy + r * cell) + 1,
                  Math.ceil(cell),
                  Math.ceil(cell),
                );
              }
            }
          }
          ctx.fillStyle = p.color;
          for (let r = 0; r < NOTE_MATRIX.length; r++) {
            for (let c = 0; c < NOTE_MATRIX[r].length; c++) {
              if (NOTE_MATRIX[r][c]) {
                ctx.fillRect(
                  Math.round(ox + c * cell),
                  Math.round(oy + r * cell),
                  Math.ceil(cell),
                  Math.ceil(cell),
                );
              }
            }
          }
          break;
        }

        case 'rice': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          const s = p.size;
          ctx.fillStyle = p.secondaryColor ?? '#e09a24';
          ctx.fillRect(Math.round(-s * 0.65), Math.round(-s * 0.35), Math.max(2, Math.round(s * 1.3)), Math.max(2, Math.round(s * 0.7)));
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(-s * 0.45), Math.round(-s * 0.25), Math.max(2, Math.round(s * 0.9)), Math.max(1, Math.round(s * 0.5)));
          break;
        }

        case 'laser': {
          const ex = p.endX ?? p.x;
          const ey = p.endY ?? p.y;
          ctx.lineCap = 'round';
          ctx.strokeStyle = p.secondaryColor ?? '#ff3657';
          ctx.lineWidth = Math.max(2, (p.size + 4) * (1 - t * 0.65));
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, p.size * 0.65 * (1 - t * 0.5));
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          break;
        }

        case 'ripple': {
          const r1 = p.size * (0.22 + 0.88 * Math.sqrt(t));
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.5, 3.2 * (1 - t));
          ctx.beginPath();
          ctx.arc(p.x, p.y, r1, 0, Math.PI * 2);
          ctx.stroke();

          if (t > 0.14) {
            const t2 = (t - 0.14) / 0.86;
            const r2 = p.size * (0.14 + 0.68 * Math.sqrt(t2));
            ctx.strokeStyle = p.secondaryColor ?? '#7de2fc';
            ctx.lineWidth = Math.max(1, 2.2 * (1 - t2));
            ctx.beginPath();
            ctx.arc(p.x, p.y, r2, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }

        case 'crate': {
          const s = Math.round(p.size);
          const crateImg = this.sprites?.get(ICON_SPRITES.crate);
          if (crateImg) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(crateImg, Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
          } else {
            const rx = Math.round(p.x - s / 2);
            const ry = Math.round(p.y - s / 2);
            ctx.fillStyle = '#242b38';
            ctx.fillRect(rx, ry, s, s);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2;
            ctx.strokeRect(rx, ry, s, s);
            ctx.fillStyle = '#38d9c0';
            ctx.fillRect(rx + 2, ry + 2, 3, 3);
            ctx.fillRect(rx + s - 5, ry + 2, 3, 3);
          }
          break;
        }

        case 'ice-shard': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          const s = p.size * (1 - t * 0.3);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.65, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.65, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(26, 56, 94, 0.7)';
          ctx.lineWidth = 1;
          ctx.stroke();
          break;
        }

        case 'steam': {
          const r = p.size * (0.6 + t * 0.9);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'snow': {
          const s = Math.max(2, Math.round(p.size));
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
          break;
        }

        case 'ring': {
          const radius = p.size * (0.25 + 0.85 * Math.sqrt(t));
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.5, 3.5 * (1 - t));
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }

        case 'crosshair': {
          const r = p.size * (1.25 - 0.35 * t);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = p.secondaryColor ?? '#fff099';
          ctx.beginPath();
          ctx.moveTo(p.x - r - 5, p.y);
          ctx.lineTo(p.x - r + 4, p.y);
          ctx.moveTo(p.x + r - 4, p.y);
          ctx.lineTo(p.x + r + 5, p.y);
          ctx.moveTo(p.x, p.y - r - 5);
          ctx.lineTo(p.x, p.y - r + 4);
          ctx.moveTo(p.x, p.y + r - 4);
          ctx.lineTo(p.x, p.y + r + 5);
          ctx.stroke();
          break;
        }

        case 'parry-clash': {
          // Iconic Sekiro golden-white crossed steel parry flash
          const arm = p.size * (0.55 + 0.75 * Math.sqrt(t));
          const core = Math.max(2, 6 * (1 - t));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);

          ctx.strokeStyle = p.secondaryColor ?? '#ff7b24';
          ctx.lineWidth = core + 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-arm, -arm * 0.45);
          ctx.lineTo(arm, arm * 0.45);
          ctx.moveTo(-arm * 0.45, arm);
          ctx.lineTo(arm * 0.45, -arm);
          ctx.stroke();

          ctx.strokeStyle = p.color;
          ctx.lineWidth = core;
          ctx.beginPath();
          ctx.moveTo(-arm * 0.9, -arm * 0.4);
          ctx.lineTo(arm * 0.9, arm * 0.4);
          ctx.moveTo(-arm * 0.4, arm * 0.9);
          ctx.lineTo(arm * 0.4, -arm * 0.9);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(2, 9 * (1 - t)), 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'flame': {
          const s = Math.max(2, p.size * (1 - t * 0.5));
          const wobble = Math.sin(t * 14 + p.x) * 2;
          ctx.fillStyle = p.color;
          ctx.fillRect(
            Math.round(p.x + wobble - s / 2),
            Math.round(p.y - s / 2),
            Math.round(s),
            Math.round(s * 1.25),
          );
          break;
        }
      }

      ctx.restore();
    }
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const ft of this.floatingTexts) {
      const t = ft.age / ft.maxAge;
      const alpha = t < 0.15 ? t / 0.15 : t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      const pop = ft.isCrit && t < 0.18 ? 1 + 0.25 * Math.sin((t / 0.18) * Math.PI) : 1;
      const fontSize = Math.round(13 * ft.scale * pop);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${fontSize}px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ft.strokeColor;
      ctx.strokeText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.restore();
    }
  }

  private renderSpeechBubbles(ctx: CanvasRenderingContext2D, resolver: EntityPosResolver): void {
    const vp = resolver.getViewport();

    for (const b of this.bubbles) {
      let anchorX = b.fallbackX;
      let anchorY = b.fallbackY;

      if (b.anchorKind === 'bee' && b.anchorId) {
        const p = resolver.getBeePos(b.anchorId);
        if (p) {
          anchorX = p.x;
          anchorY = p.y - 30;
          b.fallbackX = anchorX;
          b.fallbackY = anchorY;
        }
      } else if (b.anchorKind === 'hive' && b.anchorId) {
        const p = resolver.getHivePos(b.anchorId);
        if (p) {
          anchorX = p.x;
          anchorY = p.y - 46;
          b.fallbackX = anchorX;
          b.fallbackY = anchorY;
        }
      } else if (b.anchorKind === 'avatar') {
        const p = resolver.getAvatarPos();
        if (p) {
          anchorX = p.x;
          anchorY = p.y - 46;
          b.fallbackX = anchorX;
          b.fallbackY = anchorY;
        }
      } else if (b.anchorKind === 'bonfire') {
        const p = resolver.getBonfirePos();
        if (p) {
          anchorX = p.x;
          anchorY = p.y - 46;
          b.fallbackX = anchorX;
          b.fallbackY = anchorY;
        }
      }

      const t = b.age / b.maxAge;
      const alpha = t < 0.1 ? t / 0.1 : t > 0.84 ? Math.max(0, (1 - t) / 0.16) : 1;
      const rise = t < 0.1 ? (1 - t / 0.1) * 6 : 0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `600 12px 'Segoe UI', 'Microsoft YaHei', sans-serif`;

      const maxLineWidth = 220;
      const lines = this.wrapText(ctx, b.text, maxLineWidth);
      let textW = 0;
      for (const line of lines) {
        textW = Math.max(textW, ctx.measureText(line).width);
      }

      const padX = 11;
      const padY = 7;
      const lineH = 16;
      const boxW = Math.ceil(textW + padX * 2 + 5);
      const boxH = lines.length * lineH + padY * 2;

      const margin = 12;
      let bx = Math.round(anchorX - boxW / 2);
      let by = Math.round(anchorY - boxH - 10 + rise);

      bx = Math.max(margin, Math.min(vp.width - boxW - margin, bx));
      by = Math.max(margin, Math.min(vp.height - boxH - 56, by));

      const isGothic = b.severity === 'gothic';
      const accent =
        b.severity === 'alert'
          ? '#e4566a'
          : isGothic
            ? '#e62952'
            : b.severity === 'warn'
              ? '#7de2fc'
              : b.severity === 'celebrate'
                ? '#f8e081'
                : '#38d9c0';

      const cut = 6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + boxW - cut, by);
      ctx.lineTo(bx + boxW, by + cut);
      ctx.lineTo(bx + boxW, by + boxH);
      ctx.lineTo(bx + cut, by + boxH);
      ctx.lineTo(bx, by + boxH - cut);
      ctx.closePath();

      ctx.fillStyle = isGothic ? 'rgba(24, 12, 28, 0.94)' : 'rgba(18, 21, 27, 0.92)';
      ctx.fill();
      ctx.strokeStyle =
        b.severity === 'alert'
          ? 'rgba(228, 86, 106, 0.85)'
          : isGothic
            ? 'rgba(212, 140, 255, 0.65)'
            : 'rgba(248, 224, 129, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.fillRect(bx, by, 3, boxH - cut);

      if (b.anchorKind !== 'screen') {
        const tailX = Math.max(bx + 12, Math.min(bx + boxW - 12, Math.round(anchorX)));
        ctx.beginPath();
        ctx.moveTo(tailX - 5, by + boxH);
        ctx.lineTo(tailX + 5, by + boxH);
        ctx.lineTo(tailX, by + boxH + 6);
        ctx.closePath();
        ctx.fillStyle = isGothic ? 'rgba(24, 12, 28, 0.94)' : 'rgba(18, 21, 27, 0.92)';
        ctx.fill();
      }

      ctx.fillStyle =
        b.severity === 'alert' ? '#ffd6dc' : isGothic ? '#ffe6f2' : '#f2f5f9';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], bx + padX + 3, by + padY + i * lineH + 1);
      }

      ctx.restore();
    }
  }

  /**
   * Renders iconic full-width translucent Soulsborne banners (`BONFIRE LIT`, `ENEMY FELLED`,
   * `DARK SPIRIT INVADED`, `HONEY LOST`, `SOULS RETRIEVED`, `NG+ ASCENDED`) directly on canvas
   * so they NEVER capture or block mouse clicks!
   */
  private renderSoulsBanners(ctx: CanvasRenderingContext2D, resolver: EntityPosResolver): void {
    if (this.banners.length === 0) return;
    const vp = resolver.getViewport();

    for (const bn of this.banners) {
      const t = bn.age / bn.maxAge;
      const fadeIn = Math.min(1, t / 0.14);
      const fadeOut = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      const alpha = fadeIn * fadeOut;
      if (alpha <= 0.01) continue;

      const palette =
        bn.tone === 'crimson'
          ? { title: '#ff3b57', glow: 'rgba(230, 28, 60, 0.85)', sub: '#ffd6de', rule: 'rgba(255, 70, 96, 0.55)' }
          : bn.tone === 'dark-crimson'
            ? { title: '#d9213c', glow: 'rgba(130, 10, 26, 0.92)', sub: '#f5b8c2', rule: 'rgba(185, 24, 48, 0.55)' }
            : bn.tone === 'emerald'
              ? { title: '#7cf7c8', glow: 'rgba(46, 204, 146, 0.85)', sub: '#e2fff4', rule: 'rgba(124, 247, 200, 0.55)' }
              : bn.tone === 'amber'
                ? { title: '#ffc95c', glow: 'rgba(255, 140, 24, 0.9)', sub: '#fff2cc', rule: 'rgba(255, 196, 82, 0.6)' }
                : { title: '#f2cc6b', glow: 'rgba(230, 166, 36, 0.88)', sub: '#fff4d4', rule: 'rgba(242, 204, 107, 0.58)' };

      const centerY = Math.round(vp.height * 0.26);
      const bandH = 104;
      const topY = centerY - Math.round(bandH / 2);

      ctx.save();
      ctx.globalAlpha = alpha;

      // Full-width dark translucent Souls vignette strip
      const bgGrad = ctx.createLinearGradient(0, topY, 0, topY + bandH);
      bgGrad.addColorStop(0, 'rgba(6, 7, 10, 0)');
      bgGrad.addColorStop(0.22, 'rgba(8, 9, 13, 0.76)');
      bgGrad.addColorStop(0.5, 'rgba(8, 9, 13, 0.86)');
      bgGrad.addColorStop(0.78, 'rgba(8, 9, 13, 0.76)');
      bgGrad.addColorStop(1, 'rgba(6, 7, 10, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, topY, vp.width, bandH);

      // Subtle engraved horizontal hairline rules
      const ruleW = Math.min(vp.width * 0.62, 680);
      const ruleX = Math.round((vp.width - ruleW) / 2);
      const ruleGrad = ctx.createLinearGradient(ruleX, 0, ruleX + ruleW, 0);
      ruleGrad.addColorStop(0, 'rgba(255,255,255,0)');
      ruleGrad.addColorStop(0.2, palette.rule);
      ruleGrad.addColorStop(0.8, palette.rule);
      ruleGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = ruleGrad;
      ctx.fillRect(ruleX, topY + 14, ruleW, 1);
      ctx.fillRect(ruleX, topY + bandH - 15, ruleW, 1);

      // Dramatic uppercase serif title with subtle expansion as it manifests
      const scaleX = 0.96 + 0.08 * Math.min(1, t * 1.15);
      const titleSize = Math.max(24, Math.min(42, Math.round(vp.width * 0.032)));
      ctx.save();
      ctx.translate(Math.round(vp.width / 2), centerY - 9);
      ctx.scale(scaleX, 1);
      ctx.font = `700 ${titleSize}px 'Georgia', 'Times New Roman', 'Microsoft YaHei', serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10, 6, 8, 0.85)';
      ctx.strokeText(bn.title, 0, 0);
      ctx.fillStyle = palette.title;
      ctx.fillText(bn.title, 0, 0);
      ctx.restore();

      // Clean Chinese subtitle beneath
      ctx.font = `600 14px 'Segoe UI', 'Microsoft YaHei', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = palette.sub;
      ctx.fillText(bn.subtitle, Math.round(vp.width / 2), centerY + 22);

      ctx.restore();
    }
  }

  private wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const lines: string[] = [];
    let current = '';
    for (const ch of text) {
      if (ch === '\n') {
        lines.push(current);
        current = '';
        continue;
      }
      const next = current + ch;
      if (ctx.measureText(next).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [''];
  }
}

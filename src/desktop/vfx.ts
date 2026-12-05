/**
 * Canvas VFX System: Pixel-Art Particles, Floating Numbers & Arknights PRTS Speech Bubbles.
 */

import type {
  GameEvent,
  GameSnapshot,
} from '../shared/types';
import type {
  BubbleSeverity,
  FloatingText,
  Particle,
  SpeechBubble,
  WorldPoint,
} from './types';

const MAX_PARTICLES = 240;
const MAX_FLOATING_TEXTS = 36;
const MAX_BUBBLES = 2;

const HEART_MATRIX = [
  [0, 1, 0, 1, 0],
  [1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1],
  [0, 1, 1, 1, 0],
  [0, 0, 1, 0, 0],
];

const DAILY_CHATTER: string[] = [
  '博士，今日桌面花蜜含糖量 100%，建议多喝温水。',
  '嗡嗡——罗德岛后勤部提醒您，记得伸个懒腰！',
  '别只顾着刷源石锭了，也来看看你的小蜜蜂呀~',
  'PRTS 提示：左键轻戳桌面蜜蜂可互动领蜜哦。',
];

const CLASS_CHATTER: Record<string, string[]> = {
  worker: ['勤恳采蜜中——蜂蜜仓库稳步充盈！', '基础工蜂报告：桌面的花朵今天格外香甜！'],
  swift: ['灵巧盟约已就位！周围四格全速冲刺！', '嗡——极速巡航，绝不耽误一滴花蜜！'],
  steadfast: ['坚守蜜蜂护航中，这点风雪奈何不了我！', '重装采蜜完成，满满一罐高糖花蜜！'],
  assist: ['助力花粉已播撒，今天也是丰收的一天！', '馥郁催化启动，周围同伴干劲倍增~'],
  precision: ['精准锁定花蕊——暴击采蜜，零浪费！', '弱点校准完毕，准备零损耗收割！'],
};

const FROZEN_CHATTER: string[] = [
  '警报！再不管的话蜜蜂就要全冻死了！快戳我解冻！',
  '已化作冰块……博士快用鼠标给我搓暖！',
  '好冷啊博士！冰蜂巢快变成冰雕展啦！',
];

const CHILLED_CHATTER: string[] = [
  '博士，冰蜂巢温度骤降，蜜蜂都在抖翅膀了！',
  '阿嚏——谢拉格的寒风钻进蜂箱啦……',
];

export interface EntityPosResolver {
  getBeePos(beeId: string): WorldPoint | null;
  getHivePos(hiveId: string): WorldPoint | null;
  getFlowerPos(flowerId: string): WorldPoint | null;
  getAirdropPos(): WorldPoint | null;
  getViewport(): { width: number; height: number };
  onBeeBounce?(beeId: string): void;
  onBeeHitShake?(beeId: string): void;
  onBeeEvolve?(beeId: string): void;
  onHivePat?(hiveId: string): void;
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
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private bubbles: SpeechBubble[] = [];

  private nextBubbleId = 1;
  private lastHarvestPopupByHive = new Map<string, number>();
  private lastBubbleByEntity = new Map<string, number>();
  private lastFrostAlertBubbleAt = 0;
  private ambientChatterCooldown = 14; // first charming bubble after ~14s

  public reset(): void {
    this.particles = [];
    this.floatingTexts = [];
    this.bubbles = [];
    this.lastHarvestPopupByHive.clear();
    this.lastBubbleByEntity.clear();
  }

  public spawnParticle(p: Omit<Particle, 'age'>): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push({ ...p, age: 0 });
  }

  public spawnFloatingText(ft: Omit<FloatingText, 'age'>): void {
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      // Keep crit/important texts by dropping oldest non-crit if possible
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
    anchorKind: 'bee' | 'hive' | 'screen';
    anchorId?: string;
    fallbackX: number;
    fallbackY: number;
    duration?: number;
    force?: boolean;
  }): void {
    const clean = opts.text.trim();
    if (!clean) return;

    const now = performance.now();
    const key = opts.anchorId ? `${opts.anchorKind}:${opts.anchorId}` : 'screen';

    if (!opts.force) {
      const prevAt = this.lastBubbleByEntity.get(key) ?? 0;
      if (now - prevAt < 3500) return;
    }

    // Replace existing bubble on the same entity to avoid stacking
    const existingIdx = this.bubbles.findIndex(
      (b) => b.anchorKind === opts.anchorKind && b.anchorId === opts.anchorId,
    );
    if (existingIdx >= 0) {
      this.bubbles.splice(existingIdx, 1);
    }

    while (this.bubbles.length >= MAX_BUBBLES) {
      // Preserve alert bubbles over routine info bubbles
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
  // Engine Event Handling
  // =========================================================================

  public handleGameEvents(
    events: GameEvent[],
    snapshot: GameSnapshot,
    resolver: EntityPosResolver,
  ): void {
    const now = performance.now();
    const { showSpeechBubbles, showFrostAlerts } = snapshot.settings;
    const viewport = resolver.getViewport();
    const deployedCount = snapshot.bees.filter((b) => b.hiveId !== null).length;

    for (const ev of events) {
      switch (ev.type) {
        case 'HARVEST': {
          const hivePos = resolver.getHivePos(ev.hiveId) ?? resolver.getBeePos(ev.beeId);
          if (!hivePos) break;

          // Throttle routine non-crit non-ice harvest text when swarm is huge
          const throttleMs = deployedCount > 24 ? 520 : deployedCount > 10 ? 240 : 0;
          const lastAt = this.lastHarvestPopupByHive.get(ev.hiveId) ?? 0;
          const mustShow = ev.isCrit || ev.iceHoney >= 0.5 || now - lastAt >= throttleMs;

          if (ev.isCrit) {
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
            const mainText = ev.isCrit
              ? `CRIT! +${formatAmount(ev.honey)} 蜂蜜`
              : `+${formatAmount(ev.honey)} 蜂蜜`;

            this.spawnFloatingText({
              x: hivePos.x + jitterX,
              y: hivePos.y - 28,
              vy: ev.isCrit ? -44 : -32,
              text: mainText,
              color: ev.isCrit ? '#fff29c' : '#f8e081',
              strokeColor: ev.isCrit ? '#9e1933' : '#2a1610',
              scale: ev.isCrit ? 1.18 : 0.96,
              maxAge: ev.isCrit ? 1.55 : 1.15,
              isCrit: ev.isCrit,
            });

            if (ev.iceHoney >= 0.1) {
              this.spawnFloatingText({
                x: hivePos.x + jitterX + randomRange(-10, 14),
                y: hivePos.y - 44,
                vy: -36,
                text: `+${formatAmount(ev.iceHoney)} 冰蜂蜜`,
                color: '#8be8ff',
                strokeColor: '#133252',
                scale: ev.isCrit ? 1.05 : 0.92,
                maxAge: 1.3,
                isCrit: false,
              });
            }
          }
          break;
        }

        case 'BEE_PETTED': {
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
            this.spawnBubble({
              text: ev.line,
              severity: 'celebrate',
              anchorKind: 'bee',
              anchorId: ev.beeId,
              fallbackX: pos.x,
              fallbackY: pos.y,
              duration: 3.6,
              force: true,
            });
          }
          break;
        }

        case 'BEE_WARMED': {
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
      }
    }
  }

  // =========================================================================
  // Update & Ambient PRTS Chatter
  // =========================================================================

  public update(dt: number, snapshot: GameSnapshot | null, resolver: EntityPosResolver): void {
    // Update particles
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

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dt;
      if (ft.age >= ft.maxAge) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.28, dt); // gentle upward deceleration
    }

    // Update speech bubbles
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.bubbles.splice(i, 1);
      }
    }

    // Periodic ambient PRTS / bee chatter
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
    if (deployed.length === 0) return;

    // 1. Prioritize urgent frozen bee reminder!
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
    if (chilledBees.length > 0 && snapshot.settings.showFrostAlerts && Math.random() < 0.65) {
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

    // 3. Swift Tier-3 Resonance brag
    const tier3Hive = snapshot.hives.find((h) => snapshot.computedHives[h.id]?.swiftTier3Active);
    if (tier3Hive && Math.random() < 0.28) {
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

    // 4. Random bee operator line or caring Doctor reminder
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
          // 4 tactical ticks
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
      }

      const t = b.age / b.maxAge;
      const alpha = t < 0.1 ? t / 0.1 : t > 0.84 ? Math.max(0, (1 - t) / 0.16) : 1;
      const rise = t < 0.1 ? (1 - t / 0.1) * 6 : 0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `600 12px 'Segoe UI', 'Microsoft YaHei', sans-serif`;

      const maxLineWidth = 216;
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
      by = Math.max(margin, Math.min(vp.height - boxH - 54, by));

      const accent =
        b.severity === 'alert'
          ? '#e4566a'
          : b.severity === 'warn'
            ? '#7de2fc'
            : b.severity === 'celebrate'
              ? '#f8e081'
              : '#38d9c0';

      // Chamfered Arknights tactical bubble box
      const cut = 6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + boxW - cut, by);
      ctx.lineTo(bx + boxW, by + cut);
      ctx.lineTo(bx + boxW, by + boxH);
      ctx.lineTo(bx + cut, by + boxH);
      ctx.lineTo(bx, by + boxH - cut);
      ctx.closePath();

      ctx.fillStyle = 'rgba(18, 21, 27, 0.92)';
      ctx.fill();
      ctx.strokeStyle = b.severity === 'alert' ? 'rgba(228, 86, 106, 0.85)' : 'rgba(248, 224, 129, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Left tactical accent bar
      ctx.fillStyle = accent;
      ctx.fillRect(bx, by, 3, boxH - cut);

      // Pointer triangle toward anchor (if anchored to bee/hive)
      if (b.anchorKind !== 'screen') {
        const tailX = Math.max(bx + 12, Math.min(bx + boxW - 12, Math.round(anchorX)));
        ctx.beginPath();
        ctx.moveTo(tailX - 5, by + boxH);
        ctx.lineTo(tailX + 5, by + boxH);
        ctx.lineTo(tailX, by + boxH + 6);
        ctx.closePath();
        ctx.fillStyle = 'rgba(18, 21, 27, 0.92)';
        ctx.fill();
      }

      // Text lines
      ctx.fillStyle = b.severity === 'alert' ? '#ffd6dc' : '#f2f5f9';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], bx + padX + 3, by + padY + i * lineH + 1);
      }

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

/**
 * Formatting, pricing, tech prerequisite, and Arknights flavor utilities for PRTS UI.
 */

import { getSpriteUrl } from '../../shared/assets';
import type {
  BeeType,
  Currencies,
  FlowerType,
  GameSnapshot,
  HiveType,
  ResourceCost,
  SynergyKind,
  TechBranch,
  TechNodeDefinition,
  TechNodeId,
} from '../../shared/types';

export function spriteSrc(spriteId: string): string {
  const clean = spriteId.replace(/^sprites\//, '').replace(/\.svg$/, '');
  if (typeof window !== 'undefined' && window.arkBee?.assetUrl) {
    return window.arkBee.assetUrl(`sprites/${clean}.svg`);
  }
  return getSpriteUrl(clean);
}

export function formatNum(val: number): string {
  if (!Number.isFinite(val)) return '∞';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  return Math.floor(val).toLocaleString('en-US');
}

export function formatExactCost(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (val >= 100_000) return formatNum(val);
  return Math.ceil(val).toLocaleString('en-US');
}

export function formatRate(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0.0/s';
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K/s`;
  if (val >= 100) return `${val.toFixed(0)}/s`;
  if (val >= 10) return `${val.toFixed(1)}/s`;
  return `${val.toFixed(2)}/s`;
}

export function formatCompactRate(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0/s';
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K/s`;
  if (val >= 100) return `${Math.round(val)}/s`;
  if (val >= 10) return `${val.toFixed(1)}/s`;
  return `${val.toFixed(1)}/s`;
}

export function formatPercent(ratio: number, withSign = false): string {
  const pct = Math.round(ratio * 100);
  if (withSign && pct > 0) return `+${pct}%`;
  return `${pct}%`;
}

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}小时 ${m}分 ${s}秒`;
  if (m > 0) return `${m}分 ${s}秒`;
  return `${s}秒`;
}

export function canAfford(currencies: Currencies, cost: ResourceCost): boolean {
  if ((cost.honey ?? 0) > currencies.honey) return false;
  if ((cost.pollen ?? 0) > currencies.pollen) return false;
  if ((cost.iceHoney ?? 0) > currencies.iceHoney) return false;
  if ((cost.skillPoints ?? 0) > currencies.skillPoints) return false;
  return true;
}

export function hasTech(snapshot: GameSnapshot, techId: TechNodeId | null): boolean {
  if (!techId) return true;
  return snapshot.unlockedTech.includes(techId);
}

export type TechUnlockState = 'unlocked' | 'available' | 'insufficient_points' | 'locked';

export function getTechState(
  snapshot: GameSnapshot,
  node: TechNodeDefinition,
): {
  state: TechUnlockState;
  prereqsMet: boolean;
  missingAll: TechNodeId[];
  anyMet: boolean;
} {
  const unlocked = new Set(snapshot.unlockedTech);
  if (unlocked.has(node.id)) {
    return { state: 'unlocked', prereqsMet: true, missingAll: [], anyMet: true };
  }
  const missingAll = node.requiresAll.filter((id) => !unlocked.has(id));
  const anyMet =
    node.requiresAny.length === 0 || node.requiresAny.some((id) => unlocked.has(id));
  const prereqsMet = missingAll.length === 0 && anyMet;

  if (!prereqsMet) {
    return { state: 'locked', prereqsMet: false, missingAll, anyMet };
  }
  if (snapshot.currencies.skillPoints >= node.costPoints) {
    return { state: 'available', prereqsMet: true, missingAll: [], anyMet: true };
  }
  return { state: 'insufficient_points', prereqsMet: true, missingAll: [], anyMet: true };
}

export function countAvailableTechs(snapshot: GameSnapshot): number {
  let count = 0;
  for (const node of snapshot.catalog.techNodes) {
    if (getTechState(snapshot, node).state === 'available') count += 1;
  }
  return count;
}

export const BEE_ORDER: BeeType[] = ['worker', 'swift', 'steadfast', 'assist', 'precision'];
export const HIVE_ORDER: HiveType[] = ['standard', 'farsight', 'ice'];
export const FLOWER_ORDER: FlowerType[] = ['gold', 'sun', 'clover', 'frost', 'osmanthus'];

export const HIVE_SHORT_TAG: Record<HiveType, string> = {
  standard: '标准',
  farsight: '远见',
  ice: '冰蜂巢',
};

export const SYNERGY_META: Record<
  SynergyKind,
  { label: string; color: string; glow: string; shortDesc: string }
> = {
  swift: {
    label: '灵巧加速',
    color: '#38d9c0',
    glow: 'rgba(56, 217, 192, 0.65)',
    shortDesc: '提升邻格采集与飞行速度',
  },
  assist: {
    label: '助力增产',
    color: '#c678ff',
    glow: 'rgba(198, 120, 255, 0.65)',
    shortDesc: '大幅提升邻格蜂蜜与花粉产量',
  },
  steadfast: {
    label: '坚守暖盾',
    color: '#ff9d3b',
    glow: 'rgba(255, 157, 59, 0.65)',
    shortDesc: '提供热源护盾降低邻格寒冷速率',
  },
  precision: {
    label: '精准鹰眼',
    color: '#e4566a',
    glow: 'rgba(228, 86, 106, 0.65)',
    shortDesc: '共享暴击率与暴击倍率（E2）',
  },
};

export const TECH_BRANCH_META: Record<
  TechBranch,
  { title: string; subtitle: string; code: string; accent: string }
> = {
  bees: {
    title: '卫戍蜂群编制',
    subtitle: '解锁 4 大卫戍协议特色蜜蜂',
    code: 'BRANCH-A // ROSTER',
    accent: '#38d9c0',
  },
  elite: {
    title: '干员精英化协议',
    subtitle: '解锁 E1 / E2 晋升与棋盘增幅',
    code: 'BRANCH-B // PROMOTE',
    accent: '#f8e081',
  },
  hives: {
    title: '基建与谢拉格温控',
    subtitle: '远见/冰蜂巢蓝图与全套防冻协议',
    code: 'BRANCH-C // THERMAL',
    accent: '#7de2fc',
  },
  logistics: {
    title: '蜂箱编制扩充',
    subtitle: '将蜂箱容量上限从 2 扩充至 9',
    code: 'BRANCH-D // LOGISTICS',
    accent: '#e99d49',
  },
};

export const BEE_LORE_QUOTES: Record<BeeType, string> = {
  worker:
    '「罗德岛生态部门最早编入的标准像素工蜂。头戴经典三尖小金冠，性格温顺，吃苦耐劳，是博士最初的得力帮手。」',
  swift:
    '「装备青翠疾风护目镜与流线翼梢的速攻型蜜蜂。只要有三只同框共振，整个蜂箱都会掀起高能气流！」',
  steadfast:
    '「身披暖琥珀重装护甲与盾形徽章的重装采蜜蜂。单次携蜜量冠绝全巢，自带恒温胸甲，是谢拉格冰蜂巢最可靠的防冻核心。」',
  assist:
    '「环绕着紫金源石花粉光环的辅助干员蜂。它洒下的催化粉尘能让周围同伴同时多采蜂蜜与花粉，是精一/精二材料爆发的关键引擎。」',
  precision:
    '「佩戴猩红光学瞄准镜的战术狙击蜂。对每朵花的花蕊进行毫秒级弱点锁定，实现零损耗暴击采蜜与稀有冰蜜爆率。」',
};

export const FLOWER_AFFINITY_HINT: Record<FlowerType, string> = {
  gold: '全职业均衡适配',
  sun: '坚守蜜蜂偏好（2.0×权重，额外 +20% 花蜜）',
  clover: '精准蜜蜂偏好（2.2×权重，暴击率 +12%）',
  frost: '冰蜂巢蜜蜂偏好（2.5×权重，冰蜂蜜 +35%）',
  osmanthus: '助力蜜蜂偏好（2.2×权重，助力触发全箱 +10%）',
};

export const ELITE_MULT_INFO = {
  0: { label: 'E0 初始', yieldMult: '1.00×', speedMult: '1.00×' },
  1: { label: 'E1 精一', yieldMult: '1.65×', speedMult: '1.15×' },
  2: { label: 'E2 精二', yieldMult: '2.60×', speedMult: '1.35×' },
} as const;

/**
 * Formatting, pricing, tech prerequisite, equipment merge, avatar,
 * and Arknights/Stronghold Protocol flavor utilities for PRTS UI (v2.0).
 */

import {
  getAvatarSpriteUrl,
  getBeeEntitySpriteId,
  getEquipSpriteId,
  getFactionSpriteId,
  getSpriteUrl,
} from '../../shared/assets';
import type {
  AvatarId,
  BeeEntity,
  BeeType,
  CoreCovenantId,
  Currencies,
  DesktopSettings,
  DifficultyMode,
  EquipInstance,
  EquipItemId,
  EquipTier,
  FlowerType,
  GameCatalog,
  GameSnapshot,
  HiveType,
  ResourceCost,
  SubCovenantId,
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

export function avatarSrc(
  avatarId: AvatarId,
  customDataUrl?: string | null,
): string | null {
  if (avatarId === 'custom') {
    return customDataUrl ?? null;
  }
  const url = getAvatarSpriteUrl(avatarId, customDataUrl);
  if (!url) return null;
  if (typeof window !== 'undefined' && window.arkBee?.assetUrl && url.startsWith('ark-asset://local/')) {
    return window.arkBee.assetUrl(url.replace('ark-asset://local/', ''));
  }
  return url;
}

export function getActiveAvatarName(snapshot: GameSnapshot): string {
  const { avatarId, customAvatarName } = snapshot.settings;
  if (avatarId === 'custom') {
    return customAvatarName?.trim() || '自定义博士';
  }
  return snapshot.catalog.avatars?.[avatarId]?.name ?? '博士';
}

export function beeSpriteId(
  bee: Pick<BeeEntity, 'type' | 'faction' | 'aveMujicaMember'>,
  flap = false,
): string {
  return getBeeEntitySpriteId(bee, flap);
}

export function factionSpriteSrc(faction: CoreCovenantId): string {
  return spriteSrc(getFactionSpriteId(faction));
}

export function equipSpriteSrc(itemId: EquipItemId): string {
  return spriteSrc(getEquipSpriteId(itemId));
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

// ============================================================
// v2.0 Equipment Warehouse & Synthesis Helpers
// ============================================================

export interface MergePreview {
  resultItemId: EquipItemId;
  resultTier: 'advanced' | 'combo';
  resultName: string;
}

/** Build a lookup map of equipInstanceId -> owning BeeEntity. */
export function buildEquipOwnerMap(bees: BeeEntity[]): Map<string, BeeEntity> {
  const map = new Map<string, BeeEntity>();
  for (const bee of bees) {
    for (const eqId of bee.equipIds ?? []) {
      map.set(eqId, bee);
    }
  }
  return map;
}

/** Determine whether two unequipped EquipInstances can merge (2x Base->Advanced or Combo Mythic). */
export function getMergePreview(
  a: EquipInstance,
  b: EquipInstance,
  catalog: GameCatalog,
): MergePreview | null {
  if (a.id === b.id) return null;

  // 1. Check Combo Mythic Recipes (base + base, order-independent)
  if (a.tier === 'base' && b.tier === 'base') {
    for (const recipe of catalog.equipRecipes ?? []) {
      if (recipe.resultTier !== 'combo') continue;
      const match =
        (a.itemId === recipe.inputA && b.itemId === recipe.inputB) ||
        (a.itemId === recipe.inputB && b.itemId === recipe.inputA);
      if (match) {
        const resMeta = catalog.equips?.[recipe.resultItemId];
        return {
          resultItemId: recipe.resultItemId,
          resultTier: 'combo',
          resultName: resMeta?.name ?? recipe.resultItemId,
        };
      }
    }
  }

  // 2. Check 2x Same Base (or mergeable consumable like dog_tag) -> Advanced
  const metaA = catalog.equips?.[a.itemId];
  if (
    metaA &&
    metaA.mergeableToAdvanced &&
    a.itemId === b.itemId &&
    a.tier === b.tier &&
    (a.tier === 'base' || a.tier === 'consumable')
  ) {
    if (a.itemId === 'emblem_faction' && a.targetFaction !== b.targetFaction) {
      return null;
    }
    return {
      resultItemId: a.itemId,
      resultTier: 'advanced',
      resultName: `进阶 · ${metaA.name}`,
    };
  }

  return null;
}

/** Count how many valid merge pairs exist among unequipped warehouse items. */
export function countMergeablePairs(snapshot: GameSnapshot): number {
  const owners = buildEquipOwnerMap(snapshot.bees);
  const free = (snapshot.equipInventory ?? []).filter((inst) => !owners.has(inst.id));
  const used = new Set<string>();
  let pairs = 0;

  for (let i = 0; i < free.length; i++) {
    if (used.has(free[i].id)) continue;
    for (let j = i + 1; j < free.length; j++) {
      if (used.has(free[j].id)) continue;
      if (getMergePreview(free[i], free[j], snapshot.catalog)) {
        used.add(free[i].id);
        used.add(free[j].id);
        pairs += 1;
        break;
      }
    }
  }
  return pairs;
}

export function getEquipDisplayName(inst: EquipInstance, catalog: GameCatalog): string {
  const meta = catalog.equips?.[inst.itemId];
  const baseName = meta?.name ?? inst.itemId;
  const factionSuffix =
    inst.itemId === 'emblem_faction' && inst.targetFaction
      ? `（${catalog.factions?.[inst.targetFaction]?.name ?? inst.targetFaction}）`
      : '';
  if (inst.tier === 'advanced') {
    return `进阶 · ${baseName}${factionSuffix}`;
  }
  return `${baseName}${factionSuffix}`;
}

export function getEquipEffectText(inst: EquipInstance, catalog: GameCatalog): string {
  const meta = catalog.equips?.[inst.itemId];
  if (!meta) return '';
  if (inst.tier === 'advanced' && meta.advancedDescription) {
    return meta.advancedDescription;
  }
  return meta.description;
}

export const EQUIP_TIER_LABEL: Record<EquipTier, string> = {
  base: '基础',
  advanced: '进阶',
  combo: '神话组合',
  consumable: '消耗道具',
};

export const BEE_ORDER: BeeType[] = ['worker', 'swift', 'steadfast', 'assist', 'precision'];
export const HIVE_ORDER: HiveType[] = ['standard', 'farsight', 'ice'];
export const FLOWER_ORDER: FlowerType[] = ['gold', 'sun', 'clover', 'frost', 'osmanthus'];

export const CORE_COVENANT_ORDER: CoreCovenantId[] = [
  'avemujica',
  'kjerag',
  'victoria',
  'kazimierz',
  'yan',
  'aegir',
  'laterano',
  'rhodes',
];

export const SUB_COVENANT_ORDER: SubCovenantId[] = [
  'swift',
  'steadfast',
  'assist',
  'precision',
  'farsight',
  'investor',
  'assault',
  'miracle',
  'solitary',
  'mastery',
  'arcane',
  'haste',
  'indomitable',
];

export const AVATAR_ORDER: AvatarId[] = [
  'doctor',
  'shu',
  'morpheus',
  'sakiko',
  'amiya',
  'custom',
];

export const DIFFICULTY_ORDER: DifficultyMode[] = ['casual', 'standard', 'souls'];

export const DIFFICULTY_SHORT_LABEL: Record<DifficultyMode, string> = {
  casual: '摸鱼',
  standard: '标准',
  souls: '🔥传火',
};

export const V2_TECH_IDS: ReadonlySet<TechNodeId> = new Set<TechNodeId>([
  'draft_expansion',
  'avemujica_protocol',
  'equip_workshop',
]);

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
    shortDesc: '提升邻格速度并每3趟为邻友阵营+1叠层',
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
    subtitle: '解锁 4 大卫戍蜜蜂与刷牌扩编',
    code: 'BRANCH-A // ROSTER',
    accent: '#38d9c0',
  },
  elite: {
    title: '精英化与联动协议',
    subtitle: 'E1 / E2 晋升、棋盘增幅与 Ave Mujica',
    code: 'BRANCH-B // PROMOTE',
    accent: '#f8e081',
  },
  hives: {
    title: '基建、锻造与温控',
    subtitle: '远见/冰蜂巢、锻造工坊与防冻协议',
    code: 'BRANCH-C // FORGE',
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
  osmanthus: '助力蜜蜂与炎阵营偏好（2.2×权重，触发金桂共鸣）',
};

export const ELITE_MULT_INFO = {
  0: { label: 'E0 初始', yieldMult: '1.00×', speedMult: '1.00×', equipSlots: 1 },
  1: { label: 'E1 精一', yieldMult: '1.65×', speedMult: '1.15×', equipSlots: 2 },
  2: { label: 'E2 精二', yieldMult: '2.60×', speedMult: '1.35×', equipSlots: 3 },
} as const;

/** Resize an uploaded local image File to a square <=128x128 PNG/WebP data URL for safe save storage. */
export function resizeImageFileToDataUrl(file: File, maxSize = 128): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('不支持的图片格式'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 初始化失败'));
          return;
        }
        // Center-crop square cover
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.clearRect(0, 0, maxSize, maxSize);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 65_000) {
          dataUrl = canvas.toDataURL('image/webp', 0.86);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function isCustomAvatarReady(settings: DesktopSettings): boolean {
  return settings.avatarId === 'custom' && Boolean(settings.customAvatarDataUrl);
}

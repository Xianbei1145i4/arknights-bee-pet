/**
 * Static Game Catalog & Balance Constants for 罗德岛蜂群协议 (Arknights Bee Pet)
 * Owned by `engine`. Single source of truth for all numbers from `docs/GAME_DESIGN.md`.
 */

import type {
  BeeType,
  EliteTier,
  FlowerType,
  GameCatalog,
  HiveType,
  NormalizedPos,
  ResourceCost,
  TechNodeDefinition,
  TechNodeId,
} from '../shared/types';

export const SAVE_VERSION = 1;

export const BASE_HIVE_CAP = 2;
export const BASE_ICE_FROST_PER_SEC = 6.0;
export const NON_ICE_THAW_PER_SEC = 12.0;
export const CHILL_THRESHOLD = 50;
export const FREEZE_THRESHOLD = 100;
export const CHILLED_SPEED_FACTOR = 0.7;

export const MANUAL_THAW_BASE = 40;
export const MANUAL_THAW_COATING = 60;
export const MANUAL_THAW_IMMUNITY_SEC = 10;

export const PAT_HIVE_FROST_REDUCTION = 15;
export const PAT_HIVE_COOLDOWN_SEC = 5;

export const WARMER_FROST_MULT = 0.35; // -65% frost buildup
export const HEAT_PULSE_FROST_REDUCTION = 60;
export const HEAT_PULSE_COOLDOWN_SEC = 30;
export const WARMER_COST: ResourceCost = { honey: 350, iceHoney: 40 };

export const FROST_COATING_MULT = 0.65; // -35% frost buildup
export const KJERAG_THERMOSTAT_MULT = 0.5; // -50% frost buildup
export const THERMOSTAT_FREEZE_SEC = 20;
export const THERMOSTAT_RESET_FROST = 40;

export const FARSIGHT_AURA_MULT = 1.15;
export const SYNERGY_BOOST_AURA_MULT = 1.15;

export const SWIFT_AURA_CAP = 2.2;
export const SWIFT_E2_GLOBAL_SPEED = 0.08;

export const ASSIST_HONEY_CAP = 2.5;
export const ASSIST_POLLEN_CAP = 4.0;
export const ASSIST_E2_GLOBAL_HONEY = 0.15;
export const ASSIST_E2_GLOBAL_POLLEN = 0.25;
export const ASSIST_ICE_HONEY_WEIGHT = 0.5;

export const STEADFAST_SHIELD_CAP = 0.85;
export const STEADFAST_E1_NECTAR_BONUS = 1.15;
export const STEADFAST_SUN_NECTAR_BONUS = 1.2;
export const STEADFAST_E2_THAW_PER_SEC = 1.5;

export const WORKER_E1_PER_ALLY_BONUS = 0.03;
export const WORKER_E2_NECTAR_BONUS = 1.2;
export const WORKER_E2_HARVEST_INTERVAL = 5;
export const WORKER_E2_THAW_AMOUNT = 15;

export const PRECISION_CRIT_CHANCE_CAP = 0.95;
export const PRECISION_E1_CRIT_BONUS_POLLEN = 3;
export const PRECISION_E2_SHARE_CRIT_CHANCE = 0.15;
export const PRECISION_E2_SHARE_CRIT_MULT = 0.4;

export const OSMANTHUS_ASSIST_BLOOM_SEC = 6.0;
export const OSMANTHUS_ASSIST_BLOOM_MULT = 1.1;

export const FLORAL_ABUNDANCE_PER_EXTRA_FLOWER = 0.05;

export const OFFLINE_MIN_SEC = 60;
export const OFFLINE_MAX_SEC = 28_800; // 8 hours
export const OFFLINE_EFFICIENCY = 0.75;
export const OFFLINE_FROST_CAP = 70;

export const AIRDROP_MIN_INTERVAL_SEC = 120;
export const AIRDROP_MAX_INTERVAL_SEC = 180;
export const AIRDROP_LIFETIME_SEC = 45;

export const MAX_RECENT_LOGS = 30;

export const ELITE_YIELD_MULT: Record<EliteTier, number> = {
  0: 1.0,
  1: 1.65,
  2: 2.6,
};

export const ELITE_SPEED_MULT: Record<EliteTier, number> = {
  0: 1.0,
  1: 1.15,
  2: 1.35,
};

export const SWIFT_SPEED_AURA: Record<EliteTier, number> = {
  0: 0.25,
  1: 0.4,
  2: 0.6,
};

export const STEADFAST_SELF_RESIST: Record<EliteTier, number> = {
  0: 0.6,
  1: 0.75,
  2: 0.9,
};

export const STEADFAST_NEIGHBOR_SHIELD: Record<EliteTier, number> = {
  0: 0.35,
  1: 0.5,
  2: 0.65,
};

export const ASSIST_HONEY_AURA: Record<EliteTier, number> = {
  0: 0.3,
  1: 0.45,
  2: 0.65,
};

export const ASSIST_POLLEN_AURA: Record<EliteTier, number> = {
  0: 0.45,
  1: 0.7,
  2: 1.0,
};

export const PRECISION_CRIT_CHANCE: Record<EliteTier, number> = {
  0: 0.3,
  1: 0.45,
  2: 0.65,
};

export const PRECISION_CRIT_MULT: Record<EliteTier, number> = {
  0: 2.2,
  1: 2.6,
  2: 3.2,
};

/** Default non-overlapping desktop positions for hives 1..9 (normalized [0,1] workArea). */
export const DEFAULT_HIVE_POSITIONS: NormalizedPos[] = [
  { x: 0.84, y: 0.82 },
  { x: 0.91, y: 0.74 },
  { x: 0.84, y: 0.64 },
  { x: 0.91, y: 0.54 },
  { x: 0.76, y: 0.72 },
  { x: 0.14, y: 0.82 },
  { x: 0.08, y: 0.72 },
  { x: 0.14, y: 0.62 },
  { x: 0.22, y: 0.82 },
];

/** Default non-overlapping desktop positions for flowers 1..12 (normalized [0,1] workArea). */
export const DEFAULT_FLOWER_POSITIONS: NormalizedPos[] = [
  { x: 0.68, y: 0.86 },
  { x: 0.76, y: 0.88 },
  { x: 0.6, y: 0.88 },
  { x: 0.52, y: 0.87 },
  { x: 0.44, y: 0.88 },
  { x: 0.36, y: 0.87 },
  { x: 0.28, y: 0.88 },
  { x: 0.64, y: 0.79 },
  { x: 0.56, y: 0.79 },
  { x: 0.48, y: 0.79 },
  { x: 0.4, y: 0.79 },
  { x: 0.32, y: 0.79 },
];

export const BEE_TYPES: BeeType[] = ['worker', 'swift', 'steadfast', 'assist', 'precision'];
export const HIVE_TYPES: HiveType[] = ['standard', 'farsight', 'ice'];
export const FLOWER_TYPES: FlowerType[] = ['gold', 'sun', 'clover', 'frost', 'osmanthus'];

export const GAME_CATALOG: GameCatalog = {
  bees: {
    worker: {
      type: 'worker',
      name: '基础工蜂',
      codename: '源石工蜂',
      pact: '罗德岛后勤',
      description: '罗德岛生态部门最早编入的标准像素工蜂。头戴经典三尖小金冠，性格温顺，吃苦耐劳，是博士最初的得力帮手。',
      unlockTech: null,
      baseCostHoney: 25,
      baseCycleSec: 4.0,
      baseNectar: 6.0,
      basePollen: 2.0,
      baseCritChance: 0.05,
      baseCritMult: 1.5,
      e1Cost: { honey: 120, pollen: 35 },
      e2Cost: { honey: 650, pollen: 200, iceHoney: 45 },
      traitSummary: [
        '稳定采蜜与酿蜜，招募成本低廉，适合前期铺满蜂箱',
        '同箱每有 1 只其他任意蜜蜂，自身蜂蜜与花粉产量 +3%（最高 +33%）',
        '自身采蜜量额外 +20%，每完成 5 次采集为同箱受寒队友驱散 -15 寒冷',
      ],
      spriteId: 'bee-worker',
      flapSpriteId: 'bee-worker-flap',
      accentColor: '#f8e081',
    },
    swift: {
      type: 'swift',
      name: '灵巧蜜蜂',
      codename: '疾风信使',
      pact: '灵巧盟约',
      description: '装备青翠疾风护目镜与流线翼梢的速攻型蜜蜂。只要有三只同框共振，整个蜂箱都会掀起高能气流！',
      unlockTech: 'unlock_swift',
      baseCostHoney: 65,
      baseCycleSec: 3.0,
      baseNectar: 5.0,
      basePollen: 2.2,
      baseCritChance: 0.1,
      baseCritMult: 1.5,
      e1Cost: { honey: 200, pollen: 60 },
      e2Cost: { honey: 1000, pollen: 320, iceHoney: 75 },
      traitSummary: [
        '邻格速度 +25%（同箱 <3 只为 4 向，≥3 只升格全向 8 格）',
        '邻格速度 +40%（同箱 ≥3 只激活灵巧盟约·三阶 8 向共振）',
        '邻格速度 +60%，且额外赋予全蜂箱 +8% 飞行与采集速度',
      ],
      spriteId: 'bee-swift',
      flapSpriteId: 'bee-swift-flap',
      accentColor: '#38d9c0',
    },
    steadfast: {
      type: 'steadfast',
      name: '坚守蜜蜂',
      codename: '壁垒重蜂',
      pact: '坚守盟约',
      description: '身披暖琥珀重装护甲与盾形徽章的重装采蜜蜂。单次携蜜量冠绝全巢，自带恒温胸甲，是谢拉格冰蜂巢最可靠的防冻核心。',
      unlockTech: 'unlock_steadfast',
      baseCostHoney: 80,
      baseCycleSec: 4.8,
      baseNectar: 14.0,
      basePollen: 2.5,
      baseCritChance: 0.05,
      baseCritMult: 1.5,
      e1Cost: { honey: 240, pollen: 70 },
      e2Cost: { honey: 1200, pollen: 360, iceHoney: 90 },
      traitSummary: [
        '高额采蜜，自身抗寒 60%，为上下左右 4 格提供 -35% 减寒护盾',
        '自身抗寒 75%，4 格减寒 50%，自身采集花蜜量额外 +15%',
        '自身抗寒 90%，热源护盾扩至 8 格减寒 65% 并每秒解冻 -1.5',
      ],
      spriteId: 'bee-steadfast',
      flapSpriteId: 'bee-steadfast-flap',
      accentColor: '#e99d49',
    },
    assist: {
      type: 'assist',
      name: '助力蜜蜂',
      codename: '馥郁辅助蜂',
      pact: '助力盟约',
      description: '环绕着紫金源石花粉光环的辅助干员蜂。它洒下的催化粉尘能让周围同伴同时多采蜂蜜与花粉，是精一/精二材料爆发的关键引擎。',
      unlockTech: 'unlock_assist',
      baseCostHoney: 95,
      baseCycleSec: 4.2,
      baseNectar: 5.5,
      basePollen: 5.5,
      baseCritChance: 0.05,
      baseCritMult: 1.5,
      e1Cost: { honey: 280, pollen: 85 },
      e2Cost: { honey: 1400, pollen: 420, iceHoney: 105 },
      traitSummary: [
        '上下左右 4 格邻居蜂蜜 +30%、花粉 +45%（冰蜂蜜享 50% 权重）',
        '催化范围扩至周围 8 格，邻居蜂蜜 +45%、花粉 +70%',
        '8 格邻居蜂蜜 +65%、花粉 +100%，全箱蜂蜜 +15%、花粉 +25%',
      ],
      spriteId: 'bee-assist',
      flapSpriteId: 'bee-assist-flap',
      accentColor: '#b784f7',
    },
    precision: {
      type: 'precision',
      name: '精准蜜蜂',
      codename: '锐眼狙蜂',
      pact: '精准盟约',
      description: '佩戴猩红光学瞄准镜的战术狙击蜂。对每朵花的花蕊进行毫秒级弱点锁定，实现零损耗暴击采蜜与稀有冰蜜爆率。',
      unlockTech: 'unlock_precision',
      baseCostHoney: 120,
      baseCycleSec: 3.8,
      baseNectar: 9.0,
      basePollen: 3.5,
      baseCritChance: 0.3,
      baseCritMult: 2.2,
      e1Cost: { honey: 340, pollen: 100 },
      e2Cost: { honey: 1750, pollen: 520, iceHoney: 130 },
      traitSummary: [
        '30% 暴击率，暴击时蜂蜜/花粉/冰蜂蜜全部 ×2.2',
        '45% 暴击率，2.6× 暴击倍率，每次暴击额外附赠 +3 纯净花粉',
        '65% 暴击率，3.2× 暴击，4 格邻居共享 +15% 暴击率与 +0.4× 倍率',
      ],
      spriteId: 'bee-precision',
      flapSpriteId: 'bee-precision-flap',
      accentColor: '#e4566a',
    },
  },
  hives: {
    standard: {
      type: 'standard',
      name: '标准生态蜂箱',
      description: '恒温安全、零寒冷风险的基础罗德岛蜂箱，可靠全能。',
      unlockTech: null,
      baseCost: { honey: 180 },
      honeyMult: 1.0,
      pollenMult: 1.0,
      iceHoneyRatio: 0,
      spriteId: 'hive-standard',
      accentColor: '#f8e081',
    },
    farsight: {
      type: 'farsight',
      name: '远见协议蜂箱',
      description: '【远见洞察】蜂蜜产出 1.65×、花粉 1.15×，且箱内所有邻格光环效果 ×1.15！',
      unlockTech: 'unlock_farsight_hive',
      baseCost: { honey: 750, pollen: 120 },
      honeyMult: 1.65,
      pollenMult: 1.15,
      iceHoneyRatio: 0,
      spriteId: 'hive-farsight',
      accentColor: '#38d9c0',
    },
    ice: {
      type: 'ice',
      name: '谢拉格冰蜂巢',
      description: '【极寒酿造】唯一产出稀缺「冰蜂蜜」的蜂巢，持续累积寒冷值，满 100 即冻结！',
      unlockTech: 'unlock_ice_hive',
      baseCost: { honey: 520, pollen: 90 },
      honeyMult: 0.8,
      pollenMult: 1.0,
      iceHoneyRatio: 0.45,
      spriteId: 'hive-ice',
      accentColor: '#7de2fc',
    },
  },
  flowers: {
    gold: {
      type: 'gold',
      name: '源石金盏花',
      region: '泰拉通用',
      description: '温暖均衡的入门生态花，任何蜜蜂采集时均无衰减。',
      cost: { honey: 40 },
      nectarMult: 1.0,
      pollenMult: 1.0,
      critBonus: 0,
      iceHoneyBonus: 0,
      spriteId: 'flower-gold',
      accentColor: '#f8e081',
    },
    sun: {
      type: 'sun',
      name: '罗德岛向日葵',
      region: '罗德岛甲板温室',
      description: '饱满高糖花蜜；坚守蜜蜂采集时花蜜量额外 +20%。',
      cost: { honey: 90 },
      nectarMult: 1.35,
      pollenMult: 1.05,
      critBonus: 0,
      iceHoneyBonus: 0,
      spriteId: 'flower-sun',
      accentColor: '#ffb84d',
    },
    clover: {
      type: 'clover',
      name: '卡西米尔四叶草',
      region: '卡西米尔骑士领',
      description: '幸运加持；前往此花采蜜的蜜蜂本次暴击率 +12%（极配精准蜜蜂）。',
      cost: { honey: 180, pollen: 25 },
      nectarMult: 1.1,
      pollenMult: 1.3,
      critBonus: 0.12,
      iceHoneyBonus: 0,
      spriteId: 'flower-clover',
      accentColor: '#5ee08a',
    },
    frost: {
      type: 'frost',
      name: '谢拉格霜铃草',
      region: '谢拉格雪山',
      description: '冰晶花蕊；冰蜂巢蜜蜂前往此花采集时，冰蜂蜜产出 +35%。',
      cost: { honey: 300, pollen: 40 },
      nectarMult: 1.2,
      pollenMult: 1.25,
      critBonus: 0,
      iceHoneyBonus: 0.35,
      spriteId: 'flower-frost',
      accentColor: '#7de2fc',
    },
    osmanthus: {
      type: 'osmanthus',
      name: '炎国金桂',
      region: '炎国岁陵庭院',
      description: '馥郁桂香；超高花粉倍率，助力蜜蜂采集时额外触发全箱 +10% 丰收。',
      cost: { honey: 480, pollen: 80 },
      nectarMult: 1.3,
      pollenMult: 1.75,
      critBonus: 0,
      iceHoneyBonus: 0,
      spriteId: 'flower-osmanthus',
      accentColor: '#ffcf66',
    },
  },
  techNodes: [
    // Branch A: Bees (6 points)
    {
      id: 'unlock_swift',
      branch: 'bees',
      name: '灵巧盟约授权',
      description: '解锁招募灵巧蜜蜂（4 向加速，同箱 ≥3 只升级为 8 向加速）',
      costPoints: 1,
      requiresAll: [],
      requiresAny: [],
      tier: 0,
    },
    {
      id: 'unlock_steadfast',
      branch: 'bees',
      name: '坚守盟约授权',
      description: '解锁招募坚守蜜蜂（高额花蜜采集 + 自身抗寒与邻格热源护盾）',
      costPoints: 1,
      requiresAll: [],
      requiresAny: [],
      tier: 0,
    },
    {
      id: 'unlock_assist',
      branch: 'bees',
      name: '助力盟约授权',
      description: '解锁招募助力蜜蜂（大幅提升周围队友蜂蜜与花粉产出）',
      costPoints: 2,
      requiresAll: [],
      requiresAny: ['unlock_swift', 'unlock_steadfast'],
      tier: 1,
    },
    {
      id: 'unlock_precision',
      branch: 'bees',
      name: '精准盟约授权',
      description: '解锁招募精准蜜蜂（高暴击率零损采蜜，暴击翻倍蜂蜜/花粉/冰蜂蜜）',
      costPoints: 2,
      requiresAll: ['unlock_assist'],
      requiresAny: [],
      tier: 2,
    },
    // Branch B: Elite (6 points)
    {
      id: 'unlock_e1',
      branch: 'elite',
      name: '精英化一阶授权',
      description: '解锁所有蜜蜂从 E0 → E1 晋升（1.65× 产量 + 特性强化）',
      costPoints: 1,
      requiresAll: [],
      requiresAny: [],
      tier: 0,
    },
    {
      id: 'synergy_boost',
      branch: 'elite',
      name: '战术棋盘增幅',
      description: '所有蜂箱内的邻格光环（灵巧/助力/精准/坚守）强度永久 +15%',
      costPoints: 2,
      requiresAll: ['unlock_e1'],
      requiresAny: [],
      tier: 1,
    },
    {
      id: 'unlock_e2',
      branch: 'elite',
      name: '精英化二阶授权',
      description: '解锁所有蜜蜂从 E1 → E2 晋升（2.60× 产量 + 终极特性 + 金芒特效）',
      costPoints: 3,
      requiresAll: ['unlock_e1', 'unlock_ice_hive'],
      requiresAny: [],
      tier: 2,
    },
    // Branch C: Hives & Frost (9 points)
    {
      id: 'unlock_farsight_hive',
      branch: 'hives',
      name: '远见蜂箱蓝图',
      description: '解锁建造远见协议蜂箱（1.65× 蜂蜜产量 + 光环 ×1.15）',
      costPoints: 2,
      requiresAll: ['unlock_swift'],
      requiresAny: [],
      tier: 1,
    },
    {
      id: 'unlock_ice_hive',
      branch: 'hives',
      name: '谢拉格冰蜂巢蓝图',
      description: '解锁建造谢拉格冰蜂巢（产出稀缺冰蜂蜜，开启冰蜂蜜商店兑换）',
      costPoints: 2,
      requiresAll: ['unlock_steadfast'],
      requiresAny: [],
      tier: 1,
    },
    {
      id: 'unlock_warmer',
      branch: 'hives',
      name: '源石暖炉工艺',
      description: '采购中心开放购买源石暖炉模块（降寒 65% + 热能脉冲主动技能）',
      costPoints: 1,
      requiresAll: ['unlock_ice_hive'],
      requiresAny: [],
      tier: 2,
    },
    {
      id: 'frost_coating',
      branch: 'hives',
      name: '抗寒防冻涂层',
      description: '所有冰蜂巢寒冷累积速率永久 -35%，手动点击解冻效果提升至 -60',
      costPoints: 2,
      requiresAll: ['unlock_warmer'],
      requiresAny: [],
      tier: 3,
    },
    {
      id: 'kjerag_thermostat',
      branch: 'hives',
      name: '谢拉格恒温协议',
      description: '所有冰蜂巢寒冷累积速率再 -50%，被冻结超过 20 秒自动融冰至 40',
      costPoints: 2,
      requiresAll: ['frost_coating'],
      requiresAny: [],
      tier: 4,
    },
    // Branch D: Hive Cap (3 points)
    {
      id: 'hive_cap_4',
      branch: 'logistics',
      name: '蜂箱编制扩充 I',
      description: '蜂箱数量上限 2 → 4',
      costPoints: 1,
      requiresAll: [],
      requiresAny: [],
      tier: 0,
    },
    {
      id: 'hive_cap_6',
      branch: 'logistics',
      name: '蜂箱编制扩充 II',
      description: '蜂箱数量上限 4 → 6，且全局蜂蜜产出 +10%',
      costPoints: 1,
      requiresAll: ['hive_cap_4'],
      requiresAny: [],
      tier: 1,
    },
    {
      id: 'hive_cap_9',
      branch: 'logistics',
      name: '蜂箱编制扩充 III',
      description: '蜂箱数量上限 6 → 9（满编 9 箱 × 12 蜂 = 108 只蜜蜂！），全局全资源产出 +15%',
      costPoints: 1,
      requiresAll: ['hive_cap_6'],
      requiresAny: [],
      tier: 2,
    },
  ],
};

export const TECH_NODE_MAP: Record<TechNodeId, TechNodeDefinition> = Object.fromEntries(
  GAME_CATALOG.techNodes.map((n) => [n.id, n]),
) as Record<TechNodeId, TechNodeDefinition>;

export function getBeeBaseCritChance(type: BeeType, elite: EliteTier): number {
  if (type === 'precision') {
    return PRECISION_CRIT_CHANCE[elite];
  }
  return GAME_CATALOG.bees[type].baseCritChance;
}

export function getBeeBaseCritMult(type: BeeType, elite: EliteTier): number {
  if (type === 'precision') {
    return PRECISION_CRIT_MULT[elite];
  }
  return GAME_CATALOG.bees[type].baseCritMult;
}

export function getBeeSelfFrostResist(type: BeeType, elite: EliteTier): number {
  if (type === 'steadfast') {
    return STEADFAST_SELF_RESIST[elite];
  }
  return 0;
}

/**
 * Static Game Catalog & Balance Constants for 罗德岛蜂群协议 v2.0 (Arknights Bee Pet)
 * Owned by `engine`. Single source of truth for all v1.0 + v2.0 numbers from
 * `docs/GAME_DESIGN.md` and `docs/GAME_DESIGN_V2.md`.
 */

import {
  SAVE_VERSION,
  type AvatarId,
  type AveMujicaMemberId,
  type BeeType,
  type CoreCovenantId,
  type DifficultyMode,
  type EliteTier,
  type EquipItemId,
  type FlowerType,
  type GameCatalog,
  type HiveType,
  type NormalizedPos,
  type ResourceCost,
  type SubCovenantId,
  type TechNodeDefinition,
  type TechNodeId,
} from '../shared/types';

export { SAVE_VERSION };

export const BASE_HIVE_CAP = 2;
export const BASE_ICE_FROST_PER_SEC = 2.7; // v2.1 gentler Ice Hive base frost rate (§9.1)
export const NON_ICE_THAW_PER_SEC = 12.0;
export const CHILL_THRESHOLD = 50;
export const FREEZE_THRESHOLD = 100;
export const CHILLED_SPEED_FACTOR = 0.7;

// v2.1 Ice Hive 10s Auto & Manual Defrost-5 Valve constants (§9.1)
export const AUTO_DEFROST_INTERVAL_SEC = 10.0;
export const AUTO_DEFROST_MAX_BEES = 5;
export const AUTO_DEFROST_REDUCTION = 35;
export const AUTO_DEFROST_IMMUNITY_SEC = 3.0;
export const MANUAL_DEFROST_5_COOLDOWN_SEC = 10.0;
export const MANUAL_DEFROST_5_MAX_BEES = 5;
export const MANUAL_DEFROST_5_REDUCTION = 45;
export const MANUAL_DEFROST_5_IMMUNITY_SEC = 5.0;

// v2.1 Desktop Nectar Treat constants (§9.3)
export const NECTAR_TREAT_DURATION_SEC = 15.0;
export const NECTAR_TREAT_COOLDOWN_SEC = 20.0;
export const NECTAR_TREAT_SPEED_ADD = 0.4;
export const NECTAR_TREAT_MAX_ATTRACTED = 8;
export const NECTAR_TREAT_MAX_NIBBLES = 15;
export const NECTAR_TREAT_NIBBLE_INTERVAL_SEC = 0.9;
export const NECTAR_TREAT_NIBBLE_POLLEN = 2;

// v2.1 Morpheus Carlton Doll constants (§9.5)
export const CARLTON_FROST_TRANSFER_RATIO = 0.9;
export const CARLTON_REVIVE_YIELD_MULT = 3.5;
export const CARLTON_REVIVE_HIVE_THAW = 20;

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
export const SWIFT_STACK_HARVEST_INTERVAL = 3;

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

// v2.0 Stronghold Protocol, Equipment, FEVER & Avatar constants
export const MAX_COVENANT_STACKS = 100;
export const COVENANT_STACK_SOFT_CAP = 50;
export const MAX_EQUIP_INVENTORY = 48;
export const BASE_DRAFT_SLOTS = 3;
export const EXPANDED_DRAFT_SLOTS = 4;
export const BASE_DRAFT_REFRESH_COST = 30;
export const MIN_DRAFT_REFRESH_COST = 10;
export const FREE_REFRESH_INTERVAL_SEC = 60;
export const MAX_STORED_FREE_REFRESHES = 3;

export const FEVER_MAX = 100;
export const FEVER_MANUAL_MIN = 80;
export const FEVER_TIER1_DURATION_SEC = 8.0;
export const FEVER_TIER2_DURATION_SEC = 15.0;
export const FEVER_TIER1_MULT = 1.45;
export const FEVER_TIER2_MULT = 2.2;

export const AEGIR_WAVE_INTERVAL_SEC = 12.0;
export const AEGIR_WAVE_YIELD_MULT = 1.4;
export const LATERANO_RAIN_COOLDOWN_SEC = 3.5;
export const EQUIP_DROP_HIVE_COOLDOWN_SEC = 20.0;
export const INVESTOR_INTERVAL_SEC = 30.0;

export const AVATAR_DEFAULT_POS: NormalizedPos = { x: 0.7, y: 0.86 };
export const AVATAR_CHEER_COOLDOWN_SEC = 8.0;
export const AVATAR_SHU_BONUS_POLLEN = 3;

// v2.0 Difficulty & Soulsborne Crisis Protocol constants
export const DIFFICULTY_MODES: DifficultyMode[] = ['casual', 'standard', 'souls'];
export const BONFIRE_DEFAULT_POS: NormalizedPos = { x: 0.24, y: 0.86 };
export const BONFIRE_DECAY_PER_SEC = 0.85;
export const BONFIRE_KINDLE_FUEL = 55;
export const BONFIRE_LIT_DURATION_SEC = 20;
export const BONFIRE_WARM_THRESHOLD = 35;
export const BONFIRE_GENTLE_THAW_PER_SEC = 0.6;
export const BONFIRE_LIT_THAW_PER_SEC = 2.5;
export const BONFIRE_ASH_FROST_PER_SEC = 1.2;
export const BONFIRE_WARM_YIELD_MULT = 1.15;
export const BONFIRE_ASH_HONEY_MULT = 0.75;

export const ESTUS_MAX_CHARGES = 3;
export const ESTUS_COOLDOWN_SEC = 15;
export const ESTUS_HASTE_DURATION_SEC = 10;
export const ESTUS_HASTE_SPEED_ADD = 0.5;

export const INVADER_MIN_INTERVAL_SEC = 90;
export const INVADER_MAX_INTERVAL_SEC = 140;
export const INVADER_LIFETIME_SEC = 25;
export const INVADER_BASE_HP = 6;
export const INVADER_HP_PER_NG = 2;
export const INVADER_FROST_PRESSURE_PER_SEC = 1.5;
export const LOST_SOULS_LIFETIME_SEC = 90;
export const LOST_SOULS_STEAL_RATIO = 0.15;
export const LOST_SOULS_MIN_KEEP_HONEY = 30;
export const LOST_SOULS_VENGEANCE_BONUS = 0.1;

export const NG_PLUS_PRICE_SCALE = 1.5;
export const NG_PLUS_YIELD_SCALE = 1.5;
export const NG_PLUS_FROST_ADD_PER_LEVEL = 0.25;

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

export const CORE_COVENANT_IDS: CoreCovenantId[] = [
  'rhodes',
  'kjerag',
  'victoria',
  'kazimierz',
  'yan',
  'aegir',
  'laterano',
  'avemujica',
];

export const TERRA_CORE_FACTIONS: CoreCovenantId[] = [
  'kjerag',
  'victoria',
  'kazimierz',
  'yan',
  'aegir',
  'laterano',
];

export const SUB_COVENANT_IDS: SubCovenantId[] = [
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

export const DRAFTABLE_SUB_TRAITS: SubCovenantId[] = [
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

export const AVE_MUJICA_MEMBER_IDS: AveMujicaMemberId[] = [
  'oblivionis',
  'doloris',
  'mortis',
  'timoris',
  'amoris',
];

export const BASE_EQUIP_IDS: EquipItemId[] = [
  'hammer',
  'shield',
  'wing',
  'scope',
  'solvent',
  'drink',
];

export const FACTION_EQUIP_IDS: EquipItemId[] = ['mask_avemujica', 'emblem_faction'];

export const COMBO_EQUIP_IDS: EquipItemId[] = [
  'accel_hammer',
  'molten_shield',
  'radiant_scope',
  'gravity_piano',
  'carlton_doll',
];

export const CONSUMABLE_EQUIP_IDS: EquipItemId[] = [
  'covenant_coin',
  'dog_tag',
  'cucumber_mortis',
];

export const AVATAR_IDS: AvatarId[] = ['doctor', 'shu', 'sakiko', 'amiya', 'morpheus', 'custom'];

export const GAME_CATALOG: GameCatalog = {
  bees: {
    worker: {
      type: 'worker',
      name: '基础工蜂',
      codename: '源石工蜂',
      pact: '罗德岛后勤',
      description:
        '罗德岛生态部门最早编入的标准像素工蜂。头戴经典三尖小金冠，性格温顺，吃苦耐劳，是博士最初的得力帮手。',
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
        '稳定采蜜与酿蜜，性价比高，适合前期铺满蜂箱',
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
      description:
        '装备青翠疾风护目镜与流线翼梢的速攻型蜜蜂。同框三只开启八向加速气流，且每 3 趟采蜜为邻友阵营充能 +1 叠层！',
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
        '邻格速度 +25%（<3 只 4 向，≥3 只 8 向）；每 3 次采蜜为邻友阵营 +1 叠层',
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
      description:
        '身披暖琥珀重装护甲与盾形徽章的重装采蜜蜂。单次携蜜量冠绝全巢，自带恒温胸甲，是谢拉格冰蜂巢最可靠的防冻核心。',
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
      description:
        '环绕着紫金源石花粉光环的辅助干员蜂。它洒下的催化粉尘能让周围同伴同时多采蜂蜜与花粉，是精一/精二材料爆发的关键引擎。',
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
      description:
        '佩戴猩红光学瞄准镜的战术狙击蜂。对每朵花的花蕊进行毫秒级弱点锁定，实现零损耗暴击采蜜与稀有冰蜜爆率。',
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
      description: '馥郁桂香；超高花粉倍率，助力蜜蜂采集触发全箱 +10% 丰收，亦与炎(6)共鸣。',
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
    // Branch A: Bees & Draft (8 points)
    {
      id: 'unlock_swift',
      branch: 'bees',
      name: '灵巧盟约授权',
      description: '解锁招募灵巧蜜蜂（4→8 向加速，每 3 趟采蜜为邻友阵营 +1 叠层）',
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
      id: 'draft_expansion',
      branch: 'bees',
      name: '卫戍补给扩编',
      description: '商店卫戍刷牌槽位 3 → 4 格，并立即赠送 +3 次免费刷牌机会！',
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
    // Branch B: Elite & Ave Mujica Collab (8 points)
    {
      id: 'unlock_e1',
      branch: 'elite',
      name: '精英化一阶授权',
      description: '解锁所有蜜蜂从 E0 → E1 晋升（1.65× 产量 + 2 格装备槽 + 特性强化）',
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
      description: '解锁所有蜜蜂从 E1 → E2 晋升（2.60× 产量 + 3 格装备槽 + 终极特性）',
      costPoints: 3,
      requiresAll: ['unlock_e1', 'unlock_ice_hive'],
      requiresAny: [],
      tier: 2,
    },
    {
      id: 'avemujica_protocol',
      branch: 'elite',
      name: '颂乐人偶联动协议',
      description: '解锁 Ave Mujica 五人组进入刷牌招募池，并立即赠送「假面舞会面具」与「睦头人的黄瓜」！',
      costPoints: 2,
      requiresAll: ['unlock_assist'],
      requiresAny: [],
      tier: 2,
    },
    // Branch C: Hives, Workshop & Frost (11 points)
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
      id: 'equip_workshop',
      branch: 'hives',
      name: '维多利亚锻造工坊',
      description: '解锁装备库、2 合 1 升阶/神话合成台与三选一装备补给箱，并立即赠送 1 次免费三选一！',
      costPoints: 2,
      requiresAll: ['unlock_e1'],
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
  factions: {
    rhodes: {
      id: 'rhodes',
      name: '罗德岛',
      englishName: 'Rhodes Island',
      description: '初始后勤基准编制；稳健保底，每只罗德岛蜂为所在蜂箱提供 +3% 全产量护航。',
      thresholds: [1, 6],
      tierDescriptions: [
        '每只罗德岛蜂为所在蜂箱提供 +3% 全产量',
        '满编后勤护航：每只 +3% 全产量，且全箱抗寒 +10%',
      ],
      spriteId: 'faction-rhodes',
      accentColor: '#38d9c0',
    },
    kjerag: {
      id: 'kjerag',
      name: '谢拉格',
      englishName: 'Kjerag',
      description: '冰蜂巢主宰：极寒抗性、寒冷转冰蜂蜜增幅，以及满寒自动碎冰爆发！',
      thresholds: [3, 6],
      tierDescriptions: [
        '(3) 谢拉格蜂寒速 -45%，全箱冰蜂蜜 ×1.75，每层叠层 +1.5% 冰蜜',
        '(6) 冰蜂蜜 ×2.40，寒冷免减速且每点寒冷转 +1.2% 冰蜜/+0.6% 蜂蜜，满寒触发 2.5× 碎冰爆发自动解冻！',
      ],
      spriteId: 'faction-kjerag',
      accentColor: '#7de2fc',
    },
    victoria: {
      id: 'victoria',
      name: '维多利亚',
      englishName: 'Victoria',
      description: '蒸汽锻造大师：穿戴装备大幅增产，6 羁绊解锁进阶/神话装备 ×2 与采蜜掉落基础装备！',
      thresholds: [3, 6],
      tierDescriptions: [
        '(3) 维多利亚蜂每穿 1 件装备 +25% 蜂蜜/+15% 花粉，每层叠层装备属性 +1%',
        '(6) 全箱进阶/神话装备数值 ×2.0，维多利亚蜂采蜜有 4%~10% 概率掉落基础装备！',
      ],
      spriteId: 'faction-victoria',
      accentColor: '#f8c84b',
    },
    kazimierz: {
      id: 'kazimierz',
      name: '卡西米尔',
      englishName: 'Kazimierz',
      description: '耀骑士极速与暴击流：高攻速、高暴击，6 羁绊暴击立刻推进下趟进度 +35%！',
      thresholds: [3, 6],
      tierDescriptions: [
        '(3) 卡西米尔蜂速度 +25%、暴击率 +15%、暴击倍率 +0.35×，每层叠层 +0.5% 速度',
        '(6) 速度 +45%、暴击 +25%、倍率 +0.75×；暴击时立即推进下趟进度 +35% 并溅射 +18% 花粉！',
      ],
      spriteId: 'faction-kazimierz',
      accentColor: '#ffda59',
    },
    yan: {
      id: 'yan',
      name: '炎',
      englishName: 'Yan',
      description: '无限成长叠层流：采蜜持续累积炎叠层，6 羁绊双倍成长并与炎国金桂强力共鸣！',
      thresholds: [3, 6],
      tierDescriptions: [
        '(3) 炎蜂采蜜 +1 叠层，前 50 层每层全箱蜂蜜 +2%（满 100 层最高 +150%）',
        '(6) 采蜜 +2 叠层且倍率翻倍（最高 +300%）；每株炎国金桂再赠 +15% 花粉/+10% 全产（最多 4 株）！',
      ],
      spriteId: 'faction-yan',
      accentColor: '#e85d52',
    },
    aegir: {
      id: 'aegir',
      name: '阿戈尔',
      englishName: 'Aegir',
      description: '深海同调共享：阿戈尔蜂彼此共享邻格光环与装备增益，6 羁绊每 12 秒潮汐同步总采！',
      thresholds: [3, 6],
      tierDescriptions: [
        '(3) 阿戈尔蜂共享同箱其余阿戈尔蜂 35% 光环与装备增益（叠层额外提升共享率）',
        '(6) 共享率提升至 55%；每 12 秒触发「潮汐涌动」，全箱阿戈尔蜂同步执行 1.4× 额外交蜜！',
      ],
      spriteId: 'faction-aegir',
      accentColor: '#48b8f0',
    },
    laterano: {
      id: 'laterano',
      name: '拉特兰',
      englishName: 'Laterano',
      description: '萨科塔弹药礼花流：攒满 3 发弹药齐射圣光花粉礼花，6 羁绊全箱共享装填与花粉雨！',
      thresholds: [3, 6],
      tierDescriptions: [
        '(3) 拉特兰蜂采蜜 +1 弹药，满 3 发释放礼花齐射（+120% 花粉 / +40% 蜂蜜）',
        '(6) 返巢为其余拉特兰蜂 +0.5 弹药；暴击或齐射触发全箱花粉雨（3.5s 冷却）！',
      ],
      spriteId: 'faction-laterano',
      accentColor: '#fff099',
    },
    avemujica: {
      id: 'avemujica',
      name: '颂乐人偶',
      englishName: 'Ave Mujica',
      description:
        'BanG Dream! 联动核心：哥特音符无视寒霜减速，充能 FEVER 0→100 引爆 15 秒 ×2.2 碎冰狂潮！',
      thresholds: [2, 5],
      tierDescriptions: [
        '(2) 全箱蜂蜜/花粉 +25%，颂乐蜂无视寒冷减速，开启 FEVER 条（满 100 触发 8s ×1.45 小夜曲）',
        '(5) 毋畏遗忘 FEVER TIME（15s）：全产 ×2.20、震碎全箱冰块并免寒、叠层获取 ×2！',
      ],
      spriteId: 'faction-avemujica',
      accentColor: '#d9386a',
    },
  },
  subCovenants: {
    swift: {
      id: 'swift',
      name: '灵巧',
      description: '4→8 向邻格加速，每 3 趟采蜜为邻友阵营充能 +1 盟约叠层。',
      thresholds: [1, 3],
      tierDescriptions: [
        '(1) 加速 4 向邻格，每 3 趟采蜜为邻友阵营 +1 叠层',
        '(3) 灵巧盟约·三阶激活：全箱灵巧蜂升级为 8 向加速共振！',
      ],
      accentColor: '#38d9c0',
    },
    steadfast: {
      id: 'steadfast',
      name: '坚守',
      description: '高花蜜与邻格热源护盾；3 只起赋予全箱额外抗寒与花蜜。',
      thresholds: [1, 3],
      tierDescriptions: [
        '(1) 高额花蜜与邻格减寒护盾',
        '(3) 全箱额外 +15% 抗寒与 +10% 花蜜产出',
      ],
      accentColor: '#e99d49',
    },
    assist: {
      id: 'assist',
      name: '助力',
      description: '催化邻格蜂蜜与花粉；3 只起全箱花粉产出额外 +20%。',
      thresholds: [1, 3],
      tierDescriptions: [
        '(1) 催化邻格蜂蜜与花粉产出',
        '(3) 全箱花粉产出额外 +20%',
      ],
      accentColor: '#b784f7',
    },
    precision: {
      id: 'precision',
      name: '精准',
      description: '高暴击率零损采蜜；3 只起全箱暴击倍率额外 +0.35×。',
      thresholds: [1, 3],
      tierDescriptions: [
        '(1) 高暴击率与精二邻格暴击共享',
        '(3) 全箱暴击倍率额外 +0.35×',
      ],
      accentColor: '#e4566a',
    },
    farsight: {
      id: 'farsight',
      name: '远见',
      description: '降低刷牌费用并赋予采蜜掉落基础装备概率的经济特质。',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 刷牌费 -10%，采蜜 +0.8% 掉装',
        '(2) 刷牌费 -20%，采蜜 +1.8% 掉装',
        '(3) 刷牌费 -35%，采蜜 +3.2% 掉装且全箱蜂蜜 +15%',
      ],
      accentColor: '#38d9c0',
    },
    investor: {
      id: 'investor',
      name: '投资人',
      description: '每 30 秒按当前蜂蜜余额发放复利利息，高阶附带商店折扣。',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 每 30s 获 1.5% 蜂蜜利息（上限 150）',
        '(2) 每 30s 获 2.5% 利息（上限 450）+ 刷牌 -10%',
        '(3) 每 30s 获 4.0% 利息（上限 1200）+ 点数售价 -8%',
      ],
      accentColor: '#f8e081',
    },
    assault: {
      id: 'assault',
      name: '突击',
      description: '连续采蜜叠加突击层数，越飞越快、越采越多。',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 出巢加速，上限 10 层（每层 +2% 速度）',
        '(2) 上限 15 层（每层 +3% 速度 / +2% 蜂蜜）',
        '(3) 上限 20 层（每层 +4% 速度 / +4% 蜂蜜，满层 +15% 暴击）',
      ],
      accentColor: '#ff7043',
    },
    miracle: {
      id: 'miracle',
      name: '奇迹',
      description: '采蜜随机触发欧皇奇迹：10× 虹彩蜂蜜、免费刷牌/装备或天降研发点数！',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 1.5% 触发 10× 虹彩蜂蜜',
        '(2) 3.0% 触发虹彩蜂蜜或免费刷牌/基础装备',
        '(3) 5.0% 触发奇迹，含概率天降 +1 研发点数！',
      ],
      accentColor: '#ff85d0',
    },
    solitary: {
      id: 'solitary',
      name: '孤勇',
      description: '当 4×3 棋盘上下左右 4 格全空时，激活超高单体战力加成！',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 四向全空时自身全产 +65%、速度 +25%',
        '(2) 四向全空时自身全产 +100%、速度 +40%',
        '(3) 四向全空时自身全产 +150%、速度 +60%、暴击 +25%',
      ],
      accentColor: '#ffa726',
    },
    mastery: {
      id: 'mastery',
      name: '专精',
      description: '每次采蜜积攒专精充能条，满 100 自动释放高倍率过载采蜜！',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 每次 +25 充能，满 100 过载 2.0× 采蜜',
        '(2) 每次 +35 充能，满 100 过载 2.6× 采蜜',
        '(3) 每次 +50 充能，过载 3.2× 并为邻格解冻 -15',
      ],
      accentColor: '#7c9eff',
    },
    arcane: {
      id: 'arcane',
      name: '秘术',
      description: '大幅提升花粉产出，并自动将累计花粉炼成奥术晶蜜！',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 花粉 +25%，每 20 花粉炼成 +35 蜂蜜',
        '(2) 花粉 +45%，每 16 花粉炼成 +55 蜂蜜',
        '(3) 花粉 +75%，每 12 花粉炼成 +85 蜂蜜（冰巢 +3 冰蜜）',
      ],
      accentColor: '#c678ff',
    },
    haste: {
      id: 'haste',
      name: '急速',
      description: '缩短采花停留并大幅加速蜂箱 FEVER 与专精条充能！',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 采花提速，FEVER/专精充能 +20%',
        '(2) 采花再提速，充能 +40%，全箱速度 +10%',
        '(3) 瞬时采花，充能 +75%，全箱速度 +20%',
      ],
      accentColor: '#4be8ff',
    },
    indomitable: {
      id: 'indomitable',
      name: '不屈',
      description: '无视寒冷减速并将寒冷值转化为逆境高额产蜜，3 阶满寒自动碎冰爆发！',
      thresholds: [1, 2, 3],
      tierDescriptions: [
        '(1) 免疫寒冷减速，寒冷 ≥50 时蜂蜜 +30%',
        '(2) 每点寒冷转化 +0.9% 蜂蜜与 +0.9% 冰蜂蜜',
        '(3) 常驻最低 +35% 战意；冰巢满寒自动碎冰触发 2× 采蜜！',
      ],
      accentColor: '#ff5252',
    },
  },
  aveMujicaMembers: {
    oblivionis: {
      id: 'oblivionis',
      stageName: 'Oblivionis',
      name: '丰川祥子蜂',
      role: '键盘 / 领袖',
      defaultBeeType: 'assist',
      defaultSubTrait: 'haste',
      quote: '你为什么要在罗德岛蜂箱敲钢琴？！',
      accentColor: '#5c8cff',
    },
    doloris: {
      id: 'doloris',
      stageName: 'Doloris',
      name: '三角初华蜂',
      role: '主唱 / 吉他',
      defaultBeeType: 'swift',
      defaultSubTrait: 'mastery',
      quote: '一辈子的养蜂……只要能和大家一起采蜜！',
      accentColor: '#f0b849',
    },
    mortis: {
      id: 'mortis',
      stageName: 'Mortis',
      name: '若叶睦蜂',
      role: '吉他 / 黄瓜农',
      defaultBeeType: 'steadfast',
      defaultSubTrait: 'solitary',
      quote: '……（默默把产蜜干到第一，递出一根黄瓜）',
      accentColor: '#66d98a',
    },
    timoris: {
      id: 'timoris',
      stageName: 'Timoris',
      name: '八幡海铃蜂',
      role: '贝斯 / 兼职王',
      defaultBeeType: 'swift',
      defaultSubTrait: 'farsight',
      quote: '海铃蜂兼职 30 个蜂箱，信誉保证，绝不违约。',
      accentColor: '#8d7ae6',
    },
    amoris: {
      id: 'amoris',
      stageName: 'Amoris',
      name: '祐天寺若麦蜂',
      role: '鼓手 / 流量王',
      defaultBeeType: 'precision',
      defaultSubTrait: 'miracle',
      quote: '9万蜂蜜会输吗？会赢的！热度拉满！',
      accentColor: '#e84a7f',
    },
  },
  equips: {
    hammer: {
      id: 'hammer',
      name: '维式重锤',
      tier: 'base',
      isConsumable: false,
      description: '蜂蜜产出 +28%，花蜜基础 +3。',
      advancedDescription: '【进阶】蜂蜜产出 +65%，花蜜基础 +8（金光重击）。',
      spriteId: 'equip-hammer',
      accentColor: '#f8c84b',
      mergeableToAdvanced: true,
      dismantleHoney: 45,
    },
    shield: {
      id: 'shield',
      name: '坚守盾牌',
      tier: 'base',
      isConsumable: false,
      description: '自身抗寒 +35%，4 向邻格护盾 +20%，蜂蜜 +15%。',
      advancedDescription: '【进阶】自身抗寒 +70%，8 向邻格护盾 +35%，蜂蜜 +35%。',
      spriteId: 'equip-shield',
      accentColor: '#e99d49',
      mergeableToAdvanced: true,
      dismantleHoney: 45,
    },
    wing: {
      id: 'wing',
      name: '疾风推进翼',
      tier: 'base',
      isConsumable: false,
      description: '自身采集与飞行速度 +28%。',
      advancedDescription: '【进阶】自身速度 +62%，且赋予 4 向邻格 +12% 速度。',
      spriteId: 'equip-wing',
      accentColor: '#38d9c0',
      mergeableToAdvanced: true,
      dismantleHoney: 45,
    },
    scope: {
      id: 'scope',
      name: '精准光学镜',
      tier: 'base',
      isConsumable: false,
      description: '暴击率 +18%，暴击倍率 +0.35×。',
      advancedDescription: '【进阶】暴击率 +38%，暴击倍率 +0.85×（耀光瞄准）。',
      spriteId: 'equip-scope',
      accentColor: '#e4566a',
      mergeableToAdvanced: true,
      dismantleHoney: 45,
    },
    solvent: {
      id: 'solvent',
      name: '源石溶剂',
      tier: 'base',
      isConsumable: false,
      description: '花粉产出 +35%，冰蜂蜜产出 +25%。',
      advancedDescription: '【进阶】花粉产出 +80%，冰蜂蜜产出 +60%（热浪催化）。',
      spriteId: 'equip-solvent',
      accentColor: '#ff7043',
      mergeableToAdvanced: true,
      dismantleHoney: 45,
    },
    drink: {
      id: 'drink',
      name: '虹彩花蜜饮料',
      tier: 'base',
      isConsumable: false,
      description: '全产出（蜜/粉/冰蜜）+18%，速度 +10%。',
      advancedDescription: '【进阶】全产出 +42%，速度 +22%，每次采蜜 5% 触发双倍彩蜜。',
      spriteId: 'equip-drink',
      accentColor: '#ff90d6',
      mergeableToAdvanced: true,
      dismantleHoney: 45,
    },
    mask_avemujica: {
      id: 'mask_avemujica',
      name: '假面舞会面具',
      tier: 'base',
      isConsumable: false,
      description: '赋予「颂乐人偶」阵营标签，采蜜 +5 FEVER，全产出 +15%。',
      advancedDescription: '【进阶】赋予「颂乐人偶」标签，采蜜 +11 FEVER，全产 +38%，FEVER 期间再 +25%。',
      spriteId: 'equip-mask',
      accentColor: '#d9386a',
      mergeableToAdvanced: true,
      dismantleHoney: 55,
    },
    emblem_faction: {
      id: 'emblem_faction',
      name: '阵营转职纹章',
      tier: 'base',
      isConsumable: false,
      description: '赋予穿戴者指定泰拉阵营标签，全产出 +15%。',
      advancedDescription: '【进阶】赋予指定阵营标签，全产 +35%，采蜜 25% 概率 +1 该阵营叠层。',
      spriteId: 'equip-emblem',
      accentColor: '#7c9eff',
      mergeableToAdvanced: true,
      dismantleHoney: 55,
    },
    accel_hammer: {
      id: 'accel_hammer',
      name: '加速重锤',
      tier: 'combo',
      isConsumable: false,
      description:
        '【神话】蜂蜜 +85%、速度 +55%；每次采蜜叠 1 层重锤动量（最多 10 层，每层再 +5% 蜂蜜/+3% 速度）！',
      spriteId: 'equip-accel-hammer',
      accentColor: '#ffd54f',
      mergeableToAdvanced: false,
      dismantleHoney: 240,
    },
    molten_shield: {
      id: 'molten_shield',
      name: '炎熔暖盾',
      tier: 'combo',
      isConsumable: false,
      description:
        '【神话】自抗寒 +85%、8 向护盾 +45%、自带微型暖炉（自身及 8 向每秒融冰 -2.5）；寒冷转化 +80% 冰蜂蜜与 +50% 花粉！',
      spriteId: 'equip-molten-shield',
      accentColor: '#ff6d3b',
      mergeableToAdvanced: false,
      dismantleHoney: 240,
    },
    radiant_scope: {
      id: 'radiant_scope',
      name: '耀光狙击镜',
      tier: 'combo',
      isConsumable: false,
      description:
        '【神话】暴击率 +42%、暴击倍率 +1.10×、速度 +35%；暴击时 50% 概率立刻追加一次金色激光免费采蜜！',
      spriteId: 'equip-radiant-scope',
      accentColor: '#ff4f73',
      mergeableToAdvanced: false,
      dismantleHoney: 240,
    },
    gravity_piano: {
      id: 'gravity_piano',
      name: '黑刀·重力钢琴键',
      tier: 'combo',
      isConsumable: false,
      description:
        '【神话】赋予「颂乐人偶」标签、速度 +45%、蜂蜜 +65%、采蜜 +12 FEVER；FEVER 期间每次采蜜爆发虹彩蜜糖（附赠等量花粉与冰蜂蜜）！',
      spriteId: 'equip-gravity-piano',
      accentColor: '#c652ff',
      mergeableToAdvanced: false,
      dismantleHoney: 240,
    },
    carlton_doll: {
      id: 'carlton_doll',
      name: '梦境卡尔顿玩偶',
      tier: 'combo',
      isConsumable: false,
      description:
        '【梦境神话】全产 +30%、花粉 +40%；替穿戴者转移 90% 寒冷至卡尔顿充能（0→100），满 100 碎裂重生爆发 +350% 幻梦蜜糖并全箱降温 -20！',
      spriteId: 'equip-carlton',
      accentColor: '#a67cff',
      mergeableToAdvanced: false,
      dismantleHoney: 240,
    },
    covenant_coin: {
      id: 'covenant_coin',
      name: '盟约之币',
      tier: 'consumable',
      isConsumable: true,
      description: '【消耗品】装备即生效：立刻获得 45 秒产量的蜂蜜（保底 120）+ 2 次免费刷牌！',
      spriteId: 'equip-coin',
      accentColor: '#f8e081',
      mergeableToAdvanced: false,
      dismantleHoney: 35,
    },
    dog_tag: {
      id: 'dog_tag',
      name: '随身身份牌',
      tier: 'consumable',
      isConsumable: true,
      description: '【消耗品】立即为目标蜜蜂所在蜂箱的对应主阵营 +3 盟约叠层！（2 枚合成进阶后 +6 叠层）',
      advancedDescription: '【进阶消耗品】立即为目标蜂箱对应阵营 +6 盟约叠层！',
      spriteId: 'equip-dogtag',
      accentColor: '#8ad4ff',
      mergeableToAdvanced: true,
      dismantleHoney: 35,
    },
    cucumber_mortis: {
      id: 'cucumber_mortis',
      name: '睦头人的黄瓜',
      tier: 'consumable',
      isConsumable: true,
      description:
        '【消耗品】「……给你的。」立刻为目标蜂箱 +60 FEVER、瞬间融化全箱全部冰块，并额外掉落 1 件基础装备！',
      spriteId: 'equip-cucumber',
      accentColor: '#66d98a',
      mergeableToAdvanced: false,
      dismantleHoney: 35,
    },
  },
  equipRecipes: [
    {
      id: 'recipe-accel-hammer',
      inputA: 'hammer',
      inputB: 'wing',
      resultItemId: 'accel_hammer',
      resultTier: 'combo',
      description: '维式重锤 + 疾风推进翼 → 加速重锤（蜂蜜 +85% / 速度 +55% / 10 层重锤动量）',
    },
    {
      id: 'recipe-molten-shield',
      inputA: 'shield',
      inputB: 'solvent',
      resultItemId: 'molten_shield',
      resultTier: 'combo',
      description: '坚守盾牌 + 源石溶剂 → 炎熔暖盾（8 向抗寒与 -2.5/s 融冰 / +80% 冰蜂蜜 / +50% 花粉）',
    },
    {
      id: 'recipe-radiant-scope',
      inputA: 'scope',
      inputB: 'wing',
      resultItemId: 'radiant_scope',
      resultTier: 'combo',
      description: '精准光学镜 + 疾风推进翼 → 耀光狙击镜（暴击 +42% / +1.1× / 50% 激光连击）',
    },
    {
      id: 'recipe-gravity-piano',
      inputA: 'mask_avemujica',
      inputB: 'wing',
      resultItemId: 'gravity_piano',
      resultTier: 'combo',
      description: '假面舞会面具 + 疾风推进翼 → 黑刀·重力钢琴键（颂乐标签 / +12 FEVER / 虹彩蜜糖）',
    },
    {
      id: 'recipe-carlton-doll',
      inputA: 'shield',
      inputB: 'mask_avemujica',
      resultItemId: 'carlton_doll',
      resultTier: 'combo',
      description: '坚守盾牌 + 假面舞会面具 → 梦境卡尔顿玩偶（90% 承寒转移 / 满 100 碎裂重生 +350% 幻梦爆产）',
    },
  ],
  avatars: {
    doctor: {
      id: 'doctor',
      name: '博士',
      title: '罗德岛指挥官',
      factionTag: '罗德岛',
      quote: '理智归零之前，先把这箱蜂蜜收了吧。',
      chatter: [
        '凌晨四点把蜂箱排成最优 4×3 阵型……嗯，这就是战术指挥官的素养。',
        'PRTS 提示冰蜂巢温度过低？别慌，我亲自上手搓暖。',
        '只要把三只灵巧蜂凑在一起，工作效率就能原地起飞！',
        '合霜博士，记得喝水，剩下的养蜂基建交给我盯着。',
        '如果理智能用蜂蜜回复就好了……先泡一杯蜂蜜源石茶吧。',
      ],
      accentColor: '#38d9c0',
      spriteId: 'avatar-doctor',
    },
    shu: {
      id: 'shu',
      name: '黍',
      title: '炎国岁兽农神 · 稻香蜂场主',
      factionTag: '炎 · 岁',
      quote: '四时丰稔，稻香伴蜜香，今天也是丰收的好天气~',
      chatter: [
        '四时丰稔，稻香伴蜜香，今天也是丰收的好天气~',
        '种田养蜂本是一家，博士别忘了照顾冰蜂巢里的孩子们哦。',
        '看呀，炎国金桂开得正盛，小蜜蜂们采回来的蜜一定格外清甜。',
        '天时、地利、蜂和——把邻格羁绊排整齐，收成就会像稻浪一样滚滚而来。',
        '辛苦啦，忙完这阵就来歇歇脚，我温了一壶新酿的桂花蜜茶。',
      ],
      accentColor: '#45e6c8',
      spriteId: 'avatar-shu',
    },
    sakiko: {
      id: 'sakiko',
      name: '丰川祥子',
      title: 'Oblivionis · 颂乐主宰',
      factionTag: '颂乐人偶',
      quote: '欢迎来到 Ave Mujica 的桌面蜂巢舞台——请献上全部蜂蜜。',
      chatter: [
        '你为什么要在罗德岛蜂箱敲钢琴？！……咳，这是为了积攒 FEVER。',
        '请把你们剩余的采蜜时间，全部交给我吧！',
        '只要五只颂乐人偶齐聚一堂，区区谢拉格寒潮一瞬间就会被舞台热浪震碎！',
        '睦怎么又在蜂箱旁边种黄瓜……等等，竟然能直接回满 60 点 FEVER？！',
        '哼，这点产蜜效率还远远不够，全员准备进入 FEVER TIME！',
      ],
      accentColor: '#e62952',
      spriteId: 'avatar-sakiko',
    },
    amiya: {
      id: 'amiya',
      name: '阿米娅',
      title: '罗德岛领袖',
      factionTag: '罗德岛',
      quote: '博士，今天也要和罗德岛的小蜜蜂们一起加油哦！',
      chatter: [
        '博士，您还有好多事情没处理……不过看一眼可爱的小蜜蜂放松一下也可以！',
        '大家都很努力地在桌面上飞来飞去呢，蜂蜜罐很快就要装满啦。',
        '冰蜂巢那边好像有点冷，博士记得及时打开源石暖炉或者点一点它们哦！',
        '精英化二阶的金色光环真好看，蜂群的大家越来越可靠了！',
        '不管工作多忙，阿米娅和这群小蜜蜂都会一直陪在博士身边的。',
      ],
      accentColor: '#2fa89c',
      spriteId: 'avatar-amiya',
    },
    morpheus: {
      id: 'morpheus',
      name: '莫菲丝',
      title: '梦城堡主 · 塑灵术师',
      factionTag: '维多利亚 · 梦境',
      quote: '闭上眼睛数三只小蜜蜂，卡尔顿就会帮你把梦城堡里的花蜜酿好哦。',
      chatter: [
        '别担心冰蜂巢的寒气，只要交给卡尔顿替你做一场暖烘烘的梦就好啦。',
        '嘘——小蜜蜂们飞过桌面的轨迹，就像落在梦境乐谱上的星光。',
        '卡尔顿好像又偷偷尝了一口刚酿好的冰蜂蜜……真拿它没办法呢。',
        '博士累了的话，就把桌面交给梦境蜂群，安心小憩一会儿吧。',
        '在梦城堡里，连最爱捣乱的暗灵大黄蜂也会被甜香哄得乖乖打盹哦。',
      ],
      accentColor: '#a67cff',
      spriteId: 'avatar-morpheus',
    },
    custom: {
      id: 'custom',
      name: '自定义博士',
      title: '桌面蜂场主',
      factionTag: '自定义',
      quote: '属于自己的罗德岛桌面养蜂日常，现在开始！',
      chatter: [
        '今天的蜂群也是元气满满，继续加油采蜜吧！',
        '卫戍盟约排布完毕，蜂蜜与花粉源源不断！',
        '别忘了去装备工坊看看有没有能合成神话神装的部件哦~',
        '谢拉格冰蜂巢要记得保温，可不能让小蜜蜂冻着了！',
      ],
      accentColor: '#f8e081',
      spriteId: null,
    },
  },
  difficulties: {
    casual: {
      id: 'casual',
      name: '罗德岛摸鱼',
      subtitle: '休闲治愈 · 0.85× 物价',
      description: '物价 0.85×、冰蜂巢寒速 0.65×，关闭篝火衰退与暗灵入侵，纯粹享受桌面像素养蜂与 Ave Mujica 演出。',
      priceMult: 0.85,
      frostMult: 0.65,
      yieldMult: 1.0,
      bonfireEnabled: false,
      bonfireDecays: false,
      invasionsEnabled: false,
      accentColor: '#5ee08a',
    },
    standard: {
      id: 'standard',
      name: '卫戍标准',
      subtitle: '平衡策略 · 1.50× 调价',
      description: '物价 1.50× 遏制后期蜂蜜通胀，标准寒速 1.0×；桌面篝火温和可选（添薪享 20s +15% 温暖增产），无掉魂危机。',
      priceMult: 1.5,
      frostMult: 1.0,
      yieldMult: 1.0,
      bonfireEnabled: true,
      bonfireDecays: false,
      invasionsEnabled: false,
      accentColor: '#f8e081',
    },
    souls: {
      id: 'souls',
      name: '传火受苦',
      subtitle: '魂系硬核 · 2.40× 物价 · ×1.30 勇士收益',
      description: '物价 2.40×、寒速 1.50×、勇士收益 ×1.30！开启传火篝火衰退、原素蜜瓶、暗灵大黄蜂入侵弹反与 90s 跑尸捡魂！',
      priceMult: 2.4,
      frostMult: 1.5,
      yieldMult: 1.3,
      bonfireEnabled: true,
      bonfireDecays: true,
      invasionsEnabled: true,
      accentColor: '#ff5d2b',
    },
  },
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

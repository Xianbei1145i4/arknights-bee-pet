/**
 * Economy Pricing, Difficulty/NG+ Scaling, Resource Transactions & Tech Tree Rules (v2.0 + Soulsborne)
 * Pure TypeScript, zero DOM/Electron dependencies.
 */

import {
  MAX_HIVES,
  type BeeEntity,
  type BeeType,
  type CoreCovenantId,
  type Currencies,
  type DifficultyMode,
  type EquipCrateTier,
  type FlowerType,
  type HiveType,
  type ResourceCost,
  type ShopPricing,
  type TechNodeId,
} from '../shared/types';
import {
  BASE_DRAFT_REFRESH_COST,
  BASE_DRAFT_SLOTS,
  BASE_HIVE_CAP,
  BEE_TYPES,
  COVENANT_STACK_SOFT_CAP,
  EXPANDED_DRAFT_SLOTS,
  FLOWER_TYPES,
  GAME_CATALOG,
  HIVE_TYPES,
  MAX_COVENANT_STACKS,
  MIN_DRAFT_REFRESH_COST,
  NG_PLUS_FROST_ADD_PER_LEVEL,
  NG_PLUS_PRICE_SCALE,
  NG_PLUS_YIELD_SCALE,
  TECH_NODE_MAP,
  WARMER_COST,
} from './catalog';

export function roundTo10(value: number): number {
  return Math.round(value / 10) * 10;
}

export function getDifficultyMultipliers(
  difficulty: DifficultyMode,
  ngPlusLevel: number,
): {
  priceMult: number;
  frostMult: number;
  yieldMult: number;
} {
  const diff = GAME_CATALOG.difficulties[difficulty] ?? GAME_CATALOG.difficulties.standard;
  const ng = Math.max(0, Math.floor(ngPlusLevel));
  return {
    priceMult: diff.priceMult * Math.pow(NG_PLUS_PRICE_SCALE, ng),
    frostMult: diff.frostMult * (1 + NG_PLUS_FROST_ADD_PER_LEVEL * ng),
    yieldMult: diff.yieldMult * Math.pow(NG_PLUS_YIELD_SCALE, ng),
  };
}

/**
 * Covenant stack soft-cap helper (`GAME_DESIGN_V2.md` §1):
 * First 50 stacks count at 100%, stacks 51..100 count at 50% (max effective = 75).
 */
export function getEffectiveStacks(rawStacks: number | undefined): number {
  const clamped = Math.min(MAX_COVENANT_STACKS, Math.max(0, rawStacks ?? 0));
  if (clamped <= COVENANT_STACK_SOFT_CAP) return clamped;
  return COVENANT_STACK_SOFT_CAP + (clamped - COVENANT_STACK_SOFT_CAP) * 0.5;
}

/**
 * v2.1 Early-Game Pacing Ramp (§9.6):
 * Smooths the first 3 skill point purchases on standard/souls (1.0x / 1.15x / 1.30x -> full priceMult).
 */
export function getEarlySkillPointPriceMult(boughtCount: number, fullPriceMult: number): number {
  if (fullPriceMult <= 1.0) return fullPriceMult;
  if (boughtCount <= 0) return Math.min(fullPriceMult, 1.0);
  if (boughtCount === 1) return Math.min(fullPriceMult, 1.15);
  if (boughtCount === 2) return Math.min(fullPriceMult, 1.3);
  return fullPriceMult;
}

/** v2.1 Early-Game Pacing Ramp (§9.6): first 4 recruited bees (totalBees < 6) get 0.75x subsidy (min 1.0x). */
export function getEarlyBeePriceMult(totalBees: number, fullPriceMult: number): number {
  if (totalBees < 6 && fullPriceMult > 1.0) {
    return Math.max(1.0, fullPriceMult * 0.75);
  }
  return fullPriceMult;
}

/** v2.1 Early-Game Pacing Ramp (§9.6): 2nd hive (hiveCount === 1) gets 0.75x subsidy (min 1.0x). */
export function getEarlyHivePriceMult(hiveCount: number, fullPriceMult: number): number {
  if (hiveCount === 1 && fullPriceMult > 1.0) {
    return Math.max(1.0, fullPriceMult * 0.75);
  }
  return fullPriceMult;
}

export function getSkillPointHoneyCost(
  boughtCount: number,
  investorTier3Discount = false,
  priceMult = 1.0,
): number {
  const base = Math.round(50 * Math.pow(1.42, Math.max(0, boughtCount)));
  const discounted = investorTier3Discount ? Math.max(10, Math.round(base * 0.92)) : base;
  return Math.max(10, Math.round(discounted * priceMult));
}

export function getSkillPointIceCost(boughtCount: number, priceMult = 1.0): number {
  const base = Math.round(35 * Math.pow(1.45, Math.max(0, boughtCount)));
  return Math.max(5, Math.round(base * priceMult));
}

export function getBeeRecruitCost(
  beeType: BeeType,
  ownedOfType: number,
  priceMult = 1.0,
): number {
  const base = GAME_CATALOG.bees[beeType].baseCostHoney;
  const raw = Math.round(base * Math.pow(1.12, Math.max(0, ownedOfType)));
  return Math.max(10, Math.round(raw * priceMult));
}

export function getDraftOfferCost(
  beeType: BeeType,
  faction: CoreCovenantId,
  ownedOfType: number,
  priceMult = 1.0,
): number {
  const baseRecruit = getBeeRecruitCost(beeType, ownedOfType, 1.0);
  const raw =
    faction === 'avemujica'
      ? Math.max(135, Math.round(baseRecruit * 1.25))
      : Math.round(baseRecruit * 1.15);
  return Math.max(15, Math.round(raw * priceMult));
}

export function getBeeDismissRefund(
  beeType: BeeType,
  ownedOfTypeBeforeDismiss: number,
  priceMult = 1.0,
): number {
  const lastCost = getBeeRecruitCost(beeType, Math.max(0, ownedOfTypeBeforeDismiss - 1), priceMult);
  return Math.round(lastCost * 0.5);
}

export function scaleResourceCostTo10(base: ResourceCost, mult: number): ResourceCost {
  const out: ResourceCost = {};
  if (base.honey !== undefined) out.honey = roundTo10(base.honey * mult);
  if (base.pollen !== undefined) out.pollen = roundTo10(base.pollen * mult);
  if (base.iceHoney !== undefined) out.iceHoney = roundTo10(base.iceHoney * mult);
  if (base.skillPoints !== undefined) out.skillPoints = Math.round(base.skillPoints * mult);
  return out;
}

export function scaleResourceCostRounded(base: ResourceCost, mult: number): ResourceCost {
  const out: ResourceCost = {};
  if (base.honey !== undefined) out.honey = Math.max(1, Math.round(base.honey * mult));
  if (base.pollen !== undefined) out.pollen = Math.max(1, Math.round(base.pollen * mult));
  if (base.iceHoney !== undefined) out.iceHoney = Math.max(1, Math.round(base.iceHoney * mult));
  if (base.skillPoints !== undefined) out.skillPoints = Math.round(base.skillPoints * mult);
  return out;
}

export function getHiveBuildCost(
  hiveType: HiveType,
  currentHiveCount: number,
  priceMult = 1.0,
): ResourceCost {
  const base = GAME_CATALOG.hives[hiveType].baseCost;
  const mult = Math.pow(1.48, Math.max(0, currentHiveCount - 1)) * priceMult;
  return scaleResourceCostTo10(base, mult);
}

export function getHiveConvertCost(
  hiveType: HiveType,
  currentHiveCount: number,
  priceMult = 1.0,
): ResourceCost {
  const buildCost = getHiveBuildCost(hiveType, currentHiveCount, priceMult);
  return scaleResourceCostTo10(buildCost, 0.65);
}

export function getDraftRefreshCostHoney(
  maxFarsightTier: number,
  maxInvestorTier: number,
  priceMult = 1.0,
): number {
  const farsightDiscount =
    maxFarsightTier >= 3 ? 0.35 : maxFarsightTier === 2 ? 0.2 : maxFarsightTier === 1 ? 0.1 : 0;
  const investorMult = maxInvestorTier >= 2 ? 0.9 : 1.0;
  return Math.max(
    MIN_DRAFT_REFRESH_COST,
    Math.round(BASE_DRAFT_REFRESH_COST * (1 - farsightDiscount) * investorMult * priceMult),
  );
}

export function getEquipCrateCosts(
  cratePullCount: number,
  priceMult = 1.0,
): Record<EquipCrateTier, ResourceCost> {
  const scale = Math.pow(1.18, Math.min(20, Math.max(0, cratePullCount)));
  return {
    standard: { honey: Math.round(140 * scale * priceMult) },
    premium: {
      honey: Math.round(280 * scale * priceMult),
      pollen: Math.round(45 * priceMult),
      iceHoney: Math.round(20 * priceMult),
    },
  };
}

export function getKindleBonfireCost(totalHoneyPerSec: number): ResourceCost {
  return {
    honey: Math.max(60, Math.round(totalHoneyPerSec * 12)),
  };
}

export function getNgPlusCost(ngPlusLevel: number): ResourceCost {
  const ng = Math.max(0, Math.floor(ngPlusLevel));
  return {
    honey: Math.round(10_000 * Math.pow(3, ng)),
    iceHoney: 500 * (ng + 1),
  };
}

export function computeShopPricing(
  bees: BeeEntity[],
  hiveCount: number,
  skillPointsBoughtHoney: number,
  skillPointsBoughtIce: number,
  unlockedTech: ReadonlySet<TechNodeId>,
  v2Opts?: {
    cratePullCount?: number;
    maxFarsightTier?: number;
    maxInvestorTier?: number;
    difficulty?: DifficultyMode;
    ngPlusLevel?: number;
    totalHoneyPerSec?: number;
  },
): ShopPricing {
  const difficulty = v2Opts?.difficulty ?? 'standard';
  const ngPlusLevel = v2Opts?.ngPlusLevel ?? 0;
  const { priceMult, frostMult, yieldMult } = getDifficultyMultipliers(difficulty, ngPlusLevel);

  const beeCounts: Record<BeeType, number> = {
    worker: 0,
    swift: 0,
    steadfast: 0,
    assist: 0,
    precision: 0,
  };
  for (const b of bees) {
    beeCounts[b.type] += 1;
  }

  const earlyBeeMult = getEarlyBeePriceMult(bees.length, priceMult);
  const earlyHiveMult = getEarlyHivePriceMult(hiveCount, priceMult);
  const earlyPointMult = getEarlySkillPointPriceMult(skillPointsBoughtHoney, priceMult);

  const beeCosts = {} as Record<BeeType, number>;
  for (const bt of BEE_TYPES) {
    beeCosts[bt] = getBeeRecruitCost(bt, beeCounts[bt], earlyBeeMult);
  }

  const hiveCosts = {} as Record<HiveType, ResourceCost>;
  const convertHiveCosts = {} as Record<HiveType, ResourceCost>;
  for (const ht of HIVE_TYPES) {
    hiveCosts[ht] = getHiveBuildCost(ht, hiveCount, earlyHiveMult);
    convertHiveCosts[ht] = getHiveConvertCost(ht, hiveCount, priceMult);
  }

  const flowerCosts = {} as Record<FlowerType, ResourceCost>;
  for (const ft of FLOWER_TYPES) {
    flowerCosts[ft] = scaleResourceCostRounded(GAME_CATALOG.flowers[ft].cost, priceMult);
  }

  const maxFarsightTier = v2Opts?.maxFarsightTier ?? 0;
  const maxInvestorTier = v2Opts?.maxInvestorTier ?? 0;
  const cratePullCount = v2Opts?.cratePullCount ?? 0;

  return {
    skillPointHoneyCost: getSkillPointHoneyCost(
      skillPointsBoughtHoney,
      maxInvestorTier >= 3,
      earlyPointMult,
    ),
    skillPointIceCost: getSkillPointIceCost(skillPointsBoughtIce, priceMult),
    skillPointIceUnlocked: unlockedTech.has('unlock_ice_hive'),
    beeCosts,
    hiveCosts,
    convertHiveCosts,
    warmerCost: scaleResourceCostRounded(WARMER_COST, priceMult),
    flowerCosts,
    draftRefreshCostHoney: getDraftRefreshCostHoney(maxFarsightTier, maxInvestorTier, priceMult),
    draftSlotCount: unlockedTech.has('draft_expansion') ? EXPANDED_DRAFT_SLOTS : BASE_DRAFT_SLOTS,
    equipCrateCosts: getEquipCrateCosts(cratePullCount, priceMult),
    equipWorkshopUnlocked: unlockedTech.has('equip_workshop'),
    aveMujicaUnlocked: unlockedTech.has('avemujica_protocol'),
    difficultyPriceMult: priceMult,
    difficultyFrostMult: frostMult,
    difficultyYieldMult: yieldMult,
    kindleBonfireCost: getKindleBonfireCost(v2Opts?.totalHoneyPerSec ?? 0),
    ngPlusCost: getNgPlusCost(ngPlusLevel),
  };
}

export function getHiveCap(unlockedTech: ReadonlySet<TechNodeId>): number {
  if (unlockedTech.has('hive_cap_9')) return MAX_HIVES;
  if (unlockedTech.has('hive_cap_6')) return 6;
  if (unlockedTech.has('hive_cap_4')) return 4;
  return BASE_HIVE_CAP;
}

export function canUnlockTech(
  techId: TechNodeId,
  unlockedTech: ReadonlySet<TechNodeId>,
  skillPoints: number,
): { ok: true } | { ok: false; error: string } {
  const node = TECH_NODE_MAP[techId];
  if (!node) {
    return { ok: false, error: `未知研发节点: ${String(techId)}` };
  }
  if (unlockedTech.has(techId)) {
    return { ok: false, error: `「${node.name}」已解锁` };
  }
  for (const req of node.requiresAll) {
    if (!unlockedTech.has(req)) {
      const reqName = TECH_NODE_MAP[req]?.name ?? req;
      return { ok: false, error: `需先解锁前置节点「${reqName}」` };
    }
  }
  if (node.requiresAny.length > 0 && !node.requiresAny.some((req) => unlockedTech.has(req))) {
    const names = node.requiresAny.map((r) => `「${TECH_NODE_MAP[r]?.name ?? r}」`).join('或');
    return { ok: false, error: `需先解锁前置节点：${names}` };
  }
  if (skillPoints < node.costPoints) {
    return { ok: false, error: `研发点数不足（需要 ${node.costPoints} 点）` };
  }
  return { ok: true };
}

const EPS = 1e-9;

export function canAfford(currencies: Currencies, cost: ResourceCost): boolean {
  if ((cost.honey ?? 0) > currencies.honey + EPS) return false;
  if ((cost.pollen ?? 0) > currencies.pollen + EPS) return false;
  if ((cost.iceHoney ?? 0) > currencies.iceHoney + EPS) return false;
  if ((cost.skillPoints ?? 0) > currencies.skillPoints + EPS) return false;
  return true;
}

export function getMissingResourceError(currencies: Currencies, cost: ResourceCost): string {
  const missing: string[] = [];
  if ((cost.honey ?? 0) > currencies.honey + EPS) {
    missing.push(`蜂蜜 ${Math.ceil(cost.honey! - currencies.honey)}`);
  }
  if ((cost.pollen ?? 0) > currencies.pollen + EPS) {
    missing.push(`花粉 ${Math.ceil(cost.pollen! - currencies.pollen)}`);
  }
  if ((cost.iceHoney ?? 0) > currencies.iceHoney + EPS) {
    missing.push(`冰蜂蜜 ${Math.ceil(cost.iceHoney! - currencies.iceHoney)}`);
  }
  if ((cost.skillPoints ?? 0) > currencies.skillPoints + EPS) {
    missing.push(`研发点数 ${Math.ceil(cost.skillPoints! - currencies.skillPoints)}`);
  }
  return missing.length > 0 ? `资源不足，还缺少：${missing.join('、')}` : '资源不足';
}

export function spendCost(currencies: Currencies, cost: ResourceCost): void {
  if (cost.honey) currencies.honey = Math.max(0, currencies.honey - cost.honey);
  if (cost.pollen) currencies.pollen = Math.max(0, currencies.pollen - cost.pollen);
  if (cost.iceHoney) currencies.iceHoney = Math.max(0, currencies.iceHoney - cost.iceHoney);
  if (cost.skillPoints) {
    currencies.skillPoints = Math.max(0, currencies.skillPoints - cost.skillPoints);
  }
}

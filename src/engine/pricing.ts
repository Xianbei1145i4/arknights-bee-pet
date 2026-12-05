/**
 * Economy Pricing, Resource Transactions & Tech Tree Prerequisite Logic
 * Pure TypeScript, zero DOM/Electron dependencies.
 */

import {
  MAX_HIVES,
  type BeeEntity,
  type BeeType,
  type Currencies,
  type FlowerType,
  type HiveType,
  type ResourceCost,
  type ShopPricing,
  type TechNodeId,
} from '../shared/types';
import {
  BASE_HIVE_CAP,
  BEE_TYPES,
  FLOWER_TYPES,
  GAME_CATALOG,
  HIVE_TYPES,
  TECH_NODE_MAP,
  WARMER_COST,
} from './catalog';

export function roundTo10(value: number): number {
  return Math.round(value / 10) * 10;
}

export function getSkillPointHoneyCost(boughtCount: number): number {
  return Math.round(50 * Math.pow(1.42, Math.max(0, boughtCount)));
}

export function getSkillPointIceCost(boughtCount: number): number {
  return Math.round(35 * Math.pow(1.45, Math.max(0, boughtCount)));
}

export function getBeeRecruitCost(beeType: BeeType, ownedOfType: number): number {
  const base = GAME_CATALOG.bees[beeType].baseCostHoney;
  return Math.round(base * Math.pow(1.12, Math.max(0, ownedOfType)));
}

export function getBeeDismissRefund(beeType: BeeType, ownedOfTypeBeforeDismiss: number): number {
  const lastCost = getBeeRecruitCost(beeType, Math.max(0, ownedOfTypeBeforeDismiss - 1));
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

export function getHiveBuildCost(hiveType: HiveType, currentHiveCount: number): ResourceCost {
  const base = GAME_CATALOG.hives[hiveType].baseCost;
  const mult = Math.pow(1.48, Math.max(0, currentHiveCount - 1));
  return scaleResourceCostTo10(base, mult);
}

export function getHiveConvertCost(hiveType: HiveType, currentHiveCount: number): ResourceCost {
  const buildCost = getHiveBuildCost(hiveType, currentHiveCount);
  return scaleResourceCostTo10(buildCost, 0.65);
}

export function computeShopPricing(
  bees: BeeEntity[],
  hiveCount: number,
  skillPointsBoughtHoney: number,
  skillPointsBoughtIce: number,
  unlockedTech: ReadonlySet<TechNodeId>,
): ShopPricing {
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

  const beeCosts = {} as Record<BeeType, number>;
  for (const bt of BEE_TYPES) {
    beeCosts[bt] = getBeeRecruitCost(bt, beeCounts[bt]);
  }

  const hiveCosts = {} as Record<HiveType, ResourceCost>;
  const convertHiveCosts = {} as Record<HiveType, ResourceCost>;
  for (const ht of HIVE_TYPES) {
    hiveCosts[ht] = getHiveBuildCost(ht, hiveCount);
    convertHiveCosts[ht] = getHiveConvertCost(ht, hiveCount);
  }

  const flowerCosts = {} as Record<FlowerType, ResourceCost>;
  for (const ft of FLOWER_TYPES) {
    flowerCosts[ft] = { ...GAME_CATALOG.flowers[ft].cost };
  }

  return {
    skillPointHoneyCost: getSkillPointHoneyCost(skillPointsBoughtHoney),
    skillPointIceCost: getSkillPointIceCost(skillPointsBoughtIce),
    skillPointIceUnlocked: unlockedTech.has('unlock_ice_hive'),
    beeCosts,
    hiveCosts,
    convertHiveCosts,
    warmerCost: { ...WARMER_COST },
    flowerCosts,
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

/**
 * 4x3 Hive Tactical Grid Adjacency, Synergy Links, Frost Rates & Harvest Yield Formulas
 * Pure TypeScript, strictly implementing `docs/GAME_DESIGN.md` section 8.
 */

import {
  HIVE_COLS,
  HIVE_ROWS,
  HIVE_SLOTS,
  MAX_FLOWERS,
  type BeeComputedStats,
  type BeeEntity,
  type FlowerEntity,
  type FrostState,
  type HiveComputedStats,
  type HiveEntity,
  type SynergyLink,
  type TechNodeId,
} from '../shared/types';
import {
  ASSIST_E2_GLOBAL_HONEY,
  ASSIST_E2_GLOBAL_POLLEN,
  ASSIST_HONEY_AURA,
  ASSIST_HONEY_CAP,
  ASSIST_ICE_HONEY_WEIGHT,
  ASSIST_POLLEN_AURA,
  ASSIST_POLLEN_CAP,
  BASE_ICE_FROST_PER_SEC,
  CHILLED_SPEED_FACTOR,
  CHILL_THRESHOLD,
  ELITE_SPEED_MULT,
  ELITE_YIELD_MULT,
  FARSIGHT_AURA_MULT,
  FLORAL_ABUNDANCE_PER_EXTRA_FLOWER,
  FREEZE_THRESHOLD,
  FROST_COATING_MULT,
  GAME_CATALOG,
  KJERAG_THERMOSTAT_MULT,
  NON_ICE_THAW_PER_SEC,
  OSMANTHUS_ASSIST_BLOOM_MULT,
  PRECISION_CRIT_CHANCE_CAP,
  PRECISION_E1_CRIT_BONUS_POLLEN,
  PRECISION_E2_SHARE_CRIT_CHANCE,
  PRECISION_E2_SHARE_CRIT_MULT,
  STEADFAST_E1_NECTAR_BONUS,
  STEADFAST_E2_THAW_PER_SEC,
  STEADFAST_NEIGHBOR_SHIELD,
  STEADFAST_SHIELD_CAP,
  STEADFAST_SUN_NECTAR_BONUS,
  SWIFT_AURA_CAP,
  SWIFT_E2_GLOBAL_SPEED,
  SWIFT_SPEED_AURA,
  SYNERGY_BOOST_AURA_MULT,
  WARMER_FROST_MULT,
  WORKER_E1_PER_ALLY_BONUS,
  WORKER_E2_NECTAR_BONUS,
  getBeeBaseCritChance,
  getBeeBaseCritMult,
  getBeeSelfFrostResist,
} from './catalog';

export interface GridCoord {
  row: number;
  col: number;
}

export function slotToCoord(slot: number): GridCoord {
  return {
    row: Math.floor(slot / HIVE_COLS),
    col: slot % HIVE_COLS,
  };
}

export function coordToSlot(row: number, col: number): number {
  return row * HIVE_COLS + col;
}

export function isValidSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 0 && slot < HIVE_SLOTS;
}

/** 4 cardinal neighbors (Manhattan distance === 1) in a 4x3 grid. */
export function getCardinalNeighbors(slot: number): number[] {
  if (!isValidSlot(slot)) return [];
  const { row, col } = slotToCoord(slot);
  const result: number[] = [];
  const dirs = [
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, 0],
  ];
  for (const [dr, dc] of dirs) {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && r < HIVE_ROWS && c >= 0 && c < HIVE_COLS) {
      result.push(coordToSlot(r, c));
    }
  }
  return result;
}

/** All 8 surrounding neighbors (Chebyshev distance === 1) in a 4x3 grid. */
export function getEightNeighbors(slot: number): number[] {
  if (!isValidSlot(slot)) return [];
  const { row, col } = slotToCoord(slot);
  const result: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < HIVE_ROWS && c >= 0 && c < HIVE_COLS) {
        result.push(coordToSlot(r, c));
      }
    }
  }
  return result;
}

export function getFrostState(frost: number): FrostState {
  if (frost >= FREEZE_THRESHOLD) return 'frozen';
  if (frost >= CHILL_THRESHOLD) return 'chilled';
  return 'normal';
}

export function getFloralAbundanceBonus(flowerCount: number): number {
  return Math.max(0, Math.min(MAX_FLOWERS, flowerCount) - 1) * FLORAL_ABUNDANCE_PER_EXTRA_FLOWER;
}

/** Affinity targeting weight for a bee in a hive selecting a desktop flower (GAME_DESIGN.md §6). */
export function getFlowerAffinityWeight(
  bee: BeeEntity,
  hive: HiveEntity,
  flower: FlowerEntity,
): number {
  let w = 1.0;
  if (hive.type === 'ice' && flower.type === 'frost') w *= 2.5;
  if (bee.type === 'precision' && flower.type === 'clover') w *= 2.2;
  if (bee.type === 'steadfast' && flower.type === 'sun') w *= 2.0;
  if (bee.type === 'assist' && flower.type === 'osmanthus') w *= 2.2;
  return w;
}

export function pickWeightedFlower(
  bee: BeeEntity,
  hive: HiveEntity,
  flowers: FlowerEntity[],
  rng: () => number,
): FlowerEntity | null {
  if (flowers.length === 0) return null;
  let totalWeight = 0;
  const weights: number[] = [];
  for (const flower of flowers) {
    const w = getFlowerAffinityWeight(bee, hive, flower);
    weights.push(w);
    totalWeight += w;
  }
  let roll = rng() * totalWeight;
  for (let i = 0; i < flowers.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return flowers[i];
  }
  return flowers[flowers.length - 1];
}

export interface HarvestYield {
  honey: number;
  pollen: number;
  iceHoney: number;
  tripCritChance: number;
  isCrit: boolean;
}

/**
 * Compute exact single-harvest yield for one completed trip (GAME_DESIGN.md §8.3).
 * Pass `rollCrit` as `'expected'` to compute exact mathematical expectation for UI/offline rates,
 * or pass `rng` to roll an actual harvest trip.
 */
export function computeTripYield(params: {
  bee: BeeEntity;
  hive: HiveEntity;
  hiveBeeCount: number;
  beeStats: BeeComputedStats;
  flower: FlowerEntity | null;
  flowerCount: number;
  unlockedTech: ReadonlySet<TechNodeId>;
  hiveBloomActive: boolean;
  mode: { kind: 'roll'; rng: () => number } | { kind: 'expected' };
}): HarvestYield {
  const { bee, hive, hiveBeeCount, beeStats, flower, flowerCount, unlockedTech, hiveBloomActive, mode } =
    params;

  const beeEntry = GAME_CATALOG.bees[bee.type];
  const hiveEntry = GAME_CATALOG.hives[hive.type];
  const flowerEntry = flower ? GAME_CATALOG.flowers[flower.type] : null;

  const floralAbundance = 1 + getFloralAbundanceBonus(flowerCount);
  const eliteYieldMult = ELITE_YIELD_MULT[bee.elite];
  const workerCollab =
    bee.type === 'worker' && bee.elite >= 1
      ? 1 + Math.max(0, hiveBeeCount - 1) * WORKER_E1_PER_ALLY_BONUS
      : 1.0;
  const steadfastBonus =
    (bee.type === 'steadfast' && bee.elite >= 1 ? STEADFAST_E1_NECTAR_BONUS : 1.0) *
    (bee.type === 'steadfast' && flower?.type === 'sun' ? STEADFAST_SUN_NECTAR_BONUS : 1.0);
  const workerE2Bonus = bee.type === 'worker' && bee.elite >= 2 ? WORKER_E2_NECTAR_BONUS : 1.0;

  const globalTechHoney =
    (unlockedTech.has('hive_cap_6') ? 1.1 : 1.0) * (unlockedTech.has('hive_cap_9') ? 1.15 : 1.0);
  const globalTechOther = unlockedTech.has('hive_cap_9') ? 1.15 : 1.0;
  const bloomMult = hiveBloomActive ? OSMANTHUS_ASSIST_BLOOM_MULT : 1.0;

  const flowerNectarMult = flowerEntry ? flowerEntry.nectarMult : 1.0;
  const flowerPollenMult = flowerEntry ? flowerEntry.pollenMult : 1.0;
  const flowerCritBonus = flowerEntry ? flowerEntry.critBonus : 0;
  const flowerIceBonus = flowerEntry ? flowerEntry.iceHoneyBonus : 0;

  const tripCritChance = Math.min(PRECISION_CRIT_CHANCE_CAP, beeStats.critChance + flowerCritBonus);

  let isCrit = false;
  let critFactor = 1.0;
  let extraCritPollen = 0;

  if (mode.kind === 'roll') {
    isCrit = mode.rng() < tripCritChance;
    critFactor = isCrit ? beeStats.critMult : 1.0;
    extraCritPollen =
      bee.type === 'precision' && bee.elite >= 1 && isCrit ? PRECISION_E1_CRIT_BONUS_POLLEN : 0;
  } else {
    critFactor = 1 + tripCritChance * (beeStats.critMult - 1);
    extraCritPollen =
      bee.type === 'precision' && bee.elite >= 1
        ? tripCritChance * PRECISION_E1_CRIT_BONUS_POLLEN
        : 0;
  }

  const nectar =
    beeEntry.baseNectar *
    eliteYieldMult *
    flowerNectarMult *
    floralAbundance *
    workerCollab *
    steadfastBonus *
    workerE2Bonus;

  const honey =
    nectar *
    hiveEntry.honeyMult *
    (1 + beeStats.assistHoneyBuff) *
    globalTechHoney *
    bloomMult *
    critFactor;

  const pollen =
    beeEntry.basePollen *
      eliteYieldMult *
      flowerPollenMult *
      floralAbundance *
      workerCollab *
      hiveEntry.pollenMult *
      (1 + beeStats.assistPollenBuff) *
      globalTechOther *
      bloomMult *
      critFactor +
    extraCritPollen;

  const iceHoney =
    hive.type === 'ice'
      ? nectar *
        hiveEntry.iceHoneyRatio *
        (1 + flowerIceBonus) *
        (1 + beeStats.assistHoneyBuff * ASSIST_ICE_HONEY_WEIGHT) *
        globalTechOther *
        bloomMult *
        critFactor
      : 0;

  return { honey, pollen, iceHoney, tripCritChance, isCrit };
}

export interface ComputedWorld {
  computedHives: Record<string, HiveComputedStats>;
  computedBees: Record<string, BeeComputedStats>;
  rates: {
    honeyPerSec: number;
    pollenPerSec: number;
    iceHoneyPerSec: number;
  };
  /** Internal raw frost rate ignoring warmImmunitySec (used for offline progress calculations). */
  rawIceFrostRateByBee: Record<string, number>;
}

export function computeWorldStats(
  hives: HiveEntity[],
  bees: BeeEntity[],
  flowers: FlowerEntity[],
  unlockedTech: ReadonlySet<TechNodeId>,
  hiveBloomTimers?: ReadonlyMap<string, number>,
): ComputedWorld {
  const computedHives: Record<string, HiveComputedStats> = {};
  const computedBees: Record<string, BeeComputedStats> = {};
  const rawIceFrostRateByBee: Record<string, number> = {};

  let totalHoneyPerSec = 0;
  let totalPollenPerSec = 0;
  let totalIceHoneyPerSec = 0;

  const techSynergyMult = unlockedTech.has('synergy_boost') ? SYNERGY_BOOST_AURA_MULT : 1.0;
  const techFrostMult =
    (unlockedTech.has('frost_coating') ? FROST_COATING_MULT : 1.0) *
    (unlockedTech.has('kjerag_thermostat') ? KJERAG_THERMOSTAT_MULT : 1.0);

  // Group deployed bees by hiveId
  const beesByHive = new Map<string, BeeEntity[]>();
  const benchBees: BeeEntity[] = [];
  for (const bee of bees) {
    if (bee.hiveId !== null && bee.slotIndex !== null && isValidSlot(bee.slotIndex)) {
      let arr = beesByHive.get(bee.hiveId);
      if (!arr) {
        arr = [];
        beesByHive.set(bee.hiveId, arr);
      }
      arr.push(bee);
    } else {
      benchBees.push(bee);
    }
  }

  for (const hive of hives) {
    const hiveBees = beesByHive.get(hive.id) ?? [];
    const slotMap = new Map<number, BeeEntity>();
    for (const bee of hiveBees) {
      if (bee.slotIndex !== null) {
        slotMap.set(bee.slotIndex, bee);
      }
    }

    const swiftCount = hiveBees.filter((b) => b.type === 'swift').length;
    const swiftTier3Active = swiftCount >= 3;
    const auraMult =
      (hive.type === 'farsight' ? FARSIGHT_AURA_MULT : 1.0) * techSynergyMult;

    let activeE2SwiftCount = 0;
    let activeE2AssistCount = 0;
    for (const bee of hiveBees) {
      if (bee.frost >= FREEZE_THRESHOLD) continue;
      if (bee.type === 'swift' && bee.elite >= 2) activeE2SwiftCount += 1;
      if (bee.type === 'assist' && bee.elite >= 2) activeE2AssistCount += 1;
    }

    const rawSwiftAura = new Float64Array(HIVE_SLOTS);
    const rawAssistHoney = new Float64Array(HIVE_SLOTS);
    const rawAssistPollen = new Float64Array(HIVE_SLOTS);
    const rawPrecisionCritChance = new Float64Array(HIVE_SLOTS);
    const rawPrecisionCritMult = new Float64Array(HIVE_SLOTS);
    const rawSteadfastShield = new Float64Array(HIVE_SLOTS);
    const e2SteadfastThaw = new Float64Array(HIVE_SLOTS);
    const synergyLinks: SynergyLink[] = [];

    // Iterate slots 0..11 in deterministic order
    for (let fromSlot = 0; fromSlot < HIVE_SLOTS; fromSlot++) {
      const source = slotMap.get(fromSlot);
      if (!source || source.frost >= FREEZE_THRESHOLD) continue;

      if (source.type === 'swift') {
        const neighbors = swiftTier3Active
          ? getEightNeighbors(fromSlot)
          : getCardinalNeighbors(fromSlot);
        const speedVal = SWIFT_SPEED_AURA[source.elite] * auraMult;
        for (const toSlot of neighbors) {
          rawSwiftAura[toSlot] += speedVal;
          if (slotMap.has(toSlot)) {
            synergyLinks.push({ fromSlot, toSlot, kind: 'swift', value: speedVal });
          }
        }
      } else if (source.type === 'assist') {
        const neighbors =
          source.elite >= 1 ? getEightNeighbors(fromSlot) : getCardinalNeighbors(fromSlot);
        const honeyVal = ASSIST_HONEY_AURA[source.elite] * auraMult;
        const pollenVal = ASSIST_POLLEN_AURA[source.elite] * auraMult;
        for (const toSlot of neighbors) {
          rawAssistHoney[toSlot] += honeyVal;
          rawAssistPollen[toSlot] += pollenVal;
          if (slotMap.has(toSlot)) {
            synergyLinks.push({ fromSlot, toSlot, kind: 'assist', value: honeyVal });
          }
        }
      } else if (source.type === 'steadfast') {
        const neighbors =
          source.elite >= 2 ? getEightNeighbors(fromSlot) : getCardinalNeighbors(fromSlot);
        const shieldVal = STEADFAST_NEIGHBOR_SHIELD[source.elite] * auraMult;
        for (const toSlot of neighbors) {
          rawSteadfastShield[toSlot] += shieldVal;
          if (source.elite >= 2) {
            e2SteadfastThaw[toSlot] += STEADFAST_E2_THAW_PER_SEC;
          }
          if (slotMap.has(toSlot)) {
            synergyLinks.push({ fromSlot, toSlot, kind: 'steadfast', value: -shieldVal });
          }
        }
      } else if (source.type === 'precision' && source.elite >= 2) {
        const neighbors = getCardinalNeighbors(fromSlot);
        const critChanceVal = PRECISION_E2_SHARE_CRIT_CHANCE * auraMult;
        const critMultVal = PRECISION_E2_SHARE_CRIT_MULT * auraMult;
        for (const toSlot of neighbors) {
          rawPrecisionCritChance[toSlot] += critChanceVal;
          rawPrecisionCritMult[toSlot] += critMultVal;
          if (slotMap.has(toSlot)) {
            synergyLinks.push({ fromSlot, toSlot, kind: 'precision', value: critChanceVal });
          }
        }
      }
    }

    const warmerMult = hive.hasWarmer && hive.warmerOn ? WARMER_FROST_MULT : 1.0;
    const hiveBloomActive = (hiveBloomTimers?.get(hive.id) ?? 0) > 0;

    let hiveHoneyPerSec = 0;
    let hivePollenPerSec = 0;
    let hiveIceHoneyPerSec = 0;
    let frozenCount = 0;
    let chilledCount = 0;

    for (const bee of hiveBees) {
      const slot = bee.slotIndex!;
      const beeEntry = GAME_CATALOG.bees[bee.type];
      const frostState = getFrostState(bee.frost);
      if (frostState === 'frozen') frozenCount += 1;
      else if (frostState === 'chilled') chilledCount += 1;

      const swiftAura = Math.min(SWIFT_AURA_CAP, rawSwiftAura[slot]);
      const swiftGlobal = activeE2SwiftCount * SWIFT_E2_GLOBAL_SPEED;
      const chillFactor =
        frostState === 'frozen' ? 0 : frostState === 'chilled' ? CHILLED_SPEED_FACTOR : 1.0;

      const effectiveSpeedMult =
        ELITE_SPEED_MULT[bee.elite] * (1 + swiftAura + swiftGlobal) * chillFactor;
      const effectiveCycleSec =
        effectiveSpeedMult > 0 ? beeEntry.baseCycleSec / effectiveSpeedMult : Infinity;

      const assistHoneyBuff = Math.min(
        ASSIST_HONEY_CAP,
        rawAssistHoney[slot] + activeE2AssistCount * ASSIST_E2_GLOBAL_HONEY,
      );
      const assistPollenBuff = Math.min(
        ASSIST_POLLEN_CAP,
        rawAssistPollen[slot] + activeE2AssistCount * ASSIST_E2_GLOBAL_POLLEN,
      );

      const critChance = Math.min(
        PRECISION_CRIT_CHANCE_CAP,
        getBeeBaseCritChance(bee.type, bee.elite) + rawPrecisionCritChance[slot],
      );
      const critMult = getBeeBaseCritMult(bee.type, bee.elite) + rawPrecisionCritMult[slot];

      let netFrostPerSec = 0;
      if (hive.type === 'ice') {
        const selfResist = getBeeSelfFrostResist(bee.type, bee.elite);
        const neighborShield = Math.min(STEADFAST_SHIELD_CAP, rawSteadfastShield[slot]);
        const thaw = e2SteadfastThaw[slot];
        const rawNetFrost =
          BASE_ICE_FROST_PER_SEC *
            (1 - selfResist) *
            (1 - neighborShield) *
            warmerMult *
            techFrostMult -
          thaw;
        rawIceFrostRateByBee[bee.id] = rawNetFrost;
        netFrostPerSec = bee.warmImmunitySec > 0 ? Math.min(0, -thaw) : rawNetFrost;
      } else {
        rawIceFrostRateByBee[bee.id] = -NON_ICE_THAW_PER_SEC;
        netFrostPerSec = bee.frost > 0 ? -NON_ICE_THAW_PER_SEC : 0;
      }

      const preliminaryStats: BeeComputedStats = {
        beeId: bee.id,
        frostState,
        effectiveSpeedMult,
        effectiveCycleSec,
        swiftAura,
        assistHoneyBuff,
        assistPollenBuff,
        critChance,
        critMult,
        netFrostPerSec,
        estHoneyPerSec: 0,
        estPollenPerSec: 0,
        estIceHoneyPerSec: 0,
      };

      if (Number.isFinite(effectiveCycleSec) && effectiveCycleSec > 0) {
        if (flowers.length === 0) {
          const y = computeTripYield({
            bee,
            hive,
            hiveBeeCount: hiveBees.length,
            beeStats: preliminaryStats,
            flower: null,
            flowerCount: 0,
            unlockedTech,
            hiveBloomActive,
            mode: { kind: 'expected' },
          });
          preliminaryStats.estHoneyPerSec = y.honey / effectiveCycleSec;
          preliminaryStats.estPollenPerSec = y.pollen / effectiveCycleSec;
          preliminaryStats.estIceHoneyPerSec = y.iceHoney / effectiveCycleSec;
        } else {
          let totalW = 0;
          let expHoney = 0;
          let expPollen = 0;
          let expIceHoney = 0;
          for (const flower of flowers) {
            const w = getFlowerAffinityWeight(bee, hive, flower);
            const y = computeTripYield({
              bee,
              hive,
              hiveBeeCount: hiveBees.length,
              beeStats: preliminaryStats,
              flower,
              flowerCount: flowers.length,
              unlockedTech,
              hiveBloomActive,
              mode: { kind: 'expected' },
            });
            totalW += w;
            expHoney += w * y.honey;
            expPollen += w * y.pollen;
            expIceHoney += w * y.iceHoney;
          }
          if (totalW > 0) {
            preliminaryStats.estHoneyPerSec = expHoney / totalW / effectiveCycleSec;
            preliminaryStats.estPollenPerSec = expPollen / totalW / effectiveCycleSec;
            preliminaryStats.estIceHoneyPerSec = expIceHoney / totalW / effectiveCycleSec;
          }
        }
      }

      computedBees[bee.id] = preliminaryStats;
      hiveHoneyPerSec += preliminaryStats.estHoneyPerSec;
      hivePollenPerSec += preliminaryStats.estPollenPerSec;
      hiveIceHoneyPerSec += preliminaryStats.estIceHoneyPerSec;
    }

    computedHives[hive.id] = {
      hiveId: hive.id,
      beeCount: hiveBees.length,
      swiftCount,
      swiftTier3Active,
      frozenCount,
      chilledCount,
      estHoneyPerSec: hiveHoneyPerSec,
      estPollenPerSec: hivePollenPerSec,
      estIceHoneyPerSec: hiveIceHoneyPerSec,
      synergyLinks,
    };

    totalHoneyPerSec += hiveHoneyPerSec;
    totalPollenPerSec += hivePollenPerSec;
    totalIceHoneyPerSec += hiveIceHoneyPerSec;
  }

  // Reserve bench bees (unassigned)
  for (const bee of benchBees) {
    const beeEntry = GAME_CATALOG.bees[bee.type];
    const frostState = getFrostState(bee.frost);
    const baseSpeed = ELITE_SPEED_MULT[bee.elite];
    rawIceFrostRateByBee[bee.id] = -NON_ICE_THAW_PER_SEC;
    computedBees[bee.id] = {
      beeId: bee.id,
      frostState,
      effectiveSpeedMult: baseSpeed,
      effectiveCycleSec: beeEntry.baseCycleSec / baseSpeed,
      swiftAura: 0,
      assistHoneyBuff: 0,
      assistPollenBuff: 0,
      critChance: getBeeBaseCritChance(bee.type, bee.elite),
      critMult: getBeeBaseCritMult(bee.type, bee.elite),
      netFrostPerSec: bee.frost > 0 ? -NON_ICE_THAW_PER_SEC : 0,
      estHoneyPerSec: 0,
      estPollenPerSec: 0,
      estIceHoneyPerSec: 0,
    };
  }

  return {
    computedHives,
    computedBees,
    rates: {
      honeyPerSec: totalHoneyPerSec,
      pollenPerSec: totalPollenPerSec,
      iceHoneyPerSec: totalIceHoneyPerSec,
    },
    rawIceFrostRateByBee,
  };
}

/**
 * 4x3 Hive Tactical Grid Adjacency, Core/Sub Covenants, Equipment, FEVER, Frost & Harvest Yield Solver (v2.0)
 * Pure TypeScript, strictly implementing `docs/GAME_DESIGN.md` §8 and `docs/GAME_DESIGN_V2.md` §1-3.
 */

import {
  HIVE_COLS,
  HIVE_ROWS,
  HIVE_SLOTS,
  MAX_FLOWERS,
  type ActiveCoreCovenantStatus,
  type ActiveSubCovenantStatus,
  type BeeComputedStats,
  type BeeEntity,
  type BeeVisualAura,
  type CoreCovenantId,
  type EquipInstance,
  type FlowerEntity,
  type FrostState,
  type HiveComputedStats,
  type HiveEntity,
  type SoulsState,
  type SubCovenantId,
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
  BONFIRE_ASH_FROST_PER_SEC,
  BONFIRE_ASH_HONEY_MULT,
  BONFIRE_GENTLE_THAW_PER_SEC,
  BONFIRE_LIT_THAW_PER_SEC,
  BONFIRE_WARM_THRESHOLD,
  BONFIRE_WARM_YIELD_MULT,
  CARLTON_FROST_TRANSFER_RATIO,
  CHILLED_SPEED_FACTOR,
  CHILL_THRESHOLD,
  CORE_COVENANT_IDS,
  ELITE_SPEED_MULT,
  ELITE_YIELD_MULT,
  ESTUS_HASTE_SPEED_ADD,
  FARSIGHT_AURA_MULT,
  FEVER_TIER1_MULT,
  FEVER_TIER2_MULT,
  FLORAL_ABUNDANCE_PER_EXTRA_FLOWER,
  FREEZE_THRESHOLD,
  FROST_COATING_MULT,
  GAME_CATALOG,
  INVADER_FROST_PRESSURE_PER_SEC,
  KJERAG_THERMOSTAT_MULT,
  NECTAR_TREAT_MAX_ATTRACTED,
  NECTAR_TREAT_SPEED_ADD,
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
  SUB_COVENANT_IDS,
  SWIFT_AURA_CAP,
  SWIFT_E2_GLOBAL_SPEED,
  SWIFT_SPEED_AURA,
  SYNERGY_BOOST_AURA_MULT,
  TERRA_CORE_FACTIONS,
  WARMER_FROST_MULT,
  WORKER_E1_PER_ALLY_BONUS,
  WORKER_E2_NECTAR_BONUS,
  getBeeBaseCritChance,
  getBeeBaseCritMult,
  getBeeSelfFrostResist,
} from './catalog';
import {
  computeBeeEquipAggregation,
  createEmptyEquipBonuses,
  getGrantedFactionsFromEquips,
  getMaxEquipSlots,
  type BeeEquipAggregation,
} from './equipment';
import { getDifficultyMultipliers, getEffectiveStacks } from './pricing';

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

export function getBeeEffectiveSubTraits(bee: BeeEntity): SubCovenantId[] {
  const out: SubCovenantId[] = [];
  if (
    bee.type === 'swift' ||
    bee.type === 'steadfast' ||
    bee.type === 'assist' ||
    bee.type === 'precision'
  ) {
    out.push(bee.type);
  }
  if (bee.subTrait && !out.includes(bee.subTrait)) {
    out.push(bee.subTrait);
  }
  return out;
}

export interface AegirSharedBonuses {
  speedAdd: number;
  assistHoneyAdd: number;
  assistPollenAdd: number;
  equipHoneyDelta: number;
  equipPollenDelta: number;
  equipIceDelta: number;
  critChanceAdd: number;
  critMultAdd: number;
}

const ZERO_AEGIR_SHARE: AegirSharedBonuses = {
  speedAdd: 0,
  assistHoneyAdd: 0,
  assistPollenAdd: 0,
  equipHoneyDelta: 0,
  equipPollenDelta: 0,
  equipIceDelta: 0,
  critChanceAdd: 0,
  critMultAdd: 0,
};

export interface SoulsYieldModifiers {
  difficultyYieldMult: number;
  bonfireHoneyMult: number;
  bonfireIceMult: number;
}

const DEFAULT_SOULS_YIELD_MODS: SoulsYieldModifiers = {
  difficultyYieldMult: 1.0,
  bonfireHoneyMult: 1.0,
  bonfireIceMult: 1.0,
};

export interface ComputedHiveMeta {
  coreCounts: Record<CoreCovenantId, number>;
  coreTiers: Record<CoreCovenantId, 0 | 1 | 2>;
  subCounts: Record<SubCovenantId, number>;
  subTiers: Record<SubCovenantId, 0 | 1 | 2 | 3>;
  feverActive: boolean;
  feverTier: 0 | 1 | 2;
  hasOblivionis: boolean;
  hasDoloris: boolean;
  osmanthusCount: number;
  e2VictoriaCount: number;
  beeEquipAgg: Record<string, BeeEquipAggregation>;
  isSolitaryByBee: Record<string, boolean>;
  aegirShareByBee: Record<string, AegirSharedBonuses>;
  soulsYieldMods: SoulsYieldModifiers;
}

export interface HarvestYield {
  honey: number;
  pollen: number;
  iceHoney: number;
  tripCritChance: number;
  isCrit: boolean;
}

/**
 * Compute exact single-harvest yield for one completed trip (v1 §8.3 + v2 §1-3).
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
  hiveMeta?: ComputedHiveMeta;
  mode: { kind: 'roll'; rng: () => number } | { kind: 'expected' };
}): HarvestYield {
  const {
    bee,
    hive,
    hiveBeeCount,
    beeStats,
    flower,
    flowerCount,
    unlockedTech,
    hiveBloomActive,
    hiveMeta,
    mode,
  } = params;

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

  // v2.0 modifiers (all default to 1.0 / 0 when inactive!)
  const isMortis = bee.aveMujicaMember === 'mortis';
  const mortisBaseMult = isMortis ? 1.35 : 1.0;

  const eq = beeStats.equipBonuses;
  const aegirShare = hiveMeta?.aegirShareByBee[bee.id] ?? ZERO_AEGIR_SHARE;
  const effFactions = beeStats.effectiveFactions;
  const effSubTraits = beeStats.effectiveSubTraits;

  const coreCounts = hiveMeta?.coreCounts;
  const coreTiers = hiveMeta?.coreTiers;
  const subCounts = hiveMeta?.subCounts;
  const subTiers = hiveMeta?.subTiers;
  const stacks = hive.covenantStacks ?? {};

  // Rhodes baseline escort: +3% all yield per Rhodes bee in hive
  const rhodesCount = coreCounts?.rhodes ?? 0;
  const rhodesMult = rhodesCount > 0 ? 1 + rhodesCount * 0.03 : 1.0;

  // Steadfast (3) sub-covenant: +10% nectar hive-wide
  const steadfastSub3Nectar = (subCounts?.steadfast ?? 0) >= 3 ? 1.1 : 1.0;

  // Kjerag (3/6)
  const kjeragTier = coreTiers?.kjerag ?? 0;
  const kjeragStackBonus = 1 + getEffectiveStacks(stacks.kjerag) * 0.015;
  const kjeragIceBase =
    kjeragTier >= 2 ? 2.4 * kjeragStackBonus : kjeragTier === 1 ? 1.75 * kjeragStackBonus : 1.0;
  const kjeragFrostIce = kjeragTier >= 2 ? 1 + bee.frost * 0.012 : 1.0;
  const kjeragFrostHoney = kjeragTier >= 2 ? 1 + bee.frost * 0.006 : 1.0;

  // Victoria (3) equipped count bonus for Victoria bees
  const victoriaTier = coreTiers?.victoria ?? 0;
  const equippedCount = hiveMeta?.beeEquipAgg[bee.id]?.equippedCount ?? bee.equipIds.length;
  const hasVictoria = effFactions.includes('victoria');
  const victoriaHoney =
    hasVictoria && victoriaTier >= 1 ? 1 + equippedCount * 0.25 : 1.0;
  const victoriaPollen =
    hasVictoria && victoriaTier >= 1 ? 1 + equippedCount * 0.15 : 1.0;

  // Yan (3/6) stacks + Osmanthus resonance
  const yanTier = coreTiers?.yan ?? 0;
  const yanEffStacks = getEffectiveStacks(stacks.yan);
  const yanHoney =
    yanTier >= 2
      ? 1 + yanEffStacks * 0.04
      : yanTier === 1
        ? 1 + yanEffStacks * 0.02
        : 1.0;
  const osmanthusCapped = Math.min(4, hiveMeta?.osmanthusCount ?? 0);
  const yanOsmanthusAll = yanTier >= 2 ? 1 + osmanthusCapped * 0.1 : 1.0;
  const yanOsmanthusPollen = yanTier >= 2 ? 1 + osmanthusCapped * 0.15 : 1.0;

  // Ave Mujica (2/5) + FEVER TIME
  const aveTier = coreTiers?.avemujica ?? 0;
  const aveBaseMult = aveTier >= 1 ? 1.25 : 1.0;
  const feverActive = hiveMeta?.feverActive ?? false;
  const feverTier = hiveMeta?.feverTier ?? 0;
  const feverAllMult = feverActive
    ? feverTier >= 2
      ? FEVER_TIER2_MULT
      : FEVER_TIER1_MULT
    : 1.0;
  const oblivionisFeverHoney =
    feverActive && feverTier >= 2 && hiveMeta?.hasOblivionis ? 1.15 : 1.0;

  // Sub-covenant yields
  const assistSub3Pollen = (subCounts?.assist ?? 0) >= 3 ? 1.2 : 1.0;
  const farsightSub3Honey = (subTiers?.farsight ?? 0) >= 3 ? 1.15 : 1.0;

  const assaultTier = subTiers?.assault ?? 0;
  const assaultStacks = bee.assaultStacks ?? 0;
  const assaultHoney =
    effSubTraits.includes('assault') && assaultTier >= 2
      ? 1 + assaultStacks * (assaultTier >= 3 ? 0.04 : 0.02)
      : 1.0;

  const solitaryTier = subTiers?.solitary ?? 0;
  const isSolitary = hiveMeta?.isSolitaryByBee[bee.id] ?? false;
  const solitaryAll =
    effSubTraits.includes('solitary') && isSolitary && solitaryTier >= 1
      ? solitaryTier >= 3
        ? 2.5
        : solitaryTier === 2
          ? 2.0
          : 1.65
      : 1.0;

  const arcaneTier = subTiers?.arcane ?? 0;
  const arcanePollen =
    effSubTraits.includes('arcane') && arcaneTier >= 1
      ? arcaneTier >= 3
        ? 1.75
        : arcaneTier === 2
          ? 1.45
          : 1.25
      : 1.0;

  const indomitableTier = subTiers?.indomitable ?? 0;
  let indomitableHoney = 1.0;
  let indomitableIce = 1.0;
  if (effSubTraits.includes('indomitable') && indomitableTier >= 1) {
    if (indomitableTier === 1) {
      indomitableHoney = bee.frost >= CHILL_THRESHOLD ? 1.3 : 1.0;
    } else if (indomitableTier === 2) {
      indomitableHoney = 1 + bee.frost * 0.009;
      indomitableIce = 1 + bee.frost * 0.009;
    } else {
      const bonus = Math.max(0.35, bee.frost * 0.009);
      indomitableHoney = 1 + bonus;
      indomitableIce = 1 + bonus;
    }
  }

  // Equipment + Aegir shared multipliers
  const equipHoneyMult = eq.nectarMult + aegirShare.equipHoneyDelta;
  const equipPollenMult = eq.pollenMult + aegirShare.equipPollenDelta;
  const equipIceMult = eq.iceHoneyMult + aegirShare.equipIceDelta;

  const nectar =
    (beeEntry.baseNectar + eq.nectarFlatAdd) *
    mortisBaseMult *
    eliteYieldMult *
    flowerNectarMult *
    floralAbundance *
    workerCollab *
    steadfastBonus *
    workerE2Bonus *
    steadfastSub3Nectar;

  const soulsMods = hiveMeta?.soulsYieldMods ?? DEFAULT_SOULS_YIELD_MODS;
  const sharedAllMult =
    rhodesMult * yanOsmanthusAll * feverAllMult * solitaryAll * soulsMods.difficultyYieldMult;

  const honey =
    nectar *
    hiveEntry.honeyMult *
    (1 + beeStats.assistHoneyBuff) *
    globalTechHoney *
    bloomMult *
    sharedAllMult *
    soulsMods.bonfireHoneyMult *
    kjeragFrostHoney *
    victoriaHoney *
    yanHoney *
    aveBaseMult *
    oblivionisFeverHoney *
    farsightSub3Honey *
    assaultHoney *
    indomitableHoney *
    equipHoneyMult *
    critFactor;

  const pollen =
    beeEntry.basePollen *
      mortisBaseMult *
      eliteYieldMult *
      flowerPollenMult *
      floralAbundance *
      workerCollab *
      hiveEntry.pollenMult *
      (1 + beeStats.assistPollenBuff) *
      globalTechOther *
      bloomMult *
      sharedAllMult *
      victoriaPollen *
      yanOsmanthusPollen *
      aveBaseMult *
      assistSub3Pollen *
      arcanePollen *
      equipPollenMult *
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
        sharedAllMult *
        soulsMods.bonfireIceMult *
        kjeragIceBase *
        kjeragFrostIce *
        indomitableIce *
        equipIceMult *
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
  /** v2.1 Carlton Doll frost transfer rate into `bee.carltonCharge` (90% of Ice Hive frost buildup). */
  carltonFrostTransferByBee: Record<string, number>;
  hiveMeta: Record<string, ComputedHiveMeta>;
  maxFarsightTier: number;
  maxInvestorTier: number;
}

export function computeWorldStats(
  hives: HiveEntity[],
  bees: BeeEntity[],
  flowers: FlowerEntity[],
  unlockedTech: ReadonlySet<TechNodeId>,
  equipInventory: EquipInstance[] = [],
  now = Date.now(),
  hiveBloomTimers?: ReadonlyMap<string, number>,
  hiveFeverTiers?: ReadonlyMap<string, 1 | 2>,
  souls?: SoulsState,
  nectarTreatActive = false,
): ComputedWorld {
  const computedHives: Record<string, HiveComputedStats> = {};
  const computedBees: Record<string, BeeComputedStats> = {};
  const rawIceFrostRateByBee: Record<string, number> = {};
  const carltonFrostTransferByBee: Record<string, number> = {};
  const hiveMetaMap: Record<string, ComputedHiveMeta> = {};

  let totalHoneyPerSec = 0;
  let totalPollenPerSec = 0;
  let totalIceHoneyPerSec = 0;
  let maxFarsightTier = 0;
  let maxInvestorTier = 0;
  let treatAttractedCount = 0;

  // Difficulty, NG+, Bonfire & Estus global modifiers
  const diffMode = souls?.difficulty ?? 'standard';
  const ngLevel = souls?.ngPlusLevel ?? 0;
  const { frostMult: diffFrostMult, yieldMult: diffYieldMult } = getDifficultyMultipliers(
    diffMode,
    ngLevel,
  );
  const estusHasteActive = souls ? souls.estusHasteUntil > now : false;
  const bonfireLitActive = souls ? souls.bonfireLitUntil > now : false;
  const bonfireFuel = souls?.bonfireFuel ?? 100;

  let bonfireHoneyMult = 1.0;
  let bonfireIceMult = 1.0;
  let bonfireIceFrostDelta = 0;
  let bonfireAshNonIceFrost = 0;

  if (diffMode === 'souls') {
    if (bonfireLitActive) {
      bonfireHoneyMult = BONFIRE_WARM_YIELD_MULT;
      bonfireIceMult = BONFIRE_WARM_YIELD_MULT;
      bonfireIceFrostDelta = -BONFIRE_LIT_THAW_PER_SEC;
    } else if (bonfireFuel > 0) {
      bonfireIceFrostDelta = -BONFIRE_GENTLE_THAW_PER_SEC;
      if (bonfireFuel >= BONFIRE_WARM_THRESHOLD) {
        bonfireHoneyMult = BONFIRE_WARM_YIELD_MULT;
        bonfireIceMult = BONFIRE_WARM_YIELD_MULT;
      }
    } else {
      bonfireHoneyMult = BONFIRE_ASH_HONEY_MULT;
      bonfireIceFrostDelta = BONFIRE_ASH_FROST_PER_SEC;
      bonfireAshNonIceFrost = BONFIRE_ASH_FROST_PER_SEC;
    }
  } else if (diffMode === 'standard' && bonfireLitActive) {
    bonfireHoneyMult = BONFIRE_WARM_YIELD_MULT;
    bonfireIceMult = BONFIRE_WARM_YIELD_MULT;
    bonfireIceFrostDelta = -BONFIRE_LIT_THAW_PER_SEC;
  }

  const soulsYieldMods: SoulsYieldModifiers = {
    difficultyYieldMult: diffYieldMult,
    bonfireHoneyMult,
    bonfireIceMult,
  };

  const equipMap = new Map<string, EquipInstance>();
  for (const inst of equipInventory) {
    equipMap.set(inst.id, inst);
  }

  const techSynergyMult = unlockedTech.has('synergy_boost') ? SYNERGY_BOOST_AURA_MULT : 1.0;
  const techFrostMult =
    (unlockedTech.has('frost_coating') ? FROST_COATING_MULT : 1.0) *
    (unlockedTech.has('kjerag_thermostat') ? KJERAG_THERMOSTAT_MULT : 1.0);
  const osmanthusCount = flowers.filter((f) => f.type === 'osmanthus').length;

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

    // --------------------------------------------------------
    // Pass 1: Resolve effective factions & sub-traits (incl. Timoris moonlighting!)
    // --------------------------------------------------------
    const effFactionsByBee = new Map<string, CoreCovenantId[]>();
    const effSubTraitsByBee = new Map<string, SubCovenantId[]>();
    const preTimorisCounts: Record<CoreCovenantId, number> = {
      rhodes: 0,
      kjerag: 0,
      victoria: 0,
      kazimierz: 0,
      yan: 0,
      aegir: 0,
      laterano: 0,
      avemujica: 0,
    };

    for (const bee of hiveBees) {
      const granted = getGrantedFactionsFromEquips(bee, equipMap);
      const factions: CoreCovenantId[] = [bee.faction];
      for (const gf of granted) {
        if (!factions.includes(gf)) factions.push(gf);
      }
      effFactionsByBee.set(bee.id, factions);
      effSubTraitsByBee.set(bee.id, getBeeEffectiveSubTraits(bee));
      for (const f of factions) {
        preTimorisCounts[f] += 1;
      }
    }

    // Timoris (八幡海铃蜂) moonlights in the most numerous non-AveMujica faction in the hive
    let topNonAveFaction: CoreCovenantId | null = null;
    let topNonAveCount = 0;
    for (const tf of TERRA_CORE_FACTIONS) {
      if (preTimorisCounts[tf] > topNonAveCount) {
        topNonAveCount = preTimorisCounts[tf];
        topNonAveFaction = tf;
      }
    }
    if (!topNonAveFaction && preTimorisCounts.rhodes > 0) {
      topNonAveFaction = 'rhodes';
    }
    if (topNonAveFaction) {
      for (const bee of hiveBees) {
        if (bee.aveMujicaMember === 'timoris') {
          const factions = effFactionsByBee.get(bee.id)!;
          if (!factions.includes(topNonAveFaction)) {
            factions.push(topNonAveFaction);
          }
        }
      }
    }

    const coreCounts: Record<CoreCovenantId, number> = {
      rhodes: 0,
      kjerag: 0,
      victoria: 0,
      kazimierz: 0,
      yan: 0,
      aegir: 0,
      laterano: 0,
      avemujica: 0,
    };
    const subCounts: Record<SubCovenantId, number> = {
      swift: 0,
      steadfast: 0,
      assist: 0,
      precision: 0,
      farsight: 0,
      investor: 0,
      assault: 0,
      miracle: 0,
      solitary: 0,
      mastery: 0,
      arcane: 0,
      haste: 0,
      indomitable: 0,
    };

    for (const bee of hiveBees) {
      for (const f of effFactionsByBee.get(bee.id)!) {
        coreCounts[f] += 1;
      }
      for (const st of effSubTraitsByBee.get(bee.id)!) {
        subCounts[st] += 1;
      }
    }

    const coreTiers = {} as Record<CoreCovenantId, 0 | 1 | 2>;
    const activeCoreCovenants: ActiveCoreCovenantStatus[] = [];
    const stacks = hive.covenantStacks ?? {};

    for (const fid of CORE_COVENANT_IDS) {
      const cat = GAME_CATALOG.factions[fid];
      const count = coreCounts[fid];
      const [t1, t2] = cat.thresholds;
      const tier: 0 | 1 | 2 = count >= t2 ? 2 : count >= t1 ? 1 : 0;
      coreTiers[fid] = tier;

      if (count > 0) {
        const stackVal = stacks[fid] ?? 0;
        const summary =
          tier >= 1
            ? cat.tierDescriptions[tier - 1]
            : `再部署 ${t1 - count} 只「${cat.name}」激活 (1) 阶盟约`;
        activeCoreCovenants.push({
          id: fid,
          count,
          tier,
          thresholds: [t1, t2],
          stacks: stackVal,
          summary,
        });
      }
    }
    activeCoreCovenants.sort((a, b) => {
      if (b.tier !== a.tier) return b.tier - a.tier;
      if (b.count !== a.count) return b.count - a.count;
      return a.id.localeCompare(b.id);
    });

    const subTiers = {} as Record<SubCovenantId, 0 | 1 | 2 | 3>;
    const activeSubCovenants: ActiveSubCovenantStatus[] = [];

    for (const sid of SUB_COVENANT_IDS) {
      const cat = GAME_CATALOG.subCovenants[sid];
      const count = subCounts[sid];
      let tier: 0 | 1 | 2 | 3 = 0;
      for (let i = 0; i < cat.thresholds.length; i++) {
        if (count >= cat.thresholds[i]) {
          tier = (i + 1) as 1 | 2 | 3;
        }
      }
      subTiers[sid] = tier;
      if (count > 0) {
        const summary =
          tier >= 1
            ? cat.tierDescriptions[Math.min(tier - 1, cat.tierDescriptions.length - 1)]
            : cat.description;
        activeSubCovenants.push({
          id: sid,
          count,
          tier,
          thresholds: [...cat.thresholds],
          summary,
        });
      }
    }
    activeSubCovenants.sort((a, b) => {
      if (b.tier !== a.tier) return b.tier - a.tier;
      if (b.count !== a.count) return b.count - a.count;
      return a.id.localeCompare(b.id);
    });

    if (subTiers.farsight > maxFarsightTier) maxFarsightTier = subTiers.farsight;
    if (subTiers.investor > maxInvestorTier) maxInvestorTier = subTiers.investor;

    // Ave Mujica FEVER status
    const feverActive = (hive.feverActiveUntil ?? 0) > now;
    const feverRemainingSec = feverActive
      ? Math.max(0, (hive.feverActiveUntil - now) / 1000)
      : 0;
    const recordedFeverTier = hiveFeverTiers?.get(hive.id);
    const feverTier: 0 | 1 | 2 = feverActive
      ? recordedFeverTier ?? (coreTiers.avemujica >= 2 ? 2 : 1)
      : 0;

    let hasOblivionis = false;
    let hasDoloris = false;
    let e2VictoriaCount = 0;
    for (const bee of hiveBees) {
      if (bee.frost >= FREEZE_THRESHOLD) continue;
      if (bee.aveMujicaMember === 'oblivionis') hasOblivionis = true;
      if (bee.aveMujicaMember === 'doloris') hasDoloris = true;
      if (bee.elite >= 2 && effFactionsByBee.get(bee.id)!.includes('victoria')) {
        e2VictoriaCount += 1;
      }
    }

    // --------------------------------------------------------
    // Pass 2: Equipment aggregation & 4x3 Neighbor Auras
    // --------------------------------------------------------
    const victoriaTier2Active = coreTiers.victoria >= 2;
    const victoriaStackBonus =
      coreTiers.victoria >= 1 ? 1 + getEffectiveStacks(stacks.victoria) * 0.01 : 1.0;

    const beeEquipAgg: Record<string, BeeEquipAggregation> = {};
    const isSolitaryByBee: Record<string, boolean> = {};

    for (const bee of hiveBees) {
      const slot = bee.slotIndex!;
      const hasVic = effFactionsByBee.get(bee.id)!.includes('victoria');
      beeEquipAgg[bee.id] = computeBeeEquipAggregation(bee, equipMap, {
        victoriaTier2Active,
        victoriaStackMult: hasVic ? victoriaStackBonus : 1.0,
        feverActive,
      });
      isSolitaryByBee[bee.id] = getCardinalNeighbors(slot).every((nSlot) => !slotMap.has(nSlot));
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
    const rawEquipNeighborSpeed = new Float64Array(HIVE_SLOTS);
    const rawAssistHoney = new Float64Array(HIVE_SLOTS);
    const rawAssistPollen = new Float64Array(HIVE_SLOTS);
    const rawPrecisionCritChance = new Float64Array(HIVE_SLOTS);
    const rawPrecisionCritMult = new Float64Array(HIVE_SLOTS);
    const rawSteadfastShield = new Float64Array(HIVE_SLOTS);
    const e2SteadfastThaw = new Float64Array(HIVE_SLOTS);
    const moltenNeighborThaw = new Float64Array(HIVE_SLOTS);
    const synergyLinks: SynergyLink[] = [];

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

      // Equipment neighbor auras (advanced wing, base/advanced shield, molten_shield)
      const agg = beeEquipAgg[source.id];
      if (agg.neighborSpeed4 > 0) {
        for (const toSlot of getCardinalNeighbors(fromSlot)) {
          rawEquipNeighborSpeed[toSlot] += agg.neighborSpeed4;
        }
      }
      if (agg.neighborShield4 > 0) {
        for (const toSlot of getCardinalNeighbors(fromSlot)) {
          rawSteadfastShield[toSlot] += agg.neighborShield4;
        }
      }
      if (agg.neighborShield8 > 0 || agg.neighborThaw8 > 0) {
        for (const toSlot of getEightNeighbors(fromSlot)) {
          rawSteadfastShield[toSlot] += agg.neighborShield8;
          moltenNeighborThaw[toSlot] += agg.neighborThaw8;
        }
      }
    }

    // --------------------------------------------------------
    // Pass 3: Aegir (3/6) Deep-Sea Non-Recursive Aura & Equip Sharing
    // --------------------------------------------------------
    const aegirShareByBee: Record<string, AegirSharedBonuses> = {};
    const aegirTier = coreTiers.aegir;
    if (aegirTier >= 1) {
      const baseShare = aegirTier >= 2 ? 0.55 : 0.35;
      const stackShare = Math.min(0.15, getEffectiveStacks(stacks.aegir) * 0.003);
      const shareRatio = baseShare + stackShare;

      const activeAegirBees = hiveBees.filter(
        (b) => b.frost < FREEZE_THRESHOLD && effFactionsByBee.get(b.id)!.includes('aegir'),
      );
      if (activeAegirBees.length >= 2) {
        for (const target of activeAegirBees) {
          let sumSpeed = 0;
          let sumAssistH = 0;
          let sumAssistP = 0;
          let sumEqH = 0;
          let sumEqP = 0;
          let sumEqIce = 0;
          let sumCritC = 0;
          let sumCritM = 0;
          const otherCount = activeAegirBees.length - 1;

          for (const other of activeAegirBees) {
            if (other.id === target.id) continue;
            const oSlot = other.slotIndex!;
            const oEq = beeEquipAgg[other.id].bonuses;
            sumSpeed += Math.min(SWIFT_AURA_CAP, rawSwiftAura[oSlot]) + oEq.speedAdd;
            sumAssistH += Math.min(ASSIST_HONEY_CAP, rawAssistHoney[oSlot]);
            sumAssistP += Math.min(ASSIST_POLLEN_CAP, rawAssistPollen[oSlot]);
            sumEqH += oEq.nectarMult - 1;
            sumEqP += oEq.pollenMult - 1;
            sumEqIce += oEq.iceHoneyMult - 1;
            sumCritC += rawPrecisionCritChance[oSlot] + oEq.critChanceAdd;
            sumCritM += rawPrecisionCritMult[oSlot] + oEq.critMultAdd;
          }

          aegirShareByBee[target.id] = {
            speedAdd: (sumSpeed / otherCount) * shareRatio,
            assistHoneyAdd: (sumAssistH / otherCount) * shareRatio,
            assistPollenAdd: (sumAssistP / otherCount) * shareRatio,
            equipHoneyDelta: (sumEqH / otherCount) * shareRatio,
            equipPollenDelta: (sumEqP / otherCount) * shareRatio,
            equipIceDelta: (sumEqIce / otherCount) * shareRatio,
            critChanceAdd: (sumCritC / otherCount) * shareRatio,
            critMultAdd: (sumCritM / otherCount) * shareRatio,
          };
        }
      }
    }

    const hiveMeta: ComputedHiveMeta = {
      coreCounts,
      coreTiers,
      subCounts,
      subTiers,
      feverActive,
      feverTier,
      hasOblivionis,
      hasDoloris,
      osmanthusCount,
      e2VictoriaCount,
      beeEquipAgg,
      isSolitaryByBee,
      aegirShareByBee,
      soulsYieldMods,
    };
    hiveMetaMap[hive.id] = hiveMeta;

    // --------------------------------------------------------
    // Pass 4: Per-Bee Effective Speed, Frost, Crit & Expected /s Rates
    // --------------------------------------------------------
    const warmerMult = hive.hasWarmer && hive.warmerOn ? WARMER_FROST_MULT : 1.0;
    const hiveBloomActive = (hiveBloomTimers?.get(hive.id) ?? 0) > 0;
    const steadfastSub3FrostMult = subCounts.steadfast >= 3 ? 0.85 : 1.0;
    const rhodesTier2FrostMult = coreTiers.rhodes >= 2 ? 0.9 : 1.0;
    const hasteHiveSpeedAdd =
      subTiers.haste >= 3 ? 0.2 : subTiers.haste === 2 ? 0.1 : 0;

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

      const effFactions = effFactionsByBee.get(bee.id)!;
      const effSubTraits = effSubTraitsByBee.get(bee.id)!;
      const agg = beeEquipAgg[bee.id];
      const eq = agg.bonuses;
      const aegirShare = aegirShareByBee[bee.id] ?? ZERO_AEGIR_SHARE;

      const isKjerag = effFactions.includes('kjerag');
      const isKazimierz = effFactions.includes('kazimierz');
      const isAve = effFactions.includes('avemujica');
      const isAegir = effFactions.includes('aegir');
      const isIndomitable = effSubTraits.includes('indomitable');
      const isAssault = effSubTraits.includes('assault');
      const isSolitaryTrait = effSubTraits.includes('solitary');
      const isHaste = effSubTraits.includes('haste');
      const isSolitaryActive = isSolitaryTrait && isSolitaryByBee[bee.id];

      const swiftAura = Math.min(SWIFT_AURA_CAP, rawSwiftAura[slot]);
      const swiftGlobal = activeE2SwiftCount * SWIFT_E2_GLOBAL_SPEED;

      // Speed bonuses from v2.0 covenants, equipment, Estus Surge & Desktop Nectar Treat
      let treatSpeedAdd = 0;
      if (
        nectarTreatActive &&
        frostState !== 'frozen' &&
        treatAttractedCount < NECTAR_TREAT_MAX_ATTRACTED
      ) {
        treatAttractedCount += 1;
        treatSpeedAdd = NECTAR_TREAT_SPEED_ADD;
      }

      let extraSpeedAdd =
        eq.speedAdd +
        rawEquipNeighborSpeed[slot] +
        hasteHiveSpeedAdd +
        aegirShare.speedAdd +
        (estusHasteActive ? ESTUS_HASTE_SPEED_ADD : 0) +
        treatSpeedAdd;

      if (isKazimierz && coreTiers.kazimierz >= 1) {
        const kazStackSpeed = Math.min(0.35, getEffectiveStacks(stacks.kazimierz) * 0.005);
        extraSpeedAdd += (coreTiers.kazimierz >= 2 ? 0.45 : 0.25) + kazStackSpeed;
      }
      if (isAve && hasDoloris) {
        extraSpeedAdd += 0.12;
      }
      if (isAssault && subTiers.assault >= 1) {
        const aStacks = bee.assaultStacks ?? 0;
        const perStack =
          subTiers.assault >= 3 ? 0.04 : subTiers.assault === 2 ? 0.03 : 0.02;
        extraSpeedAdd += 0.12 + aStacks * perStack;
      }
      if (isSolitaryActive && subTiers.solitary >= 1) {
        extraSpeedAdd +=
          subTiers.solitary >= 3 ? 0.6 : subTiers.solitary === 2 ? 0.4 : 0.25;
      }
      if (isHaste && subTiers.haste >= 1) {
        extraSpeedAdd +=
          subTiers.haste >= 3 ? 0.18 : subTiers.haste === 2 ? 0.12 : 0.08;
      }

      const ignoreChillSlow =
        coreTiers.kjerag >= 2 ||
        (coreTiers.avemujica >= 1 && isAve) ||
        (subTiers.indomitable >= 1 && isIndomitable);

      const chillFactor =
        frostState === 'frozen'
          ? 0
          : frostState === 'chilled' && !ignoreChillSlow
            ? CHILLED_SPEED_FACTOR
            : 1.0;

      const effectiveSpeedMult =
        ELITE_SPEED_MULT[bee.elite] * (1 + swiftAura + swiftGlobal + extraSpeedAdd) * chillFactor;
      const effectiveCycleSec =
        effectiveSpeedMult > 0 ? beeEntry.baseCycleSec / effectiveSpeedMult : Infinity;

      const assistHoneyBuff = Math.min(
        ASSIST_HONEY_CAP,
        rawAssistHoney[slot] +
          activeE2AssistCount * ASSIST_E2_GLOBAL_HONEY +
          aegirShare.assistHoneyAdd,
      );
      const assistPollenBuff = Math.min(
        ASSIST_POLLEN_CAP,
        rawAssistPollen[slot] +
          activeE2AssistCount * ASSIST_E2_GLOBAL_POLLEN +
          aegirShare.assistPollenAdd,
      );

      // Crit calculation
      let extraCritChance = eq.critChanceAdd + aegirShare.critChanceAdd;
      let extraCritMult = eq.critMultAdd + aegirShare.critMultAdd;
      if (isKazimierz && coreTiers.kazimierz >= 1) {
        extraCritChance += coreTiers.kazimierz >= 2 ? 0.25 : 0.15;
        extraCritMult += coreTiers.kazimierz >= 2 ? 0.75 : 0.35;
      }
      if (bee.aveMujicaMember === 'amoris') {
        extraCritChance += 0.18;
      }
      if (isSolitaryActive && subTiers.solitary >= 3) {
        extraCritChance += 0.25;
      }
      if (isAssault && subTiers.assault >= 3 && (bee.assaultStacks ?? 0) >= 20) {
        extraCritChance += 0.15;
      }
      if (subCounts.precision >= 3) {
        extraCritMult += 0.35;
      }

      const critChance = Math.min(
        PRECISION_CRIT_CHANCE_CAP,
        getBeeBaseCritChance(bee.type, bee.elite) + rawPrecisionCritChance[slot] + extraCritChance,
      );
      const critMult =
        getBeeBaseCritMult(bee.type, bee.elite) + rawPrecisionCritMult[slot] + extraCritMult;

      // Frost calculation (with Difficulty, NG+, Bonfire, Estus & Invader pressure)
      const invaderPressure =
        souls?.invader && souls.invader.targetHiveId === hive.id
          ? INVADER_FROST_PRESSURE_PER_SEC
          : 0;

      let netFrostPerSec = 0;
      if (hive.type === 'ice') {
        const selfResist = Math.min(
          0.95,
          getBeeSelfFrostResist(bee.type, bee.elite) + eq.frostResistAdd,
        );
        const neighborShield = Math.min(STEADFAST_SHIELD_CAP, rawSteadfastShield[slot]);
        const kjeragResistMult = coreTiers.kjerag >= 1 && isKjerag ? 0.55 : 1.0;
        const activeThaw =
          e2SteadfastThaw[slot] +
          moltenNeighborThaw[slot] +
          eq.hiveWarmPerSec +
          (bonfireIceFrostDelta < 0 ? -bonfireIceFrostDelta : 0);
        const extraCold =
          (bonfireIceFrostDelta > 0 ? bonfireIceFrostDelta : 0) + invaderPressure;

        const rawNetFrost =
          BASE_ICE_FROST_PER_SEC *
            diffFrostMult *
            (1 - selfResist) *
            (1 - neighborShield) *
            kjeragResistMult *
            steadfastSub3FrostMult *
            rhodesTier2FrostMult *
            warmerMult *
            techFrostMult +
          extraCold -
          activeThaw;
        rawIceFrostRateByBee[bee.id] = rawNetFrost;

        if ((feverActive && feverTier >= 2) || estusHasteActive) {
          netFrostPerSec = activeThaw > 0 ? -activeThaw : 0;
        } else {
          netFrostPerSec =
            bee.warmImmunitySec > 0 ? (activeThaw > 0 ? -activeThaw : 0) : rawNetFrost;
        }
        // v2.1 Morpheus Carlton Doll transfers 90% of positive frost buildup to carltonCharge!
        if (agg.hasCarltonDoll && netFrostPerSec > 0) {
          carltonFrostTransferByBee[bee.id] = netFrostPerSec * CARLTON_FROST_TRANSFER_RATIO;
          netFrostPerSec = netFrostPerSec * (1 - CARLTON_FROST_TRANSFER_RATIO);
        }
        if (Object.is(netFrostPerSec, -0)) netFrostPerSec = 0;
      } else if (bonfireAshNonIceFrost > 0 && !estusHasteActive && !(feverActive && feverTier >= 2)) {
        rawIceFrostRateByBee[bee.id] = bonfireAshNonIceFrost;
        netFrostPerSec = bee.warmImmunitySec > 0 ? 0 : bonfireAshNonIceFrost;
      } else {
        rawIceFrostRateByBee[bee.id] = -NON_ICE_THAW_PER_SEC;
        netFrostPerSec = bee.frost > 0 ? -NON_ICE_THAW_PER_SEC : 0;
      }

      // Visual aura priority: gothic > radiant > molten > tidal > gold > none
      let visualAura: BeeVisualAura = agg.equipVisualAura;
      if (isAve || bee.aveMujicaMember != null) {
        visualAura = 'gothic';
      } else if (visualAura === 'none' && isAegir && coreTiers.aegir >= 2) {
        visualAura = 'tidal';
      } else if (
        visualAura === 'none' &&
        coreTiers.victoria >= 1 &&
        effFactions.includes('victoria') &&
        agg.equippedCount > 0
      ) {
        visualAura = 'gold';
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
        effectiveFactions: [...effFactions],
        effectiveSubTraits: [...effSubTraits],
        maxEquipSlots: getMaxEquipSlots(bee.elite),
        equipBonuses: eq,
        hasAdvancedOrComboEquip: agg.hasAdvancedOrComboEquip,
        visualAura,
        ...(agg.hasCarltonDoll || (bee.carltonCharge ?? 0) > 0
          ? { carltonCharge: bee.carltonCharge ?? 0 }
          : {}),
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
            hiveMeta,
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
              hiveMeta,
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
      activeCoreCovenants,
      activeSubCovenants,
      fever: hive.fever ?? 0,
      feverActive,
      feverRemainingSec,
      covenantStacks: { ...(hive.covenantStacks ?? {}) },
      autoDefrostTimer: hive.type === 'ice' ? (hive.autoDefrostTimer ?? 0) : 0,
      defrost5CooldownUntil: hive.defrost5CooldownUntil ?? 0,
    };

    totalHoneyPerSec += hiveHoneyPerSec;
    totalPollenPerSec += hivePollenPerSec;
    totalIceHoneyPerSec += hiveIceHoneyPerSec;
  }

  // Reserve bench bees (unassigned)
  for (const bee of benchBees) {
    const beeEntry = GAME_CATALOG.bees[bee.type];
    const frostState = getFrostState(bee.frost);
    const agg = computeBeeEquipAggregation(bee, equipMap, {
      victoriaTier2Active: false,
      victoriaStackMult: 1.0,
      feverActive: false,
    });
    const eq = agg.bonuses;
    const effFactions: CoreCovenantId[] = [bee.faction];
    for (const gf of eq.grantedFactions) {
      if (!effFactions.includes(gf)) effFactions.push(gf);
    }
    const baseSpeed = ELITE_SPEED_MULT[bee.elite] * (1 + eq.speedAdd);
    rawIceFrostRateByBee[bee.id] = -NON_ICE_THAW_PER_SEC;

    let visualAura: BeeVisualAura = agg.equipVisualAura;
    if (effFactions.includes('avemujica') || bee.aveMujicaMember != null) {
      visualAura = 'gothic';
    }

    computedBees[bee.id] = {
      beeId: bee.id,
      frostState,
      effectiveSpeedMult: baseSpeed,
      effectiveCycleSec: beeEntry.baseCycleSec / baseSpeed,
      swiftAura: 0,
      assistHoneyBuff: 0,
      assistPollenBuff: 0,
      critChance: Math.min(
        PRECISION_CRIT_CHANCE_CAP,
        getBeeBaseCritChance(bee.type, bee.elite) + eq.critChanceAdd,
      ),
      critMult: getBeeBaseCritMult(bee.type, bee.elite) + eq.critMultAdd,
      netFrostPerSec: bee.frost > 0 ? -NON_ICE_THAW_PER_SEC : 0,
      estHoneyPerSec: 0,
      estPollenPerSec: 0,
      estIceHoneyPerSec: 0,
      effectiveFactions: effFactions,
      effectiveSubTraits: getBeeEffectiveSubTraits(bee),
      maxEquipSlots: getMaxEquipSlots(bee.elite),
      equipBonuses: eq ?? createEmptyEquipBonuses(),
      hasAdvancedOrComboEquip: agg.hasAdvancedOrComboEquip,
      visualAura,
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
    carltonFrostTransferByBee,
    hiveMeta: hiveMetaMap,
    maxFarsightTier,
    maxInvestorTier,
  };
}

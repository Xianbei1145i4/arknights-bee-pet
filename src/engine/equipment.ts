/**
 * v2.0 Equipment Synthesis, Bonuses, Visual Auras & 3-Pick-1 Supply Crates
 * Pure TypeScript, implementing `docs/GAME_DESIGN_V2.md` §3 & §4.2.
 */

import type {
  BeeEntity,
  BeeEquipBonuses,
  BeeVisualAura,
  CoreCovenantId,
  EliteTier,
  EquipCrateTier,
  EquipInstance,
  EquipItemId,
  EquipTier,
} from '../shared/types';
import {
  BASE_EQUIP_IDS,
  GAME_CATALOG,
  TERRA_CORE_FACTIONS,
} from './catalog';

export function getMaxEquipSlots(elite: EliteTier): number {
  return elite + 1; // E0=1, E1=2, E2=3
}

export function getDismantleHoney(inst: EquipInstance): number {
  if (inst.tier === 'combo') return 240;
  if (inst.tier === 'advanced') {
    return GAME_CATALOG.equips[inst.itemId]?.isConsumable ? 70 : 110;
  }
  if (inst.tier === 'consumable') return 35;
  return GAME_CATALOG.equips[inst.itemId]?.dismantleHoney ?? 45;
}

export interface MergeResultSpec {
  itemId: EquipItemId;
  tier: 'advanced' | 'combo';
  targetFaction?: CoreCovenantId;
}

export function resolveMergeResult(
  instA: EquipInstance,
  instB: EquipInstance,
): MergeResultSpec | null {
  if (instA.id === instB.id) return null;

  // 1. Check 4 Combo Mythic recipes (order-independent A+B or B+A)
  if (
    instA.itemId !== instB.itemId &&
    (instA.tier === 'base' || instA.tier === 'advanced') &&
    (instB.tier === 'base' || instB.tier === 'advanced')
  ) {
    for (const recipe of GAME_CATALOG.equipRecipes) {
      const matchDirect =
        instA.itemId === recipe.inputA && instB.itemId === recipe.inputB;
      const matchReverse =
        instA.itemId === recipe.inputB && instB.itemId === recipe.inputA;
      if (matchDirect || matchReverse) {
        return {
          itemId: recipe.resultItemId,
          tier: recipe.resultTier,
        };
      }
    }
  }

  // 2. Check 2x same item -> advanced
  if (instA.itemId === instB.itemId) {
    const entry = GAME_CATALOG.equips[instA.itemId];
    if (!entry || !entry.mergeableToAdvanced) return null;

    if (instA.itemId === 'dog_tag') {
      if (instA.tier === 'consumable' && instB.tier === 'consumable') {
        return {
          itemId: 'dog_tag',
          tier: 'advanced',
          targetFaction: instA.targetFaction ?? instB.targetFaction,
        };
      }
      return null;
    }

    if (instA.tier !== 'base' || instB.tier !== 'base') return null;

    if (instA.itemId === 'emblem_faction') {
      if (instA.targetFaction !== instB.targetFaction) return null;
      return {
        itemId: 'emblem_faction',
        tier: 'advanced',
        targetFaction: instA.targetFaction,
      };
    }

    return {
      itemId: instA.itemId,
      tier: 'advanced',
    };
  }

  return null;
}

export interface BeeEquipAggregation {
  bonuses: BeeEquipBonuses;
  neighborSpeed4: number;
  neighborShield4: number;
  neighborShield8: number;
  neighborThaw8: number;
  hasAdvancedDrink: boolean;
  hasRadiantScope: boolean;
  hasGravityPiano: boolean;
  hasMoltenShield: boolean;
  hasAccelHammer: boolean;
  hasCarltonDoll: boolean;
  advancedEmblemFactions: CoreCovenantId[];
  hasAdvancedOrComboEquip: boolean;
  equippedCount: number;
  equipVisualAura: BeeVisualAura;
}

export function createEmptyEquipBonuses(): BeeEquipBonuses {
  return {
    speedAdd: 0,
    nectarFlatAdd: 0,
    nectarMult: 1,
    pollenMult: 1,
    iceHoneyMult: 1,
    critChanceAdd: 0,
    critMultAdd: 0,
    frostResistAdd: 0,
    hiveWarmPerSec: 0,
    feverChargeBonus: 0,
    grantedFactions: [],
  };
}

export function getGrantedFactionsFromEquips(
  bee: BeeEntity,
  equipMap: ReadonlyMap<string, EquipInstance>,
): CoreCovenantId[] {
  const out: CoreCovenantId[] = [];
  for (const id of bee.equipIds) {
    const inst = equipMap.get(id);
    if (!inst) continue;
    if (inst.itemId === 'mask_avemujica' || inst.itemId === 'gravity_piano') {
      if (!out.includes('avemujica')) out.push('avemujica');
    } else if (inst.itemId === 'emblem_faction' && inst.targetFaction) {
      if (!out.includes(inst.targetFaction)) out.push(inst.targetFaction);
    }
  }
  return out;
}

export function computeBeeEquipAggregation(
  bee: BeeEntity,
  equipMap: ReadonlyMap<string, EquipInstance>,
  opts: {
    victoriaTier2Active: boolean;
    victoriaStackMult: number;
    feverActive: boolean;
  },
): BeeEquipAggregation {
  let speedAdd = 0;
  let nectarFlatAdd = 0;
  let honeyDelta = 0;
  let pollenDelta = 0;
  let iceDelta = 0;
  let critChanceAdd = 0;
  let critMultAdd = 0;
  let frostResistAdd = 0;
  let hiveWarmPerSec = 0;
  let feverChargeBonus = 0;
  const grantedFactions: CoreCovenantId[] = [];

  let neighborSpeed4 = 0;
  let neighborShield4 = 0;
  let neighborShield8 = 0;
  let neighborThaw8 = 0;

  let hasAdvancedDrink = false;
  let hasRadiantScope = false;
  let hasGravityPiano = false;
  let hasMoltenShield = false;
  let hasAccelHammer = false;
  let hasCarltonDoll = false;
  const advancedEmblemFactions: CoreCovenantId[] = [];
  let hasAdvancedOrComboEquip = false;
  let equippedCount = 0;

  // Aura flags by priority: gothic > radiant > molten > gold
  let auraGothic = false;
  let auraRadiant = false;
  let auraMolten = false;
  let auraGold = false;

  const momentum = Math.min(10, Math.max(0, bee.hammerMomentum ?? 0));

  for (const id of bee.equipIds) {
    const inst = equipMap.get(id);
    if (!inst) continue;
    equippedCount += 1;

    const isAdv = inst.tier === 'advanced';
    const isCombo = inst.tier === 'combo';
    if (isAdv || isCombo) hasAdvancedOrComboEquip = true;

    const royalForgeMult = opts.victoriaTier2Active && (isAdv || isCombo) ? 2.0 : 1.0;
    const m = royalForgeMult * opts.victoriaStackMult;

    switch (inst.itemId) {
      case 'hammer':
        honeyDelta += (isAdv ? 0.65 : 0.28) * m;
        nectarFlatAdd += (isAdv ? 8 : 3) * m;
        if (isAdv) auraGold = true;
        break;
      case 'shield':
        frostResistAdd += (isAdv ? 0.7 : 0.35) * m;
        honeyDelta += (isAdv ? 0.35 : 0.15) * m;
        if (isAdv) {
          neighborShield8 += 0.35 * m;
          auraGold = true;
        } else {
          neighborShield4 += 0.2 * m;
        }
        break;
      case 'wing':
        speedAdd += (isAdv ? 0.62 : 0.28) * m;
        if (isAdv) {
          neighborSpeed4 += 0.12 * m;
          auraGold = true;
        }
        break;
      case 'scope':
        critChanceAdd += (isAdv ? 0.38 : 0.18) * m;
        critMultAdd += (isAdv ? 0.85 : 0.35) * m;
        if (isAdv) auraRadiant = true;
        break;
      case 'solvent':
        pollenDelta += (isAdv ? 0.8 : 0.35) * m;
        iceDelta += (isAdv ? 0.6 : 0.25) * m;
        if (isAdv) auraMolten = true;
        break;
      case 'drink':
        honeyDelta += (isAdv ? 0.42 : 0.18) * m;
        pollenDelta += (isAdv ? 0.42 : 0.18) * m;
        iceDelta += (isAdv ? 0.42 : 0.18) * m;
        speedAdd += (isAdv ? 0.22 : 0.1) * m;
        if (isAdv) {
          hasAdvancedDrink = true;
          auraGold = true;
        }
        break;
      case 'mask_avemujica':
        if (!grantedFactions.includes('avemujica')) grantedFactions.push('avemujica');
        feverChargeBonus += (isAdv ? 11 : 5) * m;
        honeyDelta += (isAdv ? 0.38 : 0.15) * m;
        pollenDelta += (isAdv ? 0.38 : 0.15) * m;
        iceDelta += (isAdv ? 0.38 : 0.15) * m;
        if (isAdv && opts.feverActive) {
          honeyDelta += 0.25 * m;
          pollenDelta += 0.25 * m;
          iceDelta += 0.25 * m;
        }
        auraGothic = true;
        break;
      case 'emblem_faction':
        if (inst.targetFaction && !grantedFactions.includes(inst.targetFaction)) {
          grantedFactions.push(inst.targetFaction);
        }
        honeyDelta += (isAdv ? 0.35 : 0.15) * m;
        pollenDelta += (isAdv ? 0.35 : 0.15) * m;
        iceDelta += (isAdv ? 0.35 : 0.15) * m;
        if (isAdv && inst.targetFaction) {
          advancedEmblemFactions.push(inst.targetFaction);
          auraGold = true;
        }
        break;
      case 'accel_hammer':
        hasAccelHammer = true;
        honeyDelta += (0.85 + momentum * 0.05) * m;
        speedAdd += (0.55 + momentum * 0.03) * m;
        auraGold = true;
        break;
      case 'molten_shield':
        hasMoltenShield = true;
        frostResistAdd += 0.85 * m;
        neighborShield8 += 0.45 * m;
        neighborThaw8 += 2.5 * m;
        hiveWarmPerSec += 2.5 * m;
        iceDelta += 0.8 * m;
        pollenDelta += 0.5 * m;
        auraMolten = true;
        break;
      case 'radiant_scope':
        hasRadiantScope = true;
        critChanceAdd += 0.42 * m;
        critMultAdd += 1.1 * m;
        speedAdd += 0.35 * m;
        auraRadiant = true;
        break;
      case 'gravity_piano':
        hasGravityPiano = true;
        if (!grantedFactions.includes('avemujica')) grantedFactions.push('avemujica');
        speedAdd += 0.45 * m;
        honeyDelta += 0.65 * m;
        feverChargeBonus += 12 * m;
        auraGothic = true;
        break;
      case 'carlton_doll':
        hasCarltonDoll = true;
        honeyDelta += 0.3 * m;
        pollenDelta += 0.4 * m;
        iceDelta += 0.3 * m;
        auraGothic = true;
        break;
      default:
        break;
    }
  }

  let equipVisualAura: BeeVisualAura = 'none';
  if (auraGothic) equipVisualAura = 'gothic';
  else if (auraRadiant) equipVisualAura = 'radiant';
  else if (auraMolten) equipVisualAura = 'molten';
  else if (auraGold) equipVisualAura = 'gold';

  return {
    bonuses: {
      speedAdd,
      nectarFlatAdd,
      nectarMult: 1 + honeyDelta,
      pollenMult: 1 + pollenDelta,
      iceHoneyMult: 1 + iceDelta,
      critChanceAdd,
      critMultAdd,
      frostResistAdd,
      hiveWarmPerSec,
      feverChargeBonus,
      grantedFactions,
    },
    neighborSpeed4,
    neighborShield4,
    neighborShield8,
    neighborThaw8,
    hasAdvancedDrink,
    hasRadiantScope,
    hasGravityPiano,
    hasMoltenShield,
    hasAccelHammer,
    hasCarltonDoll,
    advancedEmblemFactions,
    hasAdvancedOrComboEquip,
    equippedCount,
    equipVisualAura,
  };
}

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  const idx = Math.min(arr.length - 1, Math.floor(rng() * arr.length));
  return arr[idx];
}

export function createRandomBaseEquip(
  id: string,
  now: number,
  rng: () => number,
): EquipInstance {
  return {
    id,
    itemId: pickFrom(BASE_EQUIP_IDS, rng),
    tier: 'base',
    acquiredAt: now,
  };
}

function rollSingleCrateItem(
  crateTier: EquipCrateTier,
  id: string,
  now: number,
  rng: () => number,
): EquipInstance {
  const roll = rng();

  if (crateTier === 'standard') {
    // 2% rare dream pull (carlton_doll), 66% base, 20% consumable, 12% faction/mask
    if (roll < 0.02) {
      return { id, itemId: 'carlton_doll', tier: 'combo', acquiredAt: now };
    }
    if (roll < 0.68) {
      return {
        id,
        itemId: pickFrom(BASE_EQUIP_IDS, rng),
        tier: 'base',
        acquiredAt: now,
      };
    }
    if (roll < 0.88) {
      const cRoll = rng();
      const itemId: EquipItemId =
        cRoll < 0.45 ? 'covenant_coin' : cRoll < 0.85 ? 'dog_tag' : 'cucumber_mortis';
      return { id, itemId, tier: 'consumable', acquiredAt: now };
    }
    const isMask = rng() < 0.45;
    if (isMask) {
      return { id, itemId: 'mask_avemujica', tier: 'base', acquiredAt: now };
    }
    return {
      id,
      itemId: 'emblem_faction',
      tier: 'base',
      targetFaction: pickFrom(TERRA_CORE_FACTIONS, rng),
      acquiredAt: now,
    };
  }

  // Premium crate: 8% rare carlton_doll, 26% advanced, 33% faction/mask, 20% consumable, 13% base
  if (roll < 0.08) {
    return { id, itemId: 'carlton_doll', tier: 'combo', acquiredAt: now };
  }
  if (roll < 0.34) {
    return {
      id,
      itemId: pickFrom(BASE_EQUIP_IDS, rng),
      tier: 'advanced',
      acquiredAt: now,
    };
  }
  if (roll < 0.67) {
    const isMask = rng() < 0.45;
    const itemTier: EquipTier = rng() < 0.2 ? 'advanced' : 'base';
    if (isMask) {
      return { id, itemId: 'mask_avemujica', tier: itemTier, acquiredAt: now };
    }
    return {
      id,
      itemId: 'emblem_faction',
      tier: itemTier,
      targetFaction: pickFrom(TERRA_CORE_FACTIONS, rng),
      acquiredAt: now,
    };
  }
  if (roll < 0.87) {
    const cRoll = rng();
    const itemId: EquipItemId =
      cRoll < 0.45 ? 'cucumber_mortis' : cRoll < 0.8 ? 'dog_tag' : 'covenant_coin';
    return { id, itemId, tier: 'consumable', acquiredAt: now };
  }
  return {
    id,
    itemId: pickFrom(BASE_EQUIP_IDS, rng),
    tier: 'base',
    acquiredAt: now,
  };
}

/**
 * Generates 3 distinct EquipInstance choices for a Supply Crate (3-pick-1).
 */
export function rollEquipCrateChoices(
  crateTier: EquipCrateTier,
  nextId: (prefix: string) => string,
  now: number,
  rng: () => number,
): EquipInstance[] {
  const choices: EquipInstance[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < 3; i++) {
    let picked: EquipInstance | null = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const cand = rollSingleCrateItem(crateTier, nextId('equip'), now, rng);
      const key = `${cand.itemId}:${cand.tier}:${cand.targetFaction ?? ''}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        picked = cand;
        break;
      }
    }
    if (!picked) {
      // Deterministic fallback guaranteeing 3 distinct items
      const fallbackItem = BASE_EQUIP_IDS[(i + Math.floor(rng() * BASE_EQUIP_IDS.length)) % BASE_EQUIP_IDS.length];
      picked = {
        id: nextId('equip'),
        itemId: fallbackItem,
        tier: crateTier === 'premium' && i === 0 ? 'advanced' : 'base',
        acquiredAt: now,
      };
    }
    choices.push(picked);
  }

  return choices;
}

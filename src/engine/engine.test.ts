import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HIVE_SLOTS,
  MAX_FLOWERS,
  MAX_HIVES,
  SAVE_VERSION,
  type BeeEntity,
  type BeeType,
  type CoreCovenantId,
  type EquipInstance,
  type FlowerEntity,
  type GameSaveData,
  type HiveEntity,
  type MissionId,
  type TechNodeId,
} from '../shared/types';
import {
  createDefaultSave,
  createGameEngine,
  getBeeRecruitCost,
  getCardinalNeighbors,
  getEightNeighbors,
  getFlowerAffinityWeight,
  getHiveBuildCost,
  getSkillPointHoneyCost,
  getSkillPointIceCost,
} from './index';

function approx(actual: number, expected: number, eps = 1e-4, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    msg ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

function makeHive(overrides: Partial<HiveEntity> = {}): HiveEntity {
  return {
    id: 'hive-1',
    name: 'Test Hive',
    type: 'standard',
    pos: { x: 0.8, y: 0.8 },
    hasWarmer: false,
    warmerOn: false,
    heatPulseCooldownSec: 0,
    patCooldownSec: 0,
    covenantStacks: {},
    fever: 0,
    feverActiveUntil: 0,
    aegirWaveTimer: 0,
    ...overrides,
  };
}

function makeBee(
  id: string,
  type: BeeType,
  slotIndex: number | null,
  overrides: Partial<BeeEntity> = {},
): BeeEntity {
  return {
    id,
    type,
    elite: 0,
    // Default to an inactive single-count Terra faction in isolated class unit tests unless specified
    faction: 'yan',
    subTrait: null,
    equipIds: [],
    masteryCharge: 0,
    assaultStacks: 0,
    ammoCharge: 0,
    hammerMomentum: 0,
    hiveId: slotIndex === null ? null : 'hive-1',
    slotIndex,
    frost: 0,
    warmImmunitySec: 0,
    frozenDurationSec: 0,
    tripProgress: 0,
    targetFlowerId: 'flower-1',
    harvestCount: 0,
    petCount: 0,
    ...overrides,
  };
}

type MakeSaveOverrides = Omit<Partial<GameSaveData>, 'currencies' | 'settings' | 'stats'> & {
  currencies?: Partial<GameSaveData['currencies']>;
  settings?: Partial<GameSaveData['settings']>;
  stats?: Partial<GameSaveData['stats']>;
};

function makeSave(overrides: MakeSaveOverrides = {}): GameSaveData {
  const base = createDefaultSave(1_000_000);
  return {
    ...base,
    ...overrides,
    currencies: { ...base.currencies, ...(overrides.currencies ?? {}) },
    settings: { ...base.settings, ...(overrides.settings ?? {}) },
    stats: { ...base.stats, ...(overrides.stats ?? {}) },
  };
}

function makeEquip(
  id: string,
  itemId: EquipInstance['itemId'],
  tier: EquipInstance['tier'] = 'base',
  targetFaction?: CoreCovenantId,
): EquipInstance {
  return {
    id,
    itemId,
    tier,
    ...(targetFaction ? { targetFaction } : {}),
    acquiredAt: 1_000_000,
  };
}

// ============================================================
// v1.0 Regression Test Suites (Suites 1 - 9, all 26 tests)
// ============================================================

describe('1. Starter State & Catalog Integrity', () => {
  it('initializes lively starter desktop state matching GAME_DESIGN.md §1.3 & v2.0 catalogs', () => {
    const engine = createGameEngine(undefined, { rng: () => 0.5, now: 1000 });
    const snap = engine.getSnapshot();

    assert.equal(snap.version, SAVE_VERSION);
    assert.equal(snap.currencies.honey, 30);
    assert.equal(snap.currencies.pollen, 0);
    assert.equal(snap.currencies.iceHoney, 0);
    assert.equal(snap.currencies.skillPoints, 0);
    assert.equal(snap.hiveCap, 2);
    assert.equal(snap.maxHives, MAX_HIVES);
    assert.equal(snap.maxFlowers, MAX_FLOWERS);
    assert.equal(snap.hives.length, 1);
    assert.equal(snap.hives[0].type, 'standard');
    assert.equal(snap.bees.length, 2);
    assert.equal(snap.bees[0].type, 'worker');
    assert.equal(snap.bees[1].type, 'worker');
    assert.equal(snap.bees[0].faction, 'rhodes');
    assert.equal(snap.bees[0].hiveId, 'hive-1');
    assert.equal(snap.bees[1].hiveId, 'hive-1');
    assert.notEqual(snap.bees[0].tripProgress, snap.bees[1].tripProgress);
    assert.equal(snap.flowers.length, 2);
    approx(snap.floralAbundanceBonus, 0.05);
    assert.ok(snap.rates.honeyPerSec > 3.0);
    assert.ok(snap.rates.pollenPerSec > 1.0);
    assert.equal(snap.rates.iceHoneyPerSec, 0);
    assert.equal(snap.draftOffers.length, 3);
    assert.equal(snap.catalog.techNodes.length, 18);
    const totalPoints = snap.catalog.techNodes.reduce((sum, n) => sum + n.costPoints, 0);
    assert.equal(totalPoints, 30);
    assert.equal(Object.keys(snap.catalog.factions).length, 8);
    assert.equal(Object.keys(snap.catalog.subCovenants).length, 13);
    assert.equal(Object.keys(snap.catalog.aveMujicaMembers).length, 5);
    assert.equal(Object.keys(snap.catalog.equips).length, 16);
    assert.equal(snap.catalog.equipRecipes.length, 5);
    assert.equal(Object.keys(snap.catalog.avatars).length, 6);
    assert.equal(snap.missions.length, 12);
    assert.equal(snap.nectarTreat, null);
    assert.equal(snap.settings.soundEnabled, true);
    approx(snap.settings.soundVolume, 0.45);
    assert.equal(snap.settings.cozyFloatingText, true);
    assert.ok(snap.recentLogs.length >= 1);
  });

  it('advances trips and harvests honey/pollen cleanly on tick', () => {
    const engine = createGameEngine(undefined, { rng: () => 0.99, now: 1000 });
    const events = engine.tick(4.0, 5000);
    const harvests = events.filter((e) => e.type === 'HARVEST');
    assert.equal(harvests.length, 2);
    const snap = engine.getSnapshot();
    assert.ok(snap.currencies.honey > 40);
    assert.ok(snap.currencies.pollen > 3);
    assert.equal(snap.stats.totalHarvests, 2);
    approx(snap.stats.playTimeSec, 4.0);
  });
});

describe('2. 4x3 Grid Adjacency Math', () => {
  it('computes exact 4-cardinal and 8-neighbor slots for corners, edges, and interior', () => {
    assert.deepEqual(getCardinalNeighbors(0), [1, 4]);
    assert.deepEqual(getEightNeighbors(0), [1, 4, 5]);

    assert.deepEqual(getCardinalNeighbors(1), [0, 2, 5]);
    assert.deepEqual(getEightNeighbors(1), [0, 2, 4, 5, 6]);

    assert.deepEqual(getCardinalNeighbors(5), [1, 4, 6, 9]);
    assert.deepEqual(getEightNeighbors(5), [0, 1, 2, 4, 6, 8, 9, 10]);

    assert.deepEqual(getCardinalNeighbors(11), [7, 10]);
    assert.deepEqual(getEightNeighbors(11), [6, 7, 10]);

    assert.deepEqual(getCardinalNeighbors(-1), []);
    assert.deepEqual(getEightNeighbors(12), []);
  });
});

describe('3. Swift Bee (灵巧) 4-Dir vs >=3 8-Dir Resonance & Caps', () => {
  it('boosts only 4 cardinal neighbors when <3 Swift bees are deployed', () => {
    const save = makeSave({
      flowers: [{ id: 'flower-1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('s1', 'swift', 5, { faction: 'yan' }),
        makeBee('w-card', 'worker', 1, { faction: 'kjerag' }),
        makeBee('w-diag', 'worker', 0, { faction: 'victoria' }),
      ],
    });
    const snap = createGameEngine(save).getSnapshot();
    const h = snap.computedHives['hive-1'];
    assert.equal(h.swiftCount, 1);
    assert.equal(h.swiftTier3Active, false);

    approx(snap.computedBees['w-card'].swiftAura, 0.25);
    approx(snap.computedBees['w-card'].effectiveSpeedMult, 1.25);
    approx(snap.computedBees['w-card'].effectiveCycleSec, 4.0 / 1.25);

    approx(snap.computedBees['w-diag'].swiftAura, 0);
    approx(snap.computedBees['w-diag'].effectiveSpeedMult, 1.0);

    assert.equal(h.synergyLinks.length, 1);
    assert.deepEqual(h.synergyLinks[0], { fromSlot: 5, toSlot: 1, kind: 'swift', value: 0.25 });
  });

  it('upgrades ALL Swift bees in the same hive to 8-neighbor aura when >=3 Swift bees are deployed', () => {
    const save = makeSave({
      flowers: [{ id: 'flower-1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('s1', 'swift', 5, { elite: 0, faction: 'kjerag' }),
        makeBee('s2', 'swift', 6, { elite: 1, faction: 'victoria' }),
        makeBee('s3', 'swift', 9, { elite: 2, faction: 'yan' }),
        makeBee('w-diag', 'worker', 0, { faction: 'laterano' }),
      ],
    });
    const engine = createGameEngine(save);
    const snap = engine.getSnapshot();
    const h = snap.computedHives['hive-1'];
    assert.equal(h.swiftCount, 3);
    assert.equal(h.swiftTier3Active, true);

    approx(snap.computedBees['w-diag'].swiftAura, 0.25);
    approx(snap.computedBees['w-diag'].effectiveSpeedMult, 1.0 * (1 + 0.25 + 0.08));

    approx(snap.computedBees['s1'].swiftAura, 0.4 + 0.6);
    approx(snap.computedBees['s1'].effectiveSpeedMult, 1.0 * (1 + 1.0 + 0.08));

    assert.ok(
      h.synergyLinks.some((l) => l.fromSlot === 5 && l.toSlot === 0 && l.kind === 'swift'),
    );

    const res = engine.dispatch({ type: 'UNASSIGN_BEE', beeId: 's3' });
    assert.equal(res.ok, true);
    assert.equal(res.snapshot.computedHives['hive-1'].swiftCount, 2);
    assert.equal(res.snapshot.computedHives['hive-1'].swiftTier3Active, false);
    approx(res.snapshot.computedBees['w-diag'].swiftAura, 0);
  });

  it('caps Swift neighbor aura at +220% and excludes frozen Swift bees from emitting auras', () => {
    const save = makeSave({
      hives: [makeHive({ type: 'farsight' })],
      unlockedTech: ['synergy_boost'],
      bees: [
        makeBee('center', 'worker', 5, { faction: 'kjerag' }),
        makeBee('s1', 'swift', 0, { elite: 2, faction: 'kjerag' }),
        makeBee('s2', 'swift', 1, { elite: 2, faction: 'victoria' }),
        makeBee('s3', 'swift', 2, { elite: 2, faction: 'victoria' }),
        makeBee('s4', 'swift', 4, { elite: 2, faction: 'yan' }),
        makeBee('s5', 'swift', 6, { elite: 2, faction: 'yan' }),
        makeBee('s6', 'swift', 9, { elite: 2, faction: 'laterano' }),
      ],
    });
    const snap = createGameEngine(save).getSnapshot();
    approx(snap.computedBees['center'].swiftAura, 2.2);
    approx(snap.computedBees['center'].effectiveSpeedMult, 3.68);

    const iceSave = makeSave({
      hives: [makeHive({ type: 'ice' })],
      bees: [
        makeBee('s1', 'swift', 5, { frost: 100, faction: 'victoria' }),
        makeBee('s2', 'swift', 6, { frost: 0, faction: 'yan' }),
        makeBee('s3', 'swift', 10, { frost: 0, faction: 'laterano' }),
        makeBee('w-diag-s1', 'worker', 0, { faction: 'victoria' }),
        makeBee('w-diag-s2', 'worker', 3, { faction: 'yan' }),
      ],
    });
    const iceSnap = createGameEngine(iceSave).getSnapshot();
    assert.equal(iceSnap.computedHives['hive-1'].swiftTier3Active, true);
    approx(iceSnap.computedBees['w-diag-s1'].swiftAura, 0);
    approx(iceSnap.computedBees['w-diag-s2'].swiftAura, 0.25);
  });
});

describe('4. Steadfast (坚守), Assist (助力), Precision (精准) & Worker (工蜂) Traits', () => {
  it('applies Steadfast high nectar, E1 +15%, Sun flower +20%, self frost resist & neighbor shield/thaw', () => {
    const save = makeSave({
      hives: [makeHive({ type: 'ice' })],
      flowers: [{ id: 'flower-sun', type: 'sun', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('st0', 'steadfast', 0, { elite: 0, faction: 'victoria', targetFlowerId: 'flower-sun' }),
        makeBee('w-adj0', 'worker', 1, { faction: 'yan', targetFlowerId: 'flower-sun' }),
        makeBee('st2', 'steadfast', 6, { elite: 2, faction: 'laterano', targetFlowerId: 'flower-sun' }),
        makeBee('w-diag2', 'worker', 11, { frost: 80, faction: 'aegir', targetFlowerId: 'flower-sun' }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });
    const snap = engine.getSnapshot();

    approx(snap.computedBees['st0'].netFrostPerSec, 2.7 * 0.4);
    approx(snap.computedBees['w-adj0'].netFrostPerSec, 2.7 * 0.15 - 1.5);
    approx(snap.computedBees['st2'].netFrostPerSec, 2.7 * 0.1);
    approx(snap.computedBees['w-diag2'].netFrostPerSec, 2.7 * 0.35 - 1.5);

    const expectedNectar = 14.0 * 2.6 * 1.35 * 1.0 * 1.15 * 1.2;
    const expectedHoney = expectedNectar * 0.8;
    const expectedIceHoney = expectedNectar * 0.45;
    const events = engine.tick(4.8 / 1.35 + 0.05);
    const st2Harvest = events.find((e) => e.type === 'HARVEST' && e.beeId === 'st2');
    assert.ok(st2Harvest && st2Harvest.type === 'HARVEST');
    approx(st2Harvest.honey, expectedHoney, 1e-3);
    approx(st2Harvest.iceHoney, expectedIceHoney, 1e-3);
  });

  it('applies Assist E0 4-dir, E1 8-dir, E2 global buff, Ice Honey 50% weight & Osmanthus bloom', () => {
    const save = makeSave({
      hives: [makeHive({ type: 'ice' })],
      flowers: [{ id: 'f-osm', type: 'osmanthus', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('a0', 'assist', 5, { elite: 0, faction: 'victoria', targetFlowerId: 'f-osm' }),
        makeBee('w-card', 'worker', 1, { faction: 'yan', targetFlowerId: 'f-osm' }),
        makeBee('w-diag', 'worker', 0, { faction: 'laterano', targetFlowerId: 'f-osm' }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });
    let snap = engine.getSnapshot();
    approx(snap.computedBees['w-card'].assistHoneyBuff, 0.3);
    approx(snap.computedBees['w-card'].assistPollenBuff, 0.45);
    approx(snap.computedBees['w-diag'].assistHoneyBuff, 0);

    const saveE1 = makeSave({
      ...save,
      bees: [
        makeBee('a1', 'assist', 5, { elite: 1, faction: 'victoria', targetFlowerId: 'f-osm' }),
        makeBee('w-diag', 'worker', 0, { faction: 'laterano', targetFlowerId: 'f-osm' }),
      ],
    });
    snap = createGameEngine(saveE1).getSnapshot();
    approx(snap.computedBees['w-diag'].assistHoneyBuff, 0.45);
    approx(snap.computedBees['w-diag'].assistPollenBuff, 0.7);

    const saveE2 = makeSave({
      ...save,
      bees: [
        makeBee('a2', 'assist', 5, {
          elite: 2,
          faction: 'victoria',
          targetFlowerId: 'f-osm',
          tripProgress: 0.99,
        }),
        makeBee('w-diag', 'worker', 0, {
          faction: 'laterano',
          targetFlowerId: 'f-osm',
          tripProgress: 0.5,
        }),
      ],
    });
    const eng2 = createGameEngine(saveE2, { rng: () => 0.99 });
    snap = eng2.getSnapshot();
    approx(snap.computedBees['w-diag'].assistHoneyBuff, 0.8);
    approx(snap.computedBees['w-diag'].assistPollenBuff, 1.25);
    approx(snap.computedBees['a2'].assistHoneyBuff, 0.15);
    approx(snap.computedBees['a2'].assistPollenBuff, 0.25);

    const preRate = snap.computedBees['w-diag'].estHoneyPerSec;
    eng2.tick(0.2);
    const postRate = eng2.getSnapshot().computedBees['w-diag'].estHoneyPerSec;
    approx(postRate / preRate, 1.1, 1e-3);

    const wHarvestEvents = eng2.tick(2.5);
    const wHarvest = wHarvestEvents.find((e) => e.type === 'HARVEST' && e.beeId === 'w-diag');
    assert.ok(wHarvest && wHarvest.type === 'HARVEST');
    const nectar = 6.0 * 1.0 * 1.3;
    approx(wHarvest.iceHoney, nectar * 0.45 * (1 + 0.8 * 0.5) * 1.1, 1e-3);
  });

  it('applies Precision E0/E1/E2 crits, +3 bonus crit pollen, Clover +12% crit, and E2 4-dir share', () => {
    const save = makeSave({
      flowers: [{ id: 'f-clover', type: 'clover', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('p2', 'precision', 5, {
          elite: 2,
          faction: 'victoria',
          targetFlowerId: 'f-clover',
          tripProgress: 0.95,
        }),
        makeBee('w-card', 'worker', 1, {
          faction: 'yan',
          targetFlowerId: 'f-clover',
          tripProgress: 0.95,
        }),
        makeBee('w-diag', 'worker', 0, { faction: 'aegir', targetFlowerId: 'f-clover' }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.0 });
    const snap = engine.getSnapshot();

    approx(snap.computedBees['p2'].critChance, 0.65);
    approx(snap.computedBees['p2'].critMult, 3.2);
    approx(snap.computedBees['w-card'].critChance, 0.05 + 0.15);
    approx(snap.computedBees['w-card'].critMult, 1.5 + 0.4);
    approx(snap.computedBees['w-diag'].critChance, 0.05);
    approx(snap.computedBees['w-diag'].critMult, 1.5);

    const events = engine.tick(0.5);
    const p2Harvest = events.find((e) => e.type === 'HARVEST' && e.beeId === 'p2');
    assert.ok(p2Harvest && p2Harvest.type === 'HARVEST');
    assert.equal(p2Harvest.isCrit, true);
    approx(p2Harvest.honey, 9.0 * 2.6 * 1.1 * 3.2, 1e-3);
    approx(p2Harvest.pollen, 3.5 * 2.6 * 1.3 * 3.2 + 3, 1e-3);
  });

  it('applies Worker E1 hive collaboration and E2 +20% nectar + every-5-harvests thaw perk', () => {
    const save = makeSave({
      hives: [makeHive({ type: 'ice', hasWarmer: true, warmerOn: true })],
      flowers: [{ id: 'f-gold', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('w2', 'worker', 0, {
          elite: 2,
          faction: 'victoria',
          harvestCount: 4,
          tripProgress: 0.95,
          frost: 0,
          warmImmunitySec: 10,
          targetFlowerId: 'f-gold',
        }),
        makeBee('cold-mate', 'worker', 1, {
          faction: 'yan',
          frost: 40,
          warmImmunitySec: 10,
          targetFlowerId: 'f-gold',
        }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });
    const events = engine.tick(0.3);

    const hEvent = events.find((e) => e.type === 'HARVEST' && e.beeId === 'w2');
    assert.ok(hEvent && hEvent.type === 'HARVEST');
    approx(hEvent.honey, 6.0 * 2.6 * 1.03 * 1.2 * 0.8, 1e-3);

    const warmEvent = events.find((e) => e.type === 'BEE_WARMED' && e.beeId === 'cold-mate');
    assert.ok(warmEvent && warmEvent.type === 'BEE_WARMED');
    approx(warmEvent.frostDelta, -15);
    const mate = engine.getSnapshot().bees.find((b) => b.id === 'cold-mate')!;
    approx(mate.frost, 25);
  });
});

describe('5. Farsight Hive (远见蜂箱) Multipliers & Conversion', () => {
  it('amplifies honey by 1.65x, pollen by 1.15x, and all neighbor auras by 1.15x (stacking with synergy_boost)', () => {
    const save = makeSave({
      hives: [makeHive({ type: 'farsight' })],
      unlockedTech: ['synergy_boost'],
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('s0', 'swift', 0, { faction: 'victoria', targetFlowerId: 'f1' }),
        makeBee('a0', 'assist', 5, { faction: 'yan', targetFlowerId: 'f1' }),
        makeBee('w0', 'worker', 1, { faction: 'aegir', targetFlowerId: 'f1', tripProgress: 0.95 }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });
    const snap = engine.getSnapshot();

    const auraMult = 1.15 * 1.15;
    approx(snap.computedBees['w0'].swiftAura, 0.25 * auraMult);
    approx(snap.computedBees['w0'].assistHoneyBuff, 0.3 * auraMult);
    approx(snap.computedBees['w0'].assistPollenBuff, 0.45 * auraMult);

    const events = engine.tick(0.5);
    const wHarvest = events.find((e) => e.type === 'HARVEST' && e.beeId === 'w0');
    assert.ok(wHarvest && wHarvest.type === 'HARVEST');
    approx(wHarvest.honey, 6.0 * 1.65 * (1 + 0.3 * auraMult), 1e-3);
    approx(wHarvest.pollen, 2.0 * 1.15 * (1 + 0.45 * auraMult), 1e-3);
  });

  it('converts hive type while preserving deployed bees', () => {
    const save = makeSave({
      currencies: { honey: 2000, pollen: 500, iceHoney: 0, skillPoints: 0 },
      unlockedTech: ['unlock_swift', 'unlock_farsight_hive'],
    });
    const engine = createGameEngine(save);
    const convertCost = engine.getSnapshot().pricing.convertHiveCosts.farsight;
    // Standard difficulty (1.50x): build 1130H/180P -> convert 65% = 730H/120P
    assert.deepEqual(convertCost, { honey: 730, pollen: 120 });

    const res = engine.dispatch({
      type: 'CONVERT_HIVE',
      hiveId: 'hive-1',
      targetType: 'farsight',
    });
    assert.equal(res.ok, true);
    assert.equal(res.snapshot.hives[0].type, 'farsight');
    assert.equal(res.snapshot.bees.length, 2);
    assert.equal(res.snapshot.bees[0].hiveId, 'hive-1');
    assert.equal(res.snapshot.currencies.honey, 2000 - 730);
    assert.equal(res.snapshot.currencies.pollen, 500 - 120);
  });
});

describe('6. Ice Hive (冰蜂巢) Frost Physics, Freezing & All 4 Thaw Counters', () => {
  it('builds frost 0 -> chilled (50, -30% speed) -> frozen (100, stops working)', () => {
    // 10 pre-frozen bees absorb the 10s Auto Defrost-5 valve so w1 demonstrates pure chill -> freeze physics
    const absorbers = Array.from({ length: 10 }, (_, i) =>
      makeBee(`m${i}`, 'worker', i + 1, {
        faction: 'victoria',
        frost: 100,
        targetFlowerId: 'f-frost',
      }),
    );
    const save = makeSave({
      hives: [makeHive({ type: 'ice' })],
      flowers: [{ id: 'f-frost', type: 'frost', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        ...absorbers,
        makeBee('w1', 'worker', 0, {
          faction: 'victoria',
          frost: 48,
          tripProgress: 0.25,
          targetFlowerId: 'f-frost',
        }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });

    const ev1 = engine.tick(5.0);
    assert.ok(ev1.some((e) => e.type === 'BEE_CHILLED' && e.beeId === 'w1'));
    let snap = engine.getSnapshot();
    const w1AfterChill = snap.bees.find((b) => b.id === 'w1')!;
    approx(w1AfterChill.frost, 48 + 2.7 * 5.0);
    assert.equal(snap.computedBees['w1'].frostState, 'chilled');
    approx(snap.computedBees['w1'].effectiveSpeedMult, 0.7);
    assert.ok(snap.currencies.iceHoney > 0);

    const ev2 = engine.tick(15.0);
    assert.ok(ev2.some((e) => e.type === 'BEE_FROZEN' && e.beeId === 'w1'));
    snap = engine.getSnapshot();
    const w1AfterFreeze = snap.bees.find((b) => b.id === 'w1')!;
    assert.equal(w1AfterFreeze.frost, 100);
    assert.equal(snap.computedBees['w1'].frostState, 'frozen');
    assert.equal(snap.computedBees['w1'].effectiveSpeedMult, 0);
    assert.equal(snap.computedBees['w1'].effectiveCycleSec, Infinity);
    assert.equal(snap.computedBees['w1'].estHoneyPerSec, 0);

    const w1HarvestsBefore = w1AfterFreeze.harvestCount;
    const ev3 = engine.tick(5.0);
    assert.equal(ev3.filter((e) => e.type === 'HARVEST' && e.beeId === 'w1').length, 0);
    assert.equal(
      engine.getSnapshot().bees.find((b) => b.id === 'w1')!.harvestCount,
      w1HarvestsBefore,
    );
  });

  it('supports Counter 1 (INTERACT_BEE warm/thaw + 10s immunity & PAT_HIVE cooldown)', () => {
    const save = makeSave({
      hives: [makeHive({ type: 'ice' })],
      bees: [makeBee('w1', 'worker', 0, { frost: 100 })],
    });
    const engine = createGameEngine(save, { rng: () => 0.5 });

    const r1 = engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' });
    assert.equal(r1.ok, true);
    assert.ok(r1.events.some((e) => e.type === 'BEE_WARMED' && e.frostDelta === -40 && e.thawed));
    assert.equal(r1.snapshot.bees[0].frost, 60);
    assert.equal(r1.snapshot.bees[0].warmImmunitySec, 10);

    engine.tick(5.0);
    assert.equal(engine.getSnapshot().bees[0].frost, 60);

    const pat1 = engine.dispatch({ type: 'PAT_HIVE', hiveId: 'hive-1' });
    assert.equal(pat1.ok, true);
    assert.equal(pat1.snapshot.bees[0].frost, 45);
    assert.equal(pat1.snapshot.hives[0].patCooldownSec, 5);

    const pat2 = engine.dispatch({ type: 'PAT_HIVE', hiveId: 'hive-1' });
    assert.equal(pat2.ok, false);

    engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' });
    engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' });
    assert.equal(engine.getSnapshot().bees[0].frost, 0);

    const petRes = engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' });
    assert.equal(petRes.ok, true);
    assert.ok(petRes.events.some((e) => e.type === 'BEE_PETTED' && e.honeyBonus >= 3));
  });

  it('supports Counter 3 (Originium Warmer install/toggle + Heat Pulse) and Counter 4 (Anti-Frost Tech & 20s Thermostat auto-thaw)', () => {
    const save = makeSave({
      currencies: { honey: 1000, pollen: 0, iceHoney: 100, skillPoints: 10 },
      unlockedTech: ['unlock_steadfast', 'unlock_ice_hive', 'unlock_warmer'],
      hives: [makeHive({ type: 'ice' })],
      bees: [makeBee('w1', 'worker', 0, { frost: 95 })],
    });
    const engine = createGameEngine(save);

    const buyRes = engine.dispatch({ type: 'BUY_WARMER', hiveId: 'hive-1' });
    assert.equal(buyRes.ok, true);
    assert.equal(buyRes.snapshot.hives[0].hasWarmer, true);
    assert.equal(buyRes.snapshot.hives[0].warmerOn, true);
    approx(buyRes.snapshot.computedBees['w1'].netFrostPerSec, 2.7 * 0.35);

    const offRes = engine.dispatch({ type: 'TOGGLE_WARMER', hiveId: 'hive-1' });
    assert.equal(offRes.snapshot.hives[0].warmerOn, false);
    approx(offRes.snapshot.computedBees['w1'].netFrostPerSec, 2.7);

    const pulseRes = engine.dispatch({ type: 'TRIGGER_HEAT_PULSE', hiveId: 'hive-1' });
    assert.equal(pulseRes.ok, true);
    assert.equal(pulseRes.snapshot.bees[0].frost, 35);
    assert.equal(pulseRes.snapshot.hives[0].heatPulseCooldownSec, 30);
    assert.equal(engine.dispatch({ type: 'TRIGGER_HEAT_PULSE', hiveId: 'hive-1' }).ok, false);

    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'frost_coating' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'kjerag_thermostat' }).ok, true);

    engine.dispatch({ type: 'TOGGLE_WARMER', hiveId: 'hive-1' });
    approx(engine.getSnapshot().computedBees['w1'].netFrostPerSec, 2.7 * 0.35 * 0.65 * 0.5);

    const absorbers = Array.from({ length: 10 }, (_, i) =>
      makeBee(`f-abs-${i}`, 'worker', i + 2, { frost: 100 }),
    );
    const frozenSave = makeSave({
      unlockedTech: [
        'unlock_steadfast',
        'unlock_ice_hive',
        'unlock_warmer',
        'frost_coating',
        'kjerag_thermostat',
      ],
      hives: [makeHive({ type: 'ice' })],
      bees: [
        ...absorbers,
        makeBee('w-click', 'worker', 0, { frost: 100 }),
        makeBee('w-auto', 'worker', 1, { frost: 100 }),
      ],
    });
    const engTherm = createGameEngine(frozenSave);
    const clickRes = engTherm.dispatch({ type: 'WARM_BEE', beeId: 'w-click' });
    assert.equal(clickRes.ok, true);
    assert.equal(clickRes.snapshot.bees.find((b) => b.id === 'w-click')!.frost, 40);

    const thermEvents = engTherm.tick(20.0);
    assert.ok(
      thermEvents.some((e) => e.type === 'BEE_WARMED' && e.beeId === 'w-auto' && e.thawed),
    );
    assert.equal(engTherm.getSnapshot().bees.find((b) => b.id === 'w-auto')!.frost, 40);
  });

  it('thaws bees at -12/s when moved to a non-ice hive or reserve bench', () => {
    const save = makeSave({
      bees: [makeBee('w1', 'worker', 0, { frost: 60 })],
    });
    const engine = createGameEngine(save);
    approx(engine.getSnapshot().computedBees['w1'].netFrostPerSec, -12);
    engine.tick(3.0);
    approx(engine.getSnapshot().bees[0].frost, 24);
    engine.tick(3.0);
    approx(engine.getSnapshot().bees[0].frost, 0);
  });
});

describe('7. Shop Escalating Pricing, Tech Tree Prerequisites & Evolution', () => {
  it('matches exact escalating curves for Skill Points, Bee Recruits & Hive Builds', () => {
    assert.deepEqual(
      [0, 1, 2, 3, 4, 5].map((n) => getSkillPointHoneyCost(n)),
      [50, 71, 101, 143, 203, 289],
    );
    assert.deepEqual(
      [0, 1, 2, 3].map((m) => getSkillPointIceCost(m)),
      [35, 51, 74, 107],
    );
    assert.equal(getBeeRecruitCost('worker', 0), 25);
    assert.equal(getBeeRecruitCost('worker', 4), 39);
    assert.equal(getBeeRecruitCost('worker', 9), 69);
    assert.equal(getHiveBuildCost('standard', 1).honey, 180);
    assert.equal(getHiveBuildCost('standard', 2).honey, 270);
    assert.equal(getHiveBuildCost('standard', 3).honey, 390);
    assert.equal(getHiveBuildCost('standard', 4).honey, 580);
    assert.equal(getHiveBuildCost('standard', 8).honey, 2800);
  });

  it('enforces shop purchases, Ice Honey skill point unlock, and full Tech Tree prereqs', () => {
    const save = makeSave({
      currencies: { honey: 5000, pollen: 500, iceHoney: 500, skillPoints: 0 },
    });
    const engine = createGameEngine(save);

    assert.equal(
      engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'iceHoney' }).ok,
      false,
    );

    // Standard difficulty (1.50x) with v2.1 §9.6 early ramp: n=0 -> 50 (1.0x), n=1 -> 82 (1.15x), n=2 -> 131 (1.30x), n=3 -> 215 (1.50x)
    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' }).ok, true);
    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' }).ok, true);
    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' }).ok, true);
    assert.equal(engine.getSnapshot().currencies.skillPoints, 3);
    assert.equal(engine.getSnapshot().currencies.honey, 5000 - (50 + 82 + 131));
    assert.equal(engine.getSnapshot().pricing.skillPointHoneyCost, 215);

    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_assist' }).ok, false);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_ice_hive' }).ok, false);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_e2' }).ok, false);

    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_steadfast' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_ice_hive' }).ok, true);
    assert.equal(engine.getSnapshot().pricing.skillPointIceUnlocked, true);

    // Ice Honey skill points on standard (1.50x): round(35*1.5)=53, next round(51*1.5)=77
    const iceBuy = engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'iceHoney' });
    assert.equal(iceBuy.ok, true);
    assert.equal(iceBuy.snapshot.currencies.iceHoney, 500 - 53);
    assert.equal(iceBuy.snapshot.pricing.skillPointIceCost, 77);

    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'iceHoney' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_assist' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_assist' }).ok, false);
  });

  it('enforces E0 -> E1 -> E2 evolution gates, costs, events, equip slot expansion, and multipliers', () => {
    const save = makeSave({
      currencies: { honey: 2000, pollen: 500, iceHoney: 200, skillPoints: 10 },
      bees: [makeBee('w1', 'worker', 0)],
    });
    const engine = createGameEngine(save);
    assert.equal(engine.getSnapshot().computedBees['w1'].maxEquipSlots, 1);

    assert.equal(engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' }).ok, false);

    // Standard difficulty (1.50x): worker E1 = 180H / 53P, E2 = 975H / 300P / 68IH
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_e1' }).ok, true);
    const e1Res = engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' });
    assert.equal(e1Res.ok, true);
    assert.equal(e1Res.snapshot.bees[0].elite, 1);
    assert.equal(e1Res.snapshot.computedBees['w1'].maxEquipSlots, 2);
    assert.ok(e1Res.events.some((e) => e.type === 'BEE_EVOLVED' && e.newElite === 1));
    assert.equal(e1Res.snapshot.currencies.honey, 2000 - 180);
    assert.equal(e1Res.snapshot.currencies.pollen, 500 - 53);
    approx(e1Res.snapshot.computedBees['w1'].effectiveSpeedMult, 1.15);

    assert.equal(engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' }).ok, false);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_steadfast' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_ice_hive' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_e2' }).ok, true);

    const e2Res = engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' });
    assert.equal(e2Res.ok, true);
    assert.equal(e2Res.snapshot.bees[0].elite, 2);
    assert.equal(e2Res.snapshot.computedBees['w1'].maxEquipSlots, 3);
    assert.equal(e2Res.snapshot.currencies.iceHoney, 200 - 68);
    approx(e2Res.snapshot.computedBees['w1'].effectiveSpeedMult, 1.35);

    assert.equal(engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' }).ok, false);
  });
});

describe('8. Max 9 Hives, 12 Slots/Hive, Reserve Bench, Flowers & Airdrops', () => {
  it('expands hive cap 2 -> 4 -> 6 -> 9, enforces max 9 hives, and routes 13th bee to reserve bench', () => {
    const save = makeSave({
      currencies: { honey: 1_000_000, pollen: 100_000, iceHoney: 10_000, skillPoints: 10 },
    });
    const engine = createGameEngine(save);

    assert.equal(engine.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' }).ok, true);
    assert.equal(engine.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' }).ok, false);

    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'hive_cap_4' }).ok, true);
    assert.equal(engine.getSnapshot().hiveCap, 4);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'hive_cap_6' }).ok, true);
    assert.equal(engine.getSnapshot().hiveCap, 6);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'hive_cap_9' }).ok, true);
    assert.equal(engine.getSnapshot().hiveCap, 9);

    for (let i = 3; i <= 9; i++) {
      const r = engine.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' });
      assert.equal(r.ok, true);
      assert.equal(r.snapshot.hives.length, i);
    }
    assert.equal(engine.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' }).ok, false);

    for (let i = 0; i < HIVE_SLOTS - 2; i++) {
      const r = engine.dispatch({
        type: 'RECRUIT_BEE',
        beeType: 'worker',
        targetHiveId: 'hive-1',
      });
      assert.equal(r.ok, true);
    }
    assert.equal(engine.getSnapshot().computedHives['hive-1'].beeCount, HIVE_SLOTS);

    const benchRes = engine.dispatch({
      type: 'RECRUIT_BEE',
      beeType: 'worker',
      targetHiveId: 'hive-1',
    });
    assert.equal(benchRes.ok, true);
    const benched = benchRes.snapshot.bees[benchRes.snapshot.bees.length - 1];
    assert.equal(benched.hiveId, null);
    assert.equal(benched.slotIndex, null);

    const swapRes = engine.dispatch({ type: 'SWAP_SLOTS', hiveId: 'hive-1', slotA: 0, slotB: 11 });
    assert.equal(swapRes.ok, true);
    const placeRes = engine.dispatch({
      type: 'PLACE_BEE',
      beeId: benched.id,
      hiveId: 'hive-1',
      slotIndex: 0,
    });
    assert.equal(placeRes.ok, true);
    assert.equal(placeRes.snapshot.bees.find((b) => b.id === benched.id)!.slotIndex, 0);
    assert.equal(placeRes.snapshot.computedHives['hive-1'].beeCount, HIVE_SLOTS);
  });

  it('enforces MAX_FLOWERS = 12, floral abundance up to +55%, affinity weights & flower removal', () => {
    const save = makeSave({
      currencies: { honey: 50_000, pollen: 10_000, iceHoney: 0, skillPoints: 0 },
    });
    const engine = createGameEngine(save);

    const types: FlowerEntity['type'][] = [
      'gold',
      'sun',
      'clover',
      'frost',
      'osmanthus',
      'gold',
      'sun',
      'clover',
      'frost',
      'osmanthus',
    ];
    for (const ft of types) {
      assert.equal(engine.dispatch({ type: 'PLANT_FLOWER', flowerType: ft }).ok, true);
    }
    const snap = engine.getSnapshot();
    assert.equal(snap.flowers.length, MAX_FLOWERS);
    approx(snap.floralAbundanceBonus, 0.55);

    assert.equal(engine.dispatch({ type: 'PLANT_FLOWER', flowerType: 'gold' }).ok, false);

    const iceHive: HiveEntity = { ...snap.hives[0], type: 'ice' };
    const frostFlower = snap.flowers.find((f) => f.type === 'frost')!;
    const cloverFlower = snap.flowers.find((f) => f.type === 'clover')!;
    const sunFlower = snap.flowers.find((f) => f.type === 'sun')!;
    const osmanthusFlower = snap.flowers.find((f) => f.type === 'osmanthus')!;
    assert.equal(getFlowerAffinityWeight(makeBee('b', 'worker', 0), iceHive, frostFlower), 2.5);
    assert.equal(
      getFlowerAffinityWeight(makeBee('b', 'precision', 0), snap.hives[0], cloverFlower),
      2.2,
    );
    assert.equal(
      getFlowerAffinityWeight(makeBee('b', 'steadfast', 0), snap.hives[0], sunFlower),
      2.0,
    );
    assert.equal(
      getFlowerAffinityWeight(makeBee('b', 'assist', 0), snap.hives[0], osmanthusFlower),
      2.2,
    );

    const remRes = engine.dispatch({ type: 'REMOVE_FLOWER', flowerId: 'flower-1' });
    assert.equal(remRes.ok, true);
    assert.ok(remRes.snapshot.bees.every((b) => b.targetFlowerId !== 'flower-1'));
  });

  it('spawns and claims Closure honey airdrop and handles dismiss/layout/settings/pause/reset', () => {
    const engine = createGameEngine(undefined, { rng: () => 0.0, now: 1000 });
    assert.equal(engine.getSnapshot().airdrop, null);
    assert.equal(engine.dispatch({ type: 'CLAIM_AIRDROP' }).ok, false);

    const events = engine.tick(121.0, 122_000);
    assert.ok(events.some((e) => e.type === 'AIRDROP_SPAWNED'));
    const snapWithDrop = engine.getSnapshot();
    assert.ok(snapWithDrop.airdrop !== null);

    const honeyBefore = snapWithDrop.currencies.honey;
    const claimRes = engine.dispatch({ type: 'CLAIM_AIRDROP' });
    assert.equal(claimRes.ok, true);
    assert.equal(claimRes.snapshot.airdrop, null);
    assert.ok(claimRes.snapshot.currencies.honey > honeyBefore);
    assert.ok(claimRes.events.some((e) => e.type === 'AIRDROP_CLAIMED'));

    const dismiss1 = engine.dispatch({ type: 'DISMISS_BEE', beeId: 'bee-2' });
    assert.equal(dismiss1.ok, true);
    assert.equal(dismiss1.snapshot.bees.length, 1);
    assert.equal(engine.dispatch({ type: 'DISMISS_BEE', beeId: 'bee-1' }).ok, false);

    assert.equal(
      engine.dispatch({ type: 'MOVE_HIVE_POS', hiveId: 'hive-1', pos: { x: 2.0, y: -1.0 } }).ok,
      true,
    );
    assert.equal(engine.getSnapshot().hives[0].pos.x, 0.96);
    assert.equal(engine.getSnapshot().hives[0].pos.y, 0.06);

    assert.equal(
      engine.dispatch({ type: 'RENAME_HIVE', hiveId: 'hive-1', name: '合霜博士专属蜂箱' }).ok,
      true,
    );
    assert.equal(engine.getSnapshot().hives[0].name, '合霜博士专属蜂箱');

    assert.equal(
      engine.dispatch({ type: 'UPDATE_SETTINGS', patch: { petScale: 1.4, layoutLocked: true } }).ok,
      true,
    );
    assert.equal(engine.getSnapshot().settings.petScale, 1.4);
    assert.equal(engine.getSnapshot().settings.layoutLocked, true);

    engine.dispatch({ type: 'SET_PAUSED', paused: true });
    assert.equal(engine.tick(10.0).length, 0);

    const resetRes = engine.dispatch({ type: 'RESET_SAVE' });
    assert.equal(resetRes.ok, true);
    assert.equal(resetRes.snapshot.currencies.honey, 30);
    assert.equal(resetRes.snapshot.bees.length, 2);
    assert.equal(resetRes.snapshot.paused, false);
  });
});

describe('9. Save/Load Round-Trip, Tech Tree & Offline Progress', () => {
  it('round-trips JSON save cleanly without ID collisions', () => {
    const engine1 = createGameEngine(
      makeSave({
        currencies: { honey: 1000, pollen: 200, iceHoney: 50, skillPoints: 5 },
        unlockedTech: ['unlock_swift', 'unlock_e1'],
      }),
      { rng: () => 0.5 },
    );
    assert.equal(engine1.dispatch({ type: 'RECRUIT_BEE', beeType: 'swift' }).ok, true);
    assert.equal(engine1.dispatch({ type: 'PLANT_FLOWER', flowerType: 'clover' }).ok, true);

    const exported = JSON.parse(JSON.stringify(engine1.exportSave())) as GameSaveData;
    const engine2 = createGameEngine(exported, { rng: () => 0.5 });

    assert.equal(engine2.getSnapshot().bees.length, engine1.getSnapshot().bees.length);
    assert.equal(engine2.getSnapshot().flowers.length, engine1.getSnapshot().flowers.length);
    assert.deepEqual(engine2.getSnapshot().unlockedTech, ['unlock_swift', 'unlock_e1']);

    const afterRecruit = engine2.dispatch({ type: 'RECRUIT_BEE', beeType: 'worker' });
    assert.equal(afterRecruit.ok, true);
    const ids = new Set(afterRecruit.snapshot.bees.map((b) => b.id));
    assert.equal(ids.size, afterRecruit.snapshot.bees.length);
  });

  it('applies offline progress with 60s threshold, 8h cap, 0.75x efficiency, and Ice Hive frost cap 70', () => {
    const save = makeSave({
      hives: [makeHive({ type: 'ice', heatPulseCooldownSec: 25, patCooldownSec: 5 })],
      flowers: [{ id: 'f-frost', type: 'frost', pos: { x: 0.5, y: 0.8 } }],
      bees: [makeBee('w1', 'worker', 0, { frost: 10, targetFlowerId: 'f-frost' })],
    });
    const engine = createGameEngine(save);

    assert.equal(engine.applyOfflineProgress(60), null);
    assert.equal(engine.getSnapshot().offlineReport, null);

    const preSnap = engine.getSnapshot();
    const expectedRates = preSnap.rates;

    const report = engine.applyOfflineProgress(36_000);
    assert.ok(report !== null);
    assert.equal(report.elapsedSec, 36_000);
    assert.equal(report.cappedSec, 28_800);
    approx(report.honeyGained, expectedRates.honeyPerSec * 28_800 * 0.75, 1e-2);
    approx(report.pollenGained, expectedRates.pollenPerSec * 28_800 * 0.75, 1e-2);
    approx(report.iceHoneyGained, expectedRates.iceHoneyPerSec * 28_800 * 0.75, 1e-2);

    const postSnap = engine.getSnapshot();
    assert.equal(postSnap.bees[0].frost, 70);
    assert.equal(postSnap.hives[0].heatPulseCooldownSec, 0);
    assert.equal(postSnap.hives[0].patCooldownSec, 0);
    assert.ok(postSnap.offlineReport !== null);

    const dismiss = engine.dispatch({ type: 'DISMISS_OFFLINE_REPORT' });
    assert.equal(dismiss.ok, true);
    assert.equal(dismiss.snapshot.offlineReport, null);
  });

  it('unlocks all 18 tech nodes with exactly 30 points and applies hive_cap_6 & hive_cap_9 global bonuses', () => {
    const save = makeSave({
      currencies: { honey: 0, pollen: 0, iceHoney: 0, skillPoints: 30 },
      hives: [makeHive({ type: 'ice' })],
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [makeBee('w1', 'worker', 0, { targetFlowerId: 'f1' })],
    });
    const engine = createGameEngine(save);
    const baseRates = engine.getSnapshot().rates;

    const unlockOrder: TechNodeId[] = [
      'unlock_swift',
      'unlock_steadfast',
      'unlock_assist',
      'draft_expansion',
      'unlock_precision',
      'unlock_e1',
      'synergy_boost',
      'equip_workshop',
      'unlock_farsight_hive',
      'unlock_ice_hive',
      'unlock_e2',
      'avemujica_protocol',
      'unlock_warmer',
      'frost_coating',
      'kjerag_thermostat',
      'hive_cap_4',
      'hive_cap_6',
      'hive_cap_9',
    ];
    for (const techId of unlockOrder) {
      const r = engine.dispatch({ type: 'UNLOCK_TECH', techId });
      assert.equal(r.ok, true, `Expected ${techId} to unlock cleanly, got: ${r.error}`);
    }

    const finalSnap = engine.getSnapshot();
    assert.equal(finalSnap.unlockedTech.length, 18);
    assert.equal(finalSnap.currencies.skillPoints, 0);
    assert.equal(finalSnap.pricing.draftSlotCount, 4);
    assert.equal(finalSnap.draftOffers.length, 4);
    assert.equal(finalSnap.pricing.equipWorkshopUnlocked, true);
    assert.equal(finalSnap.pricing.aveMujicaUnlocked, true);
    // avemujica_protocol gifted mask_avemujica + cucumber_mortis, equip_workshop gifted a pending 3-pick-1 crate!
    assert.ok(finalSnap.equipInventory.some((e) => e.itemId === 'mask_avemujica'));
    assert.ok(finalSnap.equipInventory.some((e) => e.itemId === 'cucumber_mortis'));
    assert.equal(finalSnap.pendingEquipChoices?.length, 3);
    approx(finalSnap.rates.honeyPerSec / baseRates.honeyPerSec, 1.1 * 1.15, 1e-4);
    approx(finalSnap.rates.pollenPerSec / baseRates.pollenPerSec, 1.15, 1e-4);
    approx(finalSnap.rates.iceHoneyPerSec / baseRates.iceHoneyPerSec, 1.15, 1e-4);
  });

  it('sanitizes duplicate slots, invalid selectedHiveId, and stale flower targets on save load', () => {
    const corrupt = makeSave({
      selectedHiveId: 'nonexistent-hive',
      bees: [
        makeBee('b1', 'worker', 0, { targetFlowerId: 'missing-flower' }),
        makeBee('b2', 'worker', 0, { targetFlowerId: 'flower-1' }),
      ],
    });
    const engine = createGameEngine(corrupt);
    const snap = engine.getSnapshot();
    assert.equal(snap.selectedHiveId, 'hive-1');
    assert.equal(snap.bees[0].slotIndex, 0);
    assert.ok(snap.bees[0].targetFlowerId !== 'missing-flower');
    assert.equal(snap.bees[1].hiveId, null);
    assert.equal(snap.bees[1].slotIndex, null);
  });
});

// ============================================================
// v2.0 Stronghold Protocol, Equipment, Ave Mujica & Avatar Suites
// ============================================================

describe('10. v1 -> v2 Lossless Save Migration', () => {
  it('migrates legacy version 1 saves seamlessly without losing any currencies, hives, bees, or tech', () => {
    const legacyV1Save = {
      version: 1,
      savedAt: 500_000,
      currencies: { honey: 4321, pollen: 210, iceHoney: 55, skillPoints: 4 },
      hives: [
        {
          id: 'hive-1',
          name: '合霜老蜂箱',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: true,
          warmerOn: true,
          heatPulseCooldownSec: 5,
          patCooldownSec: 0,
        },
      ],
      bees: [
        {
          id: 'bee-1',
          type: 'steadfast',
          elite: 1,
          hiveId: 'hive-1',
          slotIndex: 2,
          frost: 15,
          warmImmunitySec: 0,
          frozenDurationSec: 0,
          tripProgress: 0.4,
          targetFlowerId: 'flower-1',
          harvestCount: 42,
          petCount: 7,
        },
      ],
      flowers: [{ id: 'flower-1', type: 'frost', pos: { x: 0.6, y: 0.85 } }],
      unlockedTech: ['unlock_steadfast', 'unlock_ice_hive', 'unlock_warmer'],
      settings: {
        alwaysOnTop: true,
        clickThroughLock: false,
        layoutLocked: true,
        petHidden: false,
        muted: false,
        showSpeechBubbles: true,
        showFrostAlerts: true,
        petScale: 1.2,
      },
      stats: {
        totalHoneyEarned: 9999,
        totalPollenEarned: 500,
        totalIceHoneyEarned: 120,
        totalHarvests: 100,
        totalCrits: 10,
        totalPets: 7,
        totalThaws: 3,
        skillPointsBoughtHoney: 4,
        skillPointsBoughtIce: 1,
        playTimeSec: 1200,
      },
      selectedHiveId: 'hive-1',
    } as unknown as GameSaveData;

    const engine = createGameEngine(legacyV1Save, { rng: () => 0.4, now: 600_000 });
    const snap = engine.getSnapshot();

    assert.equal(snap.version, 2);
    assert.equal(snap.currencies.honey, 4321);
    assert.equal(snap.currencies.iceHoney, 55);
    assert.equal(snap.hives[0].name, '合霜老蜂箱');
    assert.deepEqual(snap.hives[0].covenantStacks, {});
    assert.equal(snap.hives[0].fever, 0);
    assert.equal(snap.bees[0].faction, 'rhodes');
    assert.equal(snap.bees[0].subTrait, null);
    assert.deepEqual(snap.bees[0].equipIds, []);
    assert.equal(snap.bees[0].harvestCount, 42);
    assert.equal(snap.freeRefreshes, 2);
    assert.equal(snap.draftOffers.length, 3);
    assert.deepEqual(snap.equipInventory, []);
    assert.equal(snap.settings.layoutLocked, true);
    assert.equal(snap.settings.avatarId, 'doctor');
    assert.equal(snap.settings.showAvatar, true);
    assert.deepEqual(snap.settings.avatarPos, { x: 0.7, y: 0.86 });
    assert.equal(snap.stats.totalDraftPurchases, 0);
    assert.equal(snap.stats.totalFeverTriggers, 0);
  });
});

describe('11. All 7 Core Covenants + Rhodes Escort & Ave Mujica FEVER', () => {
  it('activates Rhodes baseline escort (+3%/bee) and Kjerag (3/6) frost-to-iceHoney & Ice Break', () => {
    // Test Rhodes escort: 2 Rhodes bees => +6% all yield vs 0 Rhodes bees
    const rhodesSnap = createGameEngine(
      makeSave({
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: [
          makeBee('r1', 'worker', 0, { faction: 'rhodes', targetFlowerId: 'f1' }),
          makeBee('r2', 'worker', 1, { faction: 'rhodes', targetFlowerId: 'f1' }),
        ],
      }),
    ).getSnapshot();
    const nonRhodesSnap = createGameEngine(
      makeSave({
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: [
          makeBee('r1', 'worker', 0, { faction: 'victoria', targetFlowerId: 'f1' }),
          makeBee('r2', 'worker', 1, { faction: 'yan', targetFlowerId: 'f1' }),
        ],
      }),
    ).getSnapshot();
    approx(rhodesSnap.rates.honeyPerSec / nonRhodesSnap.rates.honeyPerSec, 1.06, 1e-4);

    // Kjerag (3): -45% frost rate for kjerag bees, 1.75x iceHoney
    const k3Save = makeSave({
      hives: [makeHive({ type: 'ice', covenantStacks: { kjerag: 10 } })],
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('k1', 'worker', 0, { faction: 'kjerag', targetFlowerId: 'f1' }),
        makeBee('k2', 'worker', 1, { faction: 'kjerag', targetFlowerId: 'f1' }),
        makeBee('k3', 'worker', 2, { faction: 'kjerag', targetFlowerId: 'f1' }),
      ],
    });
    const k3Snap = createGameEngine(k3Save).getSnapshot();
    const k3Status = k3Snap.computedHives['hive-1'].activeCoreCovenants.find(
      (c) => c.id === 'kjerag',
    )!;
    assert.equal(k3Status.tier, 1);
    approx(k3Snap.computedBees['k1'].netFrostPerSec, 2.7 * 0.55);

    // Kjerag (6): ignores chill slowdown, frost amplifies iceHoney, and hitting 100 triggers Ice Break!
    const k6Bees = [0, 1, 2, 3, 4, 5].map((slot) =>
      makeBee(`k${slot}`, 'worker', slot, {
        faction: 'kjerag',
        frost: slot === 0 ? 98 : 60,
        targetFlowerId: 'f1',
      }),
    );
    const k6Eng = createGameEngine(
      makeSave({
        hives: [makeHive({ type: 'ice' })],
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: k6Bees,
      }),
      { rng: () => 0.99 },
    );
    const k6Snap = k6Eng.getSnapshot();
    // Chilled bee (frost 60) has NO -30% slowdown under Kjerag (6)!
    approx(k6Snap.computedBees['k1'].effectiveSpeedMult, 1.0);
    // Tick 2s -> k0 hits 100 (at 2.7*0.55 = 1.485/s -> +2.97 frost) -> Ice Break triggers instead of freezing!
    const events = k6Eng.tick(2.0);
    assert.ok(events.some((e) => e.type === 'BEE_WARMED' && e.beeId === 'k0' && e.thawed));
    assert.equal(events.some((e) => e.type === 'BEE_FROZEN' && e.beeId === 'k0'), false);
    const k0After = k6Eng.getSnapshot().bees.find((b) => b.id === 'k0')!;
    assert.equal(k0After.frost, 0);
    assert.ok(k0After.warmImmunitySec > 0);
    assert.ok(k6Eng.getSnapshot().currencies.iceHoney > 0);
  });

  it('activates Victoria (3/6) equip bonus, Royal Forge 2x on advanced/combo, and harvest equip drop', () => {
    const advHammer = makeEquip('eq-h', 'hammer', 'advanced');
    const v6Bees = [0, 1, 2, 3, 4, 5].map((slot) =>
      makeBee(`v${slot}`, 'worker', slot, {
        faction: 'victoria',
        elite: 2,
        equipIds: slot === 0 ? ['eq-h'] : [],
        tripProgress: slot === 0 ? 0.98 : 0.0,
        targetFlowerId: 'f1',
      }),
    );
    const eng = createGameEngine(
      makeSave({
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: v6Bees,
        equipInventory: [advHammer],
      }),
      { rng: () => 0.01 }, // < 0.10 drop chance triggers equip_drop!
    );
    const snap = eng.getSnapshot();
    const vStatus = snap.computedHives['hive-1'].activeCoreCovenants.find(
      (c) => c.id === 'victoria',
    )!;
    assert.equal(vStatus.tier, 2);
    // Royal Forge 2x on Advanced Hammer: honeyDelta 0.65*2=1.30 (nectarMult=2.30), flatAdd 8*2=16!
    approx(snap.computedBees['v0'].equipBonuses.nectarMult, 2.3);
    approx(snap.computedBees['v0'].equipBonuses.nectarFlatAdd, 16);

    const events = eng.tick(0.3);
    assert.ok(events.some((e) => e.type === 'equip_drop' && e.source === 'harvest'));
    assert.equal(eng.getSnapshot().equipInventory.length, 2);
  });

  it('activates Kazimierz (3/6) speed/crit and +35% trip jump on crit', () => {
    const kazBees = [0, 1, 2, 3, 4, 5].map((slot) =>
      makeBee(`kz${slot}`, 'worker', slot, {
        faction: 'kazimierz',
        tripProgress: slot === 0 ? 0.96 : 0,
        targetFlowerId: 'f1',
      }),
    );
    const eng = createGameEngine(
      makeSave({
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: kazBees,
      }),
      { rng: () => 0.0 }, // guaranteed crit!
    );
    const snap = eng.getSnapshot();
    approx(snap.computedBees['kz0'].effectiveSpeedMult, 1.45);
    approx(snap.computedBees['kz0'].critChance, 0.05 + 0.25);
    approx(snap.computedBees['kz0'].critMult, 1.5 + 0.75);

    eng.tick(0.2);
    const kz0After = eng.getSnapshot().bees.find((b) => b.id === 'kz0')!;
    // After completing harvest + crit jump, tripProgress leaps ahead by >= +0.35!
    assert.ok(kz0After.tripProgress >= 0.35);
  });

  it('activates Yan (3/6) stack growth (+2/harvest), soft-cap scaling, and Osmanthus resonance', () => {
    const yanBees = [0, 1, 2, 3, 4, 5].map((slot) =>
      makeBee(`y${slot}`, 'worker', slot, {
        faction: 'yan',
        tripProgress: slot === 0 ? 0.95 : 0,
        targetFlowerId: 'f-osm',
      }),
    );
    const eng = createGameEngine(
      makeSave({
        hives: [makeHive({ covenantStacks: { yan: 50 } })],
        flowers: [
          { id: 'f-osm', type: 'osmanthus', pos: { x: 0.5, y: 0.8 } },
          { id: 'f-osm2', type: 'osmanthus', pos: { x: 0.6, y: 0.8 } },
        ],
        bees: yanBees,
      }),
      { rng: () => 0.99 },
    );
    const events = eng.tick(0.4);
    const stackEv = events.find((e) => e.type === 'covenant_stack' && e.faction === 'yan');
    assert.ok(stackEv && stackEv.type === 'covenant_stack');
    assert.equal(stackEv.delta, 2); // Yan (6) gains +2 stacks per harvest
    assert.equal(stackEv.totalStacks, 52);
  });

  it('activates Aegir (3/6) non-recursive aura/equip share and 12s tidal synchronized harvest wave', () => {
    const wing = makeEquip('eq-w', 'wing', 'base');
    const aegirBees = [0, 1, 2, 3, 4, 5].map((slot) =>
      makeBee(`ae${slot}`, 'worker', slot, {
        faction: 'aegir',
        equipIds: slot === 0 ? ['eq-w'] : [],
        targetFlowerId: 'f1',
      }),
    );
    const eng = createGameEngine(
      makeSave({
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: aegirBees,
        equipInventory: [wing],
      }),
      { rng: () => 0.99 },
    );
    const snap = eng.getSnapshot();
    // ae1 shares 55% of avg of other 5 Aegir bees' wing (+0.28 / 5 * 0.55 = +0.0308 speed!)
    approx(snap.computedBees['ae1'].effectiveSpeedMult, 1 + (0.28 / 5) * 0.55, 1e-4);
    assert.equal(snap.computedBees['ae1'].visualAura, 'tidal');

    // Tick 12s -> triggers aegir_wave event!
    const events = eng.tick(12.2);
    const wave = events.find((e) => e.type === 'aegir_wave');
    assert.ok(wave && wave.type === 'aegir_wave');
    assert.equal(wave.beeIds.length, 6);
    assert.ok(wave.totalHoney > 0);
  });

  it('activates Laterano (3/6) ammo volley (+120% pollen / +40% honey) and shared reload', () => {
    const latBees = [0, 1, 2, 3, 4, 5].map((slot) =>
      makeBee(`lt${slot}`, 'worker', slot, {
        faction: 'laterano',
        ammoCharge: slot === 0 ? 2 : 0, // next harvest hits 3 -> fires volley!
        tripProgress: slot === 0 ? 0.96 : 0,
        targetFlowerId: 'f1',
      }),
    );
    const eng = createGameEngine(
      makeSave({
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: latBees,
      }),
      { rng: () => 0.99 },
    );
    const events = eng.tick(0.3);
    const volley = events.find(
      (e) => e.type === 'HARVEST' && e.beeId === 'lt0' && e.ammoVolley === true,
    );
    assert.ok(volley && volley.type === 'HARVEST');
    // Shared reload gave other Laterano bees +0.5 ammo
    approx(eng.getSnapshot().bees.find((b) => b.id === 'lt1')!.ammoCharge ?? 0, 0.5);
  });

  it('activates Ave Mujica (2/5), Timoris moonlighting, FEVER 15s x2.20 ice-shatter, and Gothic aura', () => {
    const aveBees: BeeEntity[] = [
      makeBee('m-ob', 'assist', 0, { faction: 'avemujica', aveMujicaMember: 'oblivionis', frost: 100 }),
      makeBee('m-do', 'swift', 1, { faction: 'avemujica', aveMujicaMember: 'doloris', frost: 70 }),
      makeBee('m-mo', 'steadfast', 2, { faction: 'avemujica', aveMujicaMember: 'mortis', frost: 100 }),
      makeBee('m-ti', 'swift', 4, { faction: 'avemujica', aveMujicaMember: 'timoris', frost: 0 }),
      makeBee('m-am', 'precision', 5, { faction: 'avemujica', aveMujicaMember: 'amoris', frost: 0 }),
      // Add 2 Kjerag bees so Timoris moonlights as Kjerag -> activates Kjerag (3)!
      makeBee('kj1', 'worker', 8, { faction: 'kjerag', frost: 100 }),
      makeBee('kj2', 'worker', 9, { faction: 'kjerag', frost: 100 }),
    ];
    const eng = createGameEngine(
      makeSave({
        hives: [makeHive({ type: 'ice', fever: 85 })],
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: aveBees,
      }),
      { rng: () => 0.99, now: 10_000 },
    );

    const preSnap = eng.getSnapshot();
    const aveStatus = preSnap.computedHives['hive-1'].activeCoreCovenants.find(
      (c) => c.id === 'avemujica',
    )!;
    const kjStatus = preSnap.computedHives['hive-1'].activeCoreCovenants.find(
      (c) => c.id === 'kjerag',
    )!;
    assert.equal(aveStatus.tier, 2);
    assert.equal(aveStatus.count, 5);
    // Timoris moonlit into Kjerag -> Kjerag reached 3!
    assert.equal(kjStatus.count, 3);
    assert.equal(kjStatus.tier, 1);
    assert.ok(preSnap.computedBees['m-ti'].effectiveFactions.includes('kjerag'));
    assert.equal(preSnap.computedBees['m-ob'].visualAura, 'gothic');
    // Chilled Doloris (frost 70) ignores -30% slowdown!
    assert.ok(preSnap.computedBees['m-do'].effectiveSpeedMult >= 1.12);

    // Manually trigger FEVER at 85 -> shatters ALL frozen bees to frost = 0 and activates 15s x2.20 FEVER TIME!
    const preAmorisRate = preSnap.computedBees['m-am'].estHoneyPerSec;
    const trig = eng.dispatch({ type: 'TRIGGER_FEVER', hiveId: 'hive-1' }, 10_000);
    assert.equal(trig.ok, true);
    assert.ok(trig.events.some((e) => e.type === 'fever_start' && e.durationSec === 15));
    assert.equal(trig.snapshot.computedHives['hive-1'].feverActive, true);
    approx(trig.snapshot.computedHives['hive-1'].feverRemainingSec, 15);
    assert.ok(trig.snapshot.bees.every((b) => b.frost === 0));
    // All frozen bees immune to frost buildup during FEVER TIME
    assert.equal(trig.snapshot.computedBees['kj1'].netFrostPerSec, 0);
    // Amoris honey rate jumped by 2.20 (FEVER) * 1.15 (Oblivionis FEVER bonus) = 2.53x!
    approx(trig.snapshot.computedBees['m-am'].estHoneyPerSec / preAmorisRate, 2.2 * 1.15, 1e-3);

    // After 15.5s, FEVER expires cleanly
    eng.tick(15.5);
    assert.equal(eng.getSnapshot().computedHives['hive-1'].feverActive, false);
  });
});

describe('12. Sub-Covenants (Swift Stack, Solitary, Indomitable, Investor, Mastery)', () => {
  it('grants +1 Covenant Stack to adjacent bee faction every 3 trips of a Swift bee', () => {
    const save = makeSave({
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('sw', 'swift', 0, { faction: 'victoria', harvestCount: 2, tripProgress: 0.96 }),
        makeBee('adj', 'worker', 1, { faction: 'kjerag' }),
      ],
    });
    const eng = createGameEngine(save, { rng: () => 0.99 });
    const events = eng.tick(0.3);
    const stEv = events.find((e) => e.type === 'covenant_stack' && e.faction === 'kjerag');
    assert.ok(stEv && stEv.type === 'covenant_stack');
    assert.equal(stEv.delta, 1);
    assert.equal(eng.getSnapshot().hives[0].covenantStacks.kjerag, 1);
  });

  it('activates Solitary only when all 4 cardinal neighbors are empty', () => {
    const soloSave = makeSave({
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('solo', 'worker', 0, { faction: 'victoria', subTrait: 'solitary' }),
        // Diagonal slot 5 is NOT a cardinal neighbor -> Solitary STILL active!
        makeBee('diag', 'worker', 5, { faction: 'yan' }),
      ],
    });
    const eng = createGameEngine(soloSave);
    let snap = eng.getSnapshot();
    approx(snap.computedBees['solo'].effectiveSpeedMult, 1.25);

    // Moving diag to slot 1 (cardinal neighbor of slot 0) immediately turns off Solitary!
    eng.dispatch({ type: 'PLACE_BEE', beeId: 'diag', hiveId: 'hive-1', slotIndex: 1 });
    snap = eng.getSnapshot();
    approx(snap.computedBees['solo'].effectiveSpeedMult, 1.0);
  });

  it('turns frost into honey bonus under Indomitable and pays 30s interest & discounts under Investor', () => {
    const indSave = makeSave({
      hives: [makeHive({ type: 'ice' })],
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('in1', 'worker', 0, { faction: 'victoria', subTrait: 'indomitable', frost: 60 }),
        makeBee('in2', 'worker', 1, { faction: 'yan', subTrait: 'indomitable', frost: 0 }),
      ],
    });
    const indSnap = createGameEngine(indSave).getSnapshot();
    // Indomitable (2): frost 60 -> NO chill slow (speed 1.0) & +54% honey vs frost 0!
    approx(indSnap.computedBees['in1'].effectiveSpeedMult, 1.0);
    approx(
      indSnap.computedBees['in1'].estHoneyPerSec / indSnap.computedBees['in2'].estHoneyPerSec,
      1 + 60 * 0.009,
      1e-3,
    );

    // Investor (3): 30s pays 4% interest (up to 1200) & discounts Skill Points by -8% & Draft Refresh by -10%
    const invSave = makeSave({
      currencies: { honey: 10_000, pollen: 0, iceHoney: 0, skillPoints: 0 },
      bees: [
        makeBee('i1', 'worker', 0, { subTrait: 'investor' }),
        makeBee('i2', 'worker', 1, { subTrait: 'investor' }),
        makeBee('i3', 'worker', 2, { subTrait: 'investor' }),
      ],
    });
    const invEng = createGameEngine(invSave, { rng: () => 0.99 });
    // Standard (1.50x) + Investor (3): n=0 early ramp 1.0x -> round(46 * 1.0) = 46, draftRefresh = round(30 * 0.9 * 1.5) = 41
    assert.equal(invEng.getSnapshot().pricing.skillPointHoneyCost, 46);
    assert.equal(invEng.getSnapshot().pricing.draftRefreshCostHoney, 41);
    const events = invEng.tick(30.5);
    assert.ok(events.some((e) => e.type === 'PRTS_MESSAGE' && e.text.includes('投资人利息')));
  });

  it('activates Mastery overload, Assault stacks, Miracle proc, Arcane alchemy, Haste charge, and Farsight discount', () => {
    const save = makeSave({
      flowers: [{ id: 'f1', type: 'osmanthus', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('m1', 'worker', 0, {
          faction: 'victoria',
          subTrait: 'mastery',
          masteryCharge: 80,
          tripProgress: 0.96,
          targetFlowerId: 'f1',
        }),
        makeBee('as1', 'worker', 1, {
          faction: 'yan',
          subTrait: 'assault',
          assaultStacks: 0,
          tripProgress: 0.96,
          targetFlowerId: 'f1',
        }),
        makeBee('mi1', 'worker', 2, {
          faction: 'laterano',
          subTrait: 'miracle',
          tripProgress: 0.96,
          targetFlowerId: 'f1',
        }),
        makeBee('ar1', 'assist', 4, {
          faction: 'aegir',
          subTrait: 'arcane',
          elite: 2,
          tripProgress: 0.96,
          targetFlowerId: 'f1',
        }),
        makeBee('ha1', 'worker', 5, { faction: 'kjerag', subTrait: 'haste', targetFlowerId: 'f1' }),
        makeBee('fa1', 'worker', 6, { faction: 'kjerag', subTrait: 'farsight', targetFlowerId: 'f1' }),
      ],
    });
    // rng = 0.005 -> triggers miracle_proc (< 0.015) cleanly!
    const eng = createGameEngine(save, { rng: () => 0.005 });
    // Farsight (1) on standard (1.50x): round(30 * 0.9 * 1.5) = 41
    assert.equal(eng.getSnapshot().pricing.draftRefreshCostHoney, 41);

    const events = eng.tick(0.5);
    // Mastery overloaded: 80 + 25*1.20 (haste!) = 110 -> consumed 100, leaving 10!
    const m1After = eng.getSnapshot().bees.find((b) => b.id === 'm1')!;
    approx(m1After.masteryCharge ?? 0, 10, 1e-2);
    // Assault gained +1 stack
    const as1After = eng.getSnapshot().bees.find((b) => b.id === 'as1')!;
    assert.ok((as1After.assaultStacks ?? 0) >= 1);
    // Miracle proc fired!
    assert.ok(events.some((e) => e.type === 'miracle_proc' && e.beeId === 'mi1'));
    // Arcane bee harvested high pollen and transmuted bonus honey!
    const arHarvest = events.find((e) => e.type === 'HARVEST' && e.beeId === 'ar1');
    assert.ok(arHarvest && arHarvest.type === 'HARVEST' && arHarvest.honey > 35);
  });
});

describe('13. Equipment Slots, Base->Advanced Merge, All 4 Combo Mythics & All 3 Consumables', () => {
  it('enforces E0/E1/E2 equip slots, merges Base->Advanced, and forges all 4 Combo Mythics', () => {
    const inv: EquipInstance[] = [
      makeEquip('h1', 'hammer', 'base'),
      makeEquip('h2', 'hammer', 'base'),
      makeEquip('h3', 'hammer', 'base'),
      makeEquip('w1', 'wing', 'base'),
      makeEquip('w2', 'wing', 'base'),
      makeEquip('w3', 'wing', 'base'),
      makeEquip('sh1', 'shield', 'base'),
      makeEquip('so1', 'solvent', 'base'),
      makeEquip('sc1', 'scope', 'base'),
      makeEquip('mk1', 'mask_avemujica', 'base'),
      makeEquip('em1', 'emblem_faction', 'base', 'kjerag'),
    ];
    const eng = createGameEngine(
      makeSave({
        hives: [makeHive({ type: 'ice', fever: 100, feverActiveUntil: 2_000_000 })],
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: [
          makeBee('b-e0', 'worker', 0, { elite: 0, faction: 'yan' }),
          makeBee('b-e2', 'worker', 1, { elite: 2, faction: 'yan', tripProgress: 0.96 }),
        ],
        equipInventory: inv,
      }),
      { rng: () => 0.0, now: 1_000_000 },
    );

    // 1. Base + Base -> Advanced Hammer
    const advMerge = eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'h1', itemIdB: 'h2' });
    assert.equal(advMerge.ok, true);
    assert.ok(
      advMerge.events.some(
        (e) => e.type === 'equip_merge' && e.result.itemId === 'hammer' && e.result.tier === 'advanced',
      ),
    );

    // 2. Forge all 4 Combo Mythics (order-independent!)
    const m1 = eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'w1', itemIdB: 'h3' }); // accel_hammer
    const m2 = eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'sh1', itemIdB: 'so1' }); // molten_shield
    const m3 = eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'sc1', itemIdB: 'w2' }); // radiant_scope
    const m4 = eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'mk1', itemIdB: 'w3' }); // gravity_piano
    assert.equal(m1.ok, true);
    assert.equal(m2.ok, true);
    assert.equal(m3.ok, true);
    assert.equal(m4.ok, true);

    const invAfter = eng.getSnapshot().equipInventory;
    const accel = invAfter.find((e) => e.itemId === 'accel_hammer' && e.tier === 'combo')!;
    const molten = invAfter.find((e) => e.itemId === 'molten_shield' && e.tier === 'combo')!;
    const radiant = invAfter.find((e) => e.itemId === 'radiant_scope' && e.tier === 'combo')!;
    const piano = invAfter.find((e) => e.itemId === 'gravity_piano' && e.tier === 'combo')!;
    assert.ok(accel && molten && radiant && piano);

    // E0 bee has 1 slot: equip em1 OK, second equip rejected!
    assert.equal(eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b-e0', itemId: 'em1' }).ok, true);
    assert.equal(eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b-e0', itemId: accel.id }).ok, false);
    assert.ok(eng.getSnapshot().computedBees['b-e0'].effectiveFactions.includes('kjerag'));

    // E2 bee has 3 slots: equip molten_shield + radiant_scope + gravity_piano!
    assert.equal(eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b-e2', itemId: molten.id }).ok, true);
    assert.equal(eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b-e2', itemId: radiant.id }).ok, true);
    assert.equal(eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b-e2', itemId: piano.id }).ok, true);

    const snap = eng.getSnapshot();
    // Molten Shield active mini-warmer melts neighbor b-e0's frost (-2.5/s)!
    assert.ok(snap.computedBees['b-e0'].netFrostPerSec < 2.0);
    // Gravity Piano grants avemujica faction & gothic aura!
    assert.ok(snap.computedBees['b-e2'].effectiveFactions.includes('avemujica'));
    assert.equal(snap.computedBees['b-e2'].visualAura, 'gothic');

    // Tick harvest during FEVER with rng=0.0 -> triggers BOTH radiantLaser AND rainbow honey!
    const hEvents = eng.tick(0.3);
    const h = hEvents.find((e) => e.type === 'HARVEST' && e.beeId === 'b-e2');
    assert.ok(h && h.type === 'HARVEST');
    assert.equal(h.radiantLaser, true);
    assert.equal(h.rainbow, true);

    // Unequip & Dismantle Combo Mythic -> +240 honey
    const hBefore = eng.getSnapshot().currencies.honey;
    assert.equal(eng.dispatch({ type: 'UNEQUIP_ITEM', beeId: 'b-e2', itemId: molten.id }).ok, true);
    assert.equal(eng.dispatch({ type: 'DISMANTLE_EQUIP', itemId: molten.id }).ok, true);
    assert.equal(eng.getSnapshot().currencies.honey, hBefore + 240);
  });

  it('applies and consumes all 3 consumables (covenant_coin, dog_tag base/adv, cucumber_mortis)', () => {
    const inv: EquipInstance[] = [
      makeEquip('c1', 'covenant_coin', 'consumable'),
      makeEquip('dt1', 'dog_tag', 'consumable'),
      makeEquip('dt2', 'dog_tag', 'consumable'),
      makeEquip('cuc1', 'cucumber_mortis', 'consumable'),
      makeEquip('h1', 'hammer', 'base'),
    ];
    const eng = createGameEngine(
      makeSave({
        hives: [makeHive({ type: 'ice', fever: 20 })],
        bees: [
          makeBee('b1', 'worker', 0, { elite: 0, faction: 'yan', frost: 100, equipIds: ['h1'] }),
          makeBee('b2', 'worker', 1, { elite: 0, faction: 'yan', frost: 80 }),
        ],
        equipInventory: inv,
      }),
      { rng: () => 0.5, now: 10_000 },
    );

    // Merge 2 dog_tags -> advanced dog_tag (+6 stacks!)
    const mergeTag = eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'dt1', itemIdB: 'dt2' });
    assert.equal(mergeTag.ok, true);
    const advTag = mergeTag.snapshot.equipInventory.find(
      (e) => e.itemId === 'dog_tag' && e.tier === 'advanced',
    )!;
    assert.ok(advTag);

    // Even though b1's E0 slot is FULL (holding h1), consumables still work and destroy on use!
    const freeBefore = eng.getSnapshot().freeRefreshes;
    const honeyBefore = eng.getSnapshot().currencies.honey;
    assert.equal(eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b1', itemId: 'c1' }).ok, true);
    assert.ok(eng.getSnapshot().currencies.honey >= honeyBefore + 120);
    assert.equal(eng.getSnapshot().freeRefreshes, freeBefore + 2);

    // Advanced dog_tag -> +6 Yan stacks!
    const tagRes = eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b1', itemId: advTag.id });
    assert.equal(tagRes.ok, true);
    assert.equal(tagRes.snapshot.hives[0].covenantStacks.yan, 6);

    // Cucumber of Mortis -> +60 FEVER (20 -> 80), melts ALL frost in hive to 0, drops 1 base equip!
    const invCountBefore = eng.getSnapshot().equipInventory.length;
    const cucRes = eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'b1', itemId: 'cuc1' });
    assert.equal(cucRes.ok, true);
    assert.equal(cucRes.snapshot.hives[0].fever, 80);
    assert.ok(cucRes.snapshot.bees.every((b) => b.frost === 0));
    assert.ok(cucRes.events.some((e) => e.type === 'equip_drop' && e.source === 'consumable'));
    // -1 consumed cucumber + 1 dropped base equip = same inventory length!
    assert.equal(cucRes.snapshot.equipInventory.length, invCountBefore);
  });
});

describe('14. Draft Shop, 3-Pick-1 Crates & Keeper Avatar (Shu 黍 / Custom)', () => {
  it('supports Draft Shop refresh, lock, buy, and 3-pick-1 Equipment Crates', () => {
    const eng = createGameEngine(
      makeSave({
        currencies: { honey: 5000, pollen: 500, iceHoney: 500, skillPoints: 0 },
        unlockedTech: ['unlock_swift', 'unlock_e1', 'equip_workshop'],
        freeRefreshes: 1,
      }),
      { rng: () => 0.4, now: 10_000 },
    );

    const firstOffers = eng.getSnapshot().draftOffers;
    assert.equal(firstOffers.length, 3);

    // Lock draft & toggle back
    assert.equal(eng.dispatch({ type: 'TOGGLE_LOCK_DRAFT' }).snapshot.draftLocked, true);
    // Refresh consumes free refresh (1 -> 0) and generates fresh offer IDs
    const ref1 = eng.dispatch({ type: 'REFRESH_DRAFT' });
    assert.equal(ref1.ok, true);
    assert.equal(ref1.snapshot.freeRefreshes, 0);
    assert.equal(ref1.snapshot.draftRefreshCount, 1);
    assert.notEqual(ref1.snapshot.draftOffers[0].id, firstOffers[0].id);

    // Second refresh spends Honey (30)
    const hBefore = ref1.snapshot.currencies.honey;
    const ref2 = eng.dispatch({ type: 'REFRESH_DRAFT' });
    assert.equal(ref2.ok, true);
    assert.equal(ref2.snapshot.currencies.honey, hBefore - ref1.snapshot.pricing.draftRefreshCostHoney);

    // Buy a draft bee
    const offer = ref2.snapshot.draftOffers[0];
    const buy = eng.dispatch({ type: 'BUY_DRAFT_BEE', offerId: offer.id });
    assert.equal(buy.ok, true);
    assert.equal(buy.snapshot.stats.totalDraftPurchases, 1);
    const recruited = buy.snapshot.bees[buy.snapshot.bees.length - 1];
    assert.equal(recruited.faction, offer.faction);
    assert.equal(recruited.subTrait, offer.subTrait);

    // Open Standard 3-pick-1 Crate and pick choice #1
    const open = eng.dispatch({ type: 'OPEN_EQUIP_CRATE', tier: 'standard' });
    assert.equal(open.ok, true);
    assert.equal(open.snapshot.pendingEquipChoices?.length, 3);
    // Cannot open another crate while pending choices exist
    assert.equal(eng.dispatch({ type: 'OPEN_EQUIP_CRATE', tier: 'premium' }).ok, false);

    const pickedChoice = open.snapshot.pendingEquipChoices![1];
    const pick = eng.dispatch({ type: 'PICK_EQUIP_CHOICE', choiceIndex: 1 });
    assert.equal(pick.ok, true);
    assert.equal(pick.snapshot.pendingEquipChoices, null);
    assert.ok(pick.snapshot.equipInventory.some((e) => e.id === pickedChoice.id));
  });

  it('supports Keeper Avatar switching (Shu 黍 & custom upload), dragging, and 8s cheer cooldown', () => {
    const eng = createGameEngine(undefined, { rng: () => 0.2, now: 10_000 });

    // Switch to 黍 (shu)
    const setShu = eng.dispatch({
      type: 'UPDATE_SETTINGS',
      patch: { avatarId: 'shu', showAvatar: true },
    });
    assert.equal(setShu.ok, true);
    assert.equal(setShu.snapshot.settings.avatarId, 'shu');

    // Drag avatar pos with clamping
    const mv = eng.dispatch({ type: 'MOVE_AVATAR_POS', pos: { x: 1.5, y: 0.8 } });
    assert.equal(mv.ok, true);
    assert.equal(mv.snapshot.settings.avatarPos.x, 0.96);
    assert.equal(mv.snapshot.settings.avatarPos.y, 0.8);

    // Click Shu -> AVATAR_CHEER grants honey >= 12 AND Shu's +3 pollen blessing!
    const h0 = mv.snapshot.currencies.honey;
    const p0 = mv.snapshot.currencies.pollen;
    const cheer1 = eng.dispatch({ type: 'INTERACT_AVATAR' });
    assert.equal(cheer1.ok, true);
    const ev1 = cheer1.events.find((e) => e.type === 'AVATAR_CHEER');
    assert.ok(ev1 && ev1.type === 'AVATAR_CHEER');
    assert.equal(ev1.avatarId, 'shu');
    assert.ok(ev1.honeyBonus >= 12);
    assert.equal(cheer1.snapshot.currencies.honey, h0 + ev1.honeyBonus);
    assert.equal(cheer1.snapshot.currencies.pollen, p0 + 3);

    // Clicking again immediately during 8s cooldown still emits chatter bubble, with honeyBonus = 0
    const cheer2 = eng.dispatch({ type: 'INTERACT_AVATAR' });
    const ev2 = cheer2.events.find((e) => e.type === 'AVATAR_CHEER');
    assert.ok(ev2 && ev2.type === 'AVATAR_CHEER');
    assert.equal(ev2.honeyBonus, 0);

    // After 8.5s cooldown elapses, cheer rewards honey again!
    eng.tick(8.5);
    const cheer3 = eng.dispatch({ type: 'INTERACT_AVATAR' });
    const ev3 = cheer3.events.find((e) => e.type === 'AVATAR_CHEER');
    assert.ok(ev3 && ev3.type === 'AVATAR_CHEER' && ev3.honeyBonus >= 12);

    // Switch to custom avatar with data URL
    const setCustom = eng.dispatch({
      type: 'UPDATE_SETTINGS',
      patch: {
        avatarId: 'custom',
        customAvatarName: '合霜博士',
        customAvatarDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
    });
    assert.equal(setCustom.snapshot.settings.avatarId, 'custom');
    assert.equal(setCustom.snapshot.settings.customAvatarName, '合霜博士');
    assert.equal(
      setCustom.snapshot.settings.customAvatarDataUrl,
      'data:image/png;base64,iVBORw0KGgo=',
    );
  });
});

describe('15. Difficulty Rebalance & Soulsborne Crisis Protocol', () => {
  it('switches across casual (0.85x), standard (1.50x), and souls (2.40x) scaling prices, frost, and yields', () => {
    const eng = createGameEngine(
      makeSave({
        hives: [makeHive({ type: 'ice' })],
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: [makeBee('w1', 'worker', 0, { faction: 'victoria', targetFlowerId: 'f1' })],
        // Past the 3-point early-game ramp so full 0.85x / 1.50x / 2.40x price multipliers apply
        stats: { skillPointsBoughtHoney: 3 },
      }),
      { rng: () => 0.5, now: 10_000 },
    );

    // Default: standard (price 1.50x, frost 1.0x, yield 1.0x); base n=3 skill point cost = 143
    const stdSnap = eng.getSnapshot();
    assert.equal(stdSnap.souls.difficulty, 'standard');
    assert.equal(stdSnap.pricing.difficultyPriceMult, 1.5);
    assert.equal(stdSnap.pricing.skillPointHoneyCost, Math.round(143 * 1.5));
    approx(stdSnap.computedBees['w1'].netFrostPerSec, 2.7);
    assert.equal(Object.keys(stdSnap.catalog.difficulties).length, 3);

    // Casual (price 0.85x, frost 0.65x, yield 1.0x)
    const casRes = eng.dispatch({ type: 'SET_DIFFICULTY', difficulty: 'casual' });
    assert.equal(casRes.ok, true);
    assert.equal(casRes.snapshot.pricing.difficultyPriceMult, 0.85);
    assert.equal(casRes.snapshot.pricing.skillPointHoneyCost, Math.round(143 * 0.85));
    approx(casRes.snapshot.computedBees['w1'].netFrostPerSec, 2.7 * 0.65);

    // Souls (price 2.40x, frost 1.50x - 0.6 gentle bonfire thaw, yield 1.30x * 1.15 warm bonfire!)
    const soulsRes = eng.dispatch({ type: 'SET_DIFFICULTY', difficulty: 'souls' });
    assert.equal(soulsRes.ok, true);
    assert.equal(soulsRes.snapshot.pricing.difficultyPriceMult, 2.4);
    assert.equal(soulsRes.snapshot.pricing.skillPointHoneyCost, Math.round(143 * 2.4));
    approx(soulsRes.snapshot.computedBees['w1'].netFrostPerSec, 2.7 * 1.5 - 0.6);
    approx(
      soulsRes.snapshot.rates.honeyPerSec / stdSnap.rates.honeyPerSec,
      1.3 * 1.15,
      1e-3,
    );
  });

  it('decays Bonfire fuel to Ash Frost in souls mode, Kindles bonfire, and drinks Estus for all-hive thaw + haste', () => {
    const eng = createGameEngine(
      makeSave({
        currencies: { honey: 5000, pollen: 0, iceHoney: 0, skillPoints: 0 },
        hives: [makeHive({ type: 'ice' })],
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: [makeBee('w1', 'worker', 0, { faction: 'victoria', frost: 100, targetFlowerId: 'f1' })],
      }),
      { rng: () => 0.99, now: 10_000 },
    );
    eng.dispatch({ type: 'SET_DIFFICULTY', difficulty: 'souls' });

    // Drink Estus -> instant frost=0 across all hives + 10s +50% haste + 15s CD!
    const estus1 = eng.dispatch({ type: 'DRINK_ESTUS' });
    assert.equal(estus1.ok, true);
    assert.ok(estus1.events.some((e) => e.type === 'ESTUS_DRINK' && e.chargesLeft === 2));
    assert.equal(estus1.snapshot.bees[0].frost, 0);
    approx(estus1.snapshot.computedBees['w1'].effectiveSpeedMult, 1.5);
    // Estus immunity blocks all frost buildup; burning bonfire still provides -0.6/s warmth!
    approx(estus1.snapshot.computedBees['w1'].netFrostPerSec, -0.6);
    // Blocked while on 15s CD
    assert.equal(eng.dispatch({ type: 'DRINK_ESTUS' }).ok, false);

    // Let Bonfire decay completely (100 / 0.85 = 117.6s; tick 124s so 120s auto-defrost 3s immunity wears off!)
    eng.tick(124);
    const ashSnap = eng.getSnapshot();
    assert.equal(ashSnap.souls.bonfireFuel, 0);
    // Ash Frost penalty adds +1.2/s on top of 2.7 * 1.5 = 5.25/s!
    approx(ashSnap.computedBees['w1'].netFrostPerSec, 2.7 * 1.5 + 1.2);

    // Kindle Bonfire -> +55 fuel, refills Estus 3/3, 20s lit warmth (-2.5/s), emits BONFIRE_LIT!
    const lit = eng.dispatch({ type: 'KINDLE_BONFIRE' });
    assert.equal(lit.ok, true);
    assert.ok(lit.events.some((e) => e.type === 'BONFIRE_LIT' && e.estusRefilled === 1));
    assert.equal(lit.snapshot.souls.bonfireFuel, 55);
    assert.equal(lit.snapshot.souls.estusCharges, 3);
    assert.equal(lit.snapshot.souls.totalBonfiresLit, 1);
    approx(lit.snapshot.computedBees['w1'].netFrostPerSec, 2.7 * 1.5 - 2.5);

    // Move Bonfire position
    const mv = eng.dispatch({ type: 'MOVE_BONFIRE_POS', pos: { x: 0.3, y: 0.85 } });
    assert.equal(mv.ok, true);
    assert.deepEqual(mv.snapshot.souls.bonfirePos, { x: 0.3, y: 0.85 });
  });

  it('spawns Dark Spirit Invader, supports parry -> ENEMY_FELLED, and timeout -> HONEY_LOST -> RETRIEVE_SOULS', () => {
    // 1. Parry & defeat invader -> ENEMY_FELLED
    const eng1 = createGameEngine(
      makeSave({
        currencies: { honey: 1000, pollen: 0, iceHoney: 0, skillPoints: 0 },
      }),
      { rng: () => 0.0, now: 10_000 }, // nextInvaderAt = 10_000 + 90_000 = 100_000
    );
    eng1.dispatch({ type: 'SET_DIFFICULTY', difficulty: 'souls' }, 10_000);
    const spawnEvs = eng1.tick(91); // reaches 101_000 >= 100_000!
    assert.ok(spawnEvs.some((e) => e.type === 'INVADER_SPAWN'));
    const inv = eng1.getSnapshot().souls.invader;
    assert.ok(inv !== null && inv.hp === 6 && inv.maxHp === 6);

    const honeyBeforeKill = eng1.getSnapshot().currencies.honey;
    let felledFound = false;
    for (let i = 0; i < 6; i++) {
      const r = eng1.dispatch({ type: 'STRIKE_INVADER' });
      assert.equal(r.ok, true);
      assert.ok(r.events.some((e) => e.type === 'INVADER_PARRY'));
      if (r.events.some((e) => e.type === 'ENEMY_FELLED')) {
        felledFound = true;
      }
    }
    assert.equal(felledFound, true);
    const afterKill = eng1.getSnapshot();
    assert.equal(afterKill.souls.invader, null);
    assert.equal(afterKill.souls.totalInvadersFelled, 1);
    assert.ok(afterKill.currencies.honey >= honeyBeforeKill + 240);
    assert.ok(afterKill.equipInventory.length >= 1);

    // 2. Ignore invader for 25s -> HONEY_LOST -> click RETRIEVE_SOULS -> SOULS_RETRIEVED!
    const eng2 = createGameEngine(
      makeSave({
        currencies: { honey: 2000, pollen: 0, iceHoney: 0, skillPoints: 0 },
      }),
      { rng: () => 0.0, now: 10_000 },
    );
    eng2.dispatch({ type: 'SET_DIFFICULTY', difficulty: 'souls' }, 10_000);
    eng2.tick(91); // spawns invader
    assert.ok(eng2.getSnapshot().souls.invader !== null);

    const honeyBeforeLoss = eng2.getSnapshot().currencies.honey;
    const lossEvs = eng2.tick(26); // expires after 25s!
    const lossEv = lossEvs.find((e) => e.type === 'HONEY_LOST');
    assert.ok(lossEv && lossEv.type === 'HONEY_LOST');
    assert.ok(lossEv.honeyLost > 0);
    const lostSnap = eng2.getSnapshot();
    assert.equal(lostSnap.souls.invader, null);
    assert.ok(lostSnap.souls.lostSouls !== null);
    assert.equal(lostSnap.souls.lostSouls.honeyAmount, lossEv.honeyLost);
    assert.ok(lostSnap.currencies.honey < honeyBeforeLoss);

    // Retrieve Souls within 90s -> recovers 100% + 10% vengeance bonus!
    const ret = eng2.dispatch({ type: 'RETRIEVE_SOULS' });
    assert.equal(ret.ok, true);
    const retEv = ret.events.find((e) => e.type === 'SOULS_RETRIEVED');
    assert.ok(retEv && retEv.type === 'SOULS_RETRIEVED');
    assert.equal(retEv.honeyRecovered, lossEv.honeyLost);
    assert.equal(retEv.bonusHoney, Math.round(lossEv.honeyLost * 0.1));
    assert.equal(ret.snapshot.souls.lostSouls, null);
  });

  it('ascends NG+ (ASCEND_NG_PLUS), preserves hives/bees, and scales yield, frost, and prices', () => {
    const eng = createGameEngine(
      makeSave({
        currencies: { honey: 25_000, pollen: 1000, iceHoney: 1000, skillPoints: 0 },
        hives: [makeHive({ type: 'ice' })],
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees: [makeBee('w1', 'worker', 0, { faction: 'victoria', targetFlowerId: 'f1' })],
      }),
      { rng: () => 0.5, now: 10_000 },
    );

    const pre = eng.getSnapshot();
    assert.deepEqual(pre.pricing.ngPlusCost, { honey: 10_000, iceHoney: 500 });

    const asc = eng.dispatch({ type: 'ASCEND_NG_PLUS' });
    assert.equal(asc.ok, true);
    assert.ok(asc.events.some((e) => e.type === 'NG_PLUS_ASCEND' && e.ngPlusLevel === 1));
    assert.equal(asc.snapshot.souls.ngPlusLevel, 1);
    assert.equal(asc.snapshot.currencies.honey, 15_000);
    assert.equal(asc.snapshot.currencies.iceHoney, 500);
    // Preserves hives & bees!
    assert.equal(asc.snapshot.hives.length, 1);
    assert.equal(asc.snapshot.bees.length, 1);
    // Scales price 1.5x, frost 1.25x, next NG+ cost = 30k honey + 1k iceHoney!
    approx(asc.snapshot.pricing.difficultyPriceMult, 1.5 * 1.5);
    approx(asc.snapshot.pricing.difficultyFrostMult, 1.0 * 1.25);
    approx(asc.snapshot.pricing.difficultyYieldMult, 1.0 * 1.5);
    assert.deepEqual(asc.snapshot.pricing.ngPlusCost, { honey: 30_000, iceHoney: 1000 });
  });
});

// ============================================================
// v2.1 Game Feel, Ice Hive Defrost-5, 12-Step Missions, Nectar Treat, Morpheus & Carlton Doll
// ============================================================

describe('16. v2.1 Ice Hive Defrost-5, 12-Step Missions, Nectar Treat, Morpheus/Carlton & Early Ramp', () => {
  it('runs 10s Auto Thermal Defrost-5 Valve & manual TRIGGER_DEFROST_5 targeting up to 5 coldest bees with cooldown', () => {
    const bees: BeeEntity[] = [
      makeBee('b0', 'worker', 0, { faction: 'victoria', frost: 100 }),
      makeBee('b1', 'worker', 1, { faction: 'victoria', frost: 95 }),
      makeBee('b2', 'worker', 2, { faction: 'victoria', frost: 90 }),
      makeBee('b3', 'worker', 3, { faction: 'victoria', frost: 85 }),
      makeBee('b4', 'worker', 4, { faction: 'victoria', frost: 80 }),
      makeBee('b5', 'worker', 5, { faction: 'victoria', frost: 30 }),
      makeBee('b6', 'worker', 6, { faction: 'victoria', frost: 10 }),
    ];
    const eng = createGameEngine(
      makeSave({
        hives: [
          makeHive({ id: 'hive-1', type: 'ice' }),
          makeHive({ id: 'hive-2', type: 'standard' }),
        ],
        flowers: [{ id: 'f1', type: 'frost', pos: { x: 0.5, y: 0.8 } }],
        bees,
      }),
      { rng: () => 0.99, now: 10_000 },
    );

    // Non-ice hive rejects TRIGGER_DEFROST_5
    assert.equal(eng.dispatch({ type: 'TRIGGER_DEFROST_5', hiveId: 'hive-2' }).ok, false);

    // Tick 10.0s -> 10s Auto Defrost-5 Valve fires on coldest 5 bees (-35 frost + 3s immunity)!
    const autoEvents = eng.tick(10.0);
    const autoDefrost = autoEvents.find((e) => e.type === 'DEFROST_5_BURST' && e.auto === true);
    assert.ok(autoDefrost && autoDefrost.type === 'DEFROST_5_BURST');
    assert.equal(autoDefrost.hiveId, 'hive-1');
    assert.equal(autoDefrost.beeIds.length, 5);
    assert.deepEqual(new Set(autoDefrost.beeIds), new Set(['b0', 'b1', 'b2', 'b3', 'b4']));
    assert.equal(autoDefrost.thawedCount, 5);

    const afterAuto = eng.getSnapshot();
    assert.equal(afterAuto.bees.find((b) => b.id === 'b0')!.frost, 65);
    assert.equal(afterAuto.bees.find((b) => b.id === 'b0')!.warmImmunitySec, 3);
    // b5 & b6 were NOT targeted by top-5 auto valve, so they accumulated 10s * 2.7/s = +27 frost
    approx(afterAuto.bees.find((b) => b.id === 'b5')!.frost, 30 + 27);
    approx(afterAuto.bees.find((b) => b.id === 'b6')!.frost, 10 + 27);
    assert.equal(afterAuto.computedHives['hive-1'].autoDefrostTimer, 0);

    // Manual TRIGGER_DEFROST_5 cools up to 5 coldest bees by -45 frost + 5s immunity & starts 10s CD
    const manualRes = eng.dispatch({ type: 'TRIGGER_DEFROST_5', hiveId: 'hive-1' });
    assert.equal(manualRes.ok, true);
    const manualEv = manualRes.events.find(
      (e) => e.type === 'DEFROST_5_BURST' && e.auto === false,
    );
    assert.ok(manualEv && manualEv.type === 'DEFROST_5_BURST');
    assert.equal(manualEv.beeIds.length, 5);
    assert.equal(manualRes.snapshot.stats.totalDefrostPulses, 1);
    assert.equal(manualRes.snapshot.bees.find((b) => b.id === 'b0')!.frost, 20);
    assert.equal(manualRes.snapshot.bees.find((b) => b.id === 'b0')!.warmImmunitySec, 5);
    assert.ok(
      (manualRes.snapshot.computedHives['hive-1'].defrost5CooldownUntil ?? 0) >
        manualRes.snapshot.now,
    );

    // Blocked while on 10s cooldown
    assert.equal(eng.dispatch({ type: 'TRIGGER_DEFROST_5', hiveId: 'hive-1' }).ok, false);

    // Ready again after 10.5s
    eng.tick(10.5);
    const manualRes2 = eng.dispatch({ type: 'TRIGGER_DEFROST_5', hiveId: 'hive-1' });
    assert.equal(manualRes2.ok, true);
    assert.equal(manualRes2.snapshot.stats.totalDefrostPulses, 2);
  });

  it('tracks all 12 PRTS Guided Missions, claims rewards/items, rejects duplicates, and persists across save/load', () => {
    const expectedMissionIds: MissionId[] = [
      'm_pet_bee',
      'm_buy_point_tech',
      'm_swift_8way',
      'm_garden_squad',
      'm_evolve_e1',
      'm_equip_forge',
      'm_ice_hive',
      'm_defrost_5',
      'm_nectar_treat',
      'm_avemujica_fever',
      'm_switch_avatar',
      'm_souls_trial',
    ];

    const eng = createGameEngine(
      makeSave({
        currencies: { honey: 2000, pollen: 200, iceHoney: 50, skillPoints: 2 },
        hives: [makeHive({ id: 'hive-1', type: 'ice' })],
        bees: [makeBee('b1', 'worker', 0, { faction: 'rhodes', frost: 0 })],
        unlockedTech: ['unlock_swift', 'equip_workshop'],
        equipInventory: [
          makeEquip('h1', 'hammer', 'base'),
          makeEquip('h2', 'hammer', 'base'),
        ],
        stats: { totalFeverTriggers: 1 },
      }),
      { rng: () => 0.4, now: 20_000 },
    );

    const initSnap = eng.getSnapshot();
    assert.deepEqual(
      initSnap.missions.map((m) => m.id),
      expectedMissionIds,
    );

    // Cannot claim incomplete mission
    assert.equal(eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_pet_bee' }).ok, false);

    // 1. Complete & claim m_pet_bee (3 pets -> +60 Honey)
    eng.dispatch({ type: 'PET_BEE', beeId: 'b1' });
    eng.dispatch({ type: 'PET_BEE', beeId: 'b1' });
    eng.dispatch({ type: 'PET_BEE', beeId: 'b1' });
    const honeyBeforePetClaim = eng.getSnapshot().currencies.honey;
    const petClaim = eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_pet_bee' });
    assert.equal(petClaim.ok, true);
    assert.equal(petClaim.snapshot.currencies.honey, honeyBeforePetClaim + 60);
    assert.ok(
      petClaim.events.some((e) => e.type === 'MISSION_CLAIMED' && e.missionId === 'm_pet_bee'),
    );
    assert.equal(
      petClaim.snapshot.missions.find((m) => m.id === 'm_pet_bee')!.claimed,
      true,
    );
    // Double-claim rejected
    assert.equal(eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_pet_bee' }).ok, false);

    // 2. Complete & claim m_defrost_5 (+260 Honey, +35 Ice Honey)
    assert.equal(eng.dispatch({ type: 'TRIGGER_DEFROST_5', hiveId: 'hive-1' }).ok, true);
    const hBeforeD5 = eng.getSnapshot().currencies.honey;
    const ihBeforeD5 = eng.getSnapshot().currencies.iceHoney;
    const d5Claim = eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_defrost_5' });
    assert.equal(d5Claim.ok, true);
    assert.equal(d5Claim.snapshot.currencies.honey, hBeforeD5 + 260);
    assert.equal(d5Claim.snapshot.currencies.iceHoney, ihBeforeD5 + 35);

    // 3. Complete & claim m_nectar_treat (+150 Honey, +40 Pollen)
    assert.equal(eng.dispatch({ type: 'DROP_NECTAR_TREAT', pos: { x: 0.5, y: 0.7 } }).ok, true);
    const hBeforeTr = eng.getSnapshot().currencies.honey;
    const pBeforeTr = eng.getSnapshot().currencies.pollen;
    const trClaim = eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_nectar_treat' });
    assert.equal(trClaim.ok, true);
    assert.equal(trClaim.snapshot.currencies.honey, hBeforeTr + 150);
    assert.equal(trClaim.snapshot.currencies.pollen, pBeforeTr + 40);

    // 4. Complete & claim m_switch_avatar (+200 Honey, +50 Pollen)
    eng.dispatch({ type: 'UPDATE_SETTINGS', patch: { avatarId: 'morpheus' } });
    eng.dispatch({ type: 'INTERACT_AVATAR' });
    const hBeforeAv = eng.getSnapshot().currencies.honey;
    const pBeforeAv = eng.getSnapshot().currencies.pollen;
    const avClaim = eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_switch_avatar' });
    assert.equal(avClaim.ok, true);
    assert.equal(avClaim.snapshot.currencies.honey, hBeforeAv + 200);
    assert.equal(avClaim.snapshot.currencies.pollen, pBeforeAv + 50);

    // 5. Complete & claim m_equip_forge (open crate + merge -> +180 Honey + 1 random base equip)
    assert.equal(eng.dispatch({ type: 'OPEN_EQUIP_CRATE', tier: 'standard' }).ok, true);
    assert.equal(eng.dispatch({ type: 'PICK_EQUIP_CHOICE', choiceIndex: 0 }).ok, true);
    assert.equal(eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'h1', itemIdB: 'h2' }).ok, true);
    const invBeforeForge = eng.getSnapshot().equipInventory.length;
    const forgeClaim = eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_equip_forge' });
    assert.equal(forgeClaim.ok, true);
    assert.equal(forgeClaim.snapshot.equipInventory.length, invBeforeForge + 1);

    // 6. Claim m_avemujica_fever (+350 Honey + cucumber_mortis)
    const feverClaim = eng.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_avemujica_fever' });
    assert.equal(feverClaim.ok, true);
    assert.ok(feverClaim.snapshot.equipInventory.some((e) => e.itemId === 'cucumber_mortis'));

    // Save/load round-trip preserves claimedMissions
    const exported = JSON.parse(JSON.stringify(eng.exportSave())) as GameSaveData;
    const restored = createGameEngine(exported, { rng: () => 0.4, now: 25_000 });
    const restoredSnap = restored.getSnapshot();
    assert.equal(restoredSnap.missions.find((m) => m.id === 'm_pet_bee')!.claimed, true);
    assert.equal(restoredSnap.missions.find((m) => m.id === 'm_defrost_5')!.claimed, true);
    assert.equal(restoredSnap.missions.find((m) => m.id === 'm_avemujica_fever')!.claimed, true);
    assert.equal(restored.dispatch({ type: 'CLAIM_MISSION', missionId: 'm_pet_bee' }).ok, false);
  });

  it('drops Interactive Desktop Nectar Treat (+40% speed for up to 8 bees, 15 nibbles, 15s lifespan, 20s CD)', () => {
    const bees = Array.from({ length: 10 }, (_, i) =>
      makeBee(`b${i}`, 'worker', i, { faction: 'yan', targetFlowerId: 'f1' }),
    );
    const eng = createGameEngine(
      makeSave({
        flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
        bees,
      }),
      { rng: () => 0.99, now: 30_000 },
    );

    const baseSpeeds = bees.map((b) => eng.getSnapshot().computedBees[b.id].effectiveSpeedMult);
    assert.ok(baseSpeeds.every((s) => Math.abs(s - 1.0) < 1e-4));

    const drop = eng.dispatch({ type: 'DROP_NECTAR_TREAT', pos: { x: 0.45, y: 0.72 } });
    assert.equal(drop.ok, true);
    assert.ok(drop.events.some((e) => e.type === 'NECTAR_TREAT_DROP'));
    assert.ok(drop.snapshot.nectarTreat !== null);
    assert.deepEqual(drop.snapshot.nectarTreat.pos, { x: 0.45, y: 0.72 });
    assert.equal(drop.snapshot.nectarTreat.expiresAt, 30_000 + 15_000);
    assert.equal(drop.snapshot.stats.totalTreatsDropped, 1);

    // Exactly 8 bees receive +40% speed boost; remaining 2 stay at 1.0x!
    const boostedCount = bees.filter(
      (b) => Math.abs(drop.snapshot.computedBees[b.id].effectiveSpeedMult - 1.4) < 1e-4,
    ).length;
    const normalCount = bees.filter(
      (b) => Math.abs(drop.snapshot.computedBees[b.id].effectiveSpeedMult - 1.0) < 1e-4,
    ).length;
    assert.equal(boostedCount, 8);
    assert.equal(normalCount, 2);

    // Cooldown rejects immediate second drop
    assert.equal(eng.dispatch({ type: 'DROP_NECTAR_TREAT', pos: { x: 0.5, y: 0.5 } }).ok, false);

    // Tick 14.5s -> 15 nibbles occur (capped at 15) awarding Honey + Pollen
    const pollenBefore = drop.snapshot.currencies.pollen;
    eng.tick(14.5);
    const midSnap = eng.getSnapshot();
    assert.ok(midSnap.nectarTreat !== null);
    assert.equal(midSnap.nectarTreat.nibbles, 15);
    assert.ok(midSnap.currencies.pollen >= pollenBefore + 30);

    // Tick another 1.0s (past 15s) -> treat expires cleanly and speed returns to 1.0x
    eng.tick(1.0);
    const expiredSnap = eng.getSnapshot();
    assert.equal(expiredSnap.nectarTreat, null);
    approx(expiredSnap.computedBees['b0'].effectiveSpeedMult, 1.0);

    // Still on 20s CD at 15.5s, ready after another 5.0s (20.5s total)
    assert.equal(eng.dispatch({ type: 'DROP_NECTAR_TREAT', pos: { x: 0.5, y: 0.5 } }).ok, false);
    eng.tick(5.0);
    const drop2 = eng.dispatch({ type: 'DROP_NECTAR_TREAT', pos: { x: 0.6, y: 0.6 } });
    assert.equal(drop2.ok, true);
    assert.equal(drop2.snapshot.stats.totalTreatsDropped, 2);
  });

  it('supports Morpheus Keeper Avatar & Dream Carlton Doll (forge, 90% frost transfer, CARLTON_REVIVE at 100 charge)', () => {
    const eng = createGameEngine(
      makeSave({
        hives: [makeHive({ id: 'hive-1', type: 'ice' })],
        flowers: [{ id: 'f1', type: 'frost', pos: { x: 0.5, y: 0.8 } }],
        bees: [
          makeBee('carrier', 'worker', 0, {
            faction: 'victoria',
            frost: 0,
            carltonCharge: 0,
            targetFlowerId: 'f1',
          }),
          makeBee('mate', 'worker', 1, {
            faction: 'yan',
            frost: 50,
            targetFlowerId: 'f1',
          }),
        ],
        equipInventory: [
          makeEquip('sh-1', 'shield', 'base'),
          makeEquip('mk-1', 'mask_avemujica', 'base'),
        ],
      }),
      { rng: () => 0.99, now: 50_000 },
    );

    // 1. Switch Keeper Avatar to Morpheus & cheer
    const setMorph = eng.dispatch({
      type: 'UPDATE_SETTINGS',
      patch: { avatarId: 'morpheus' },
    });
    assert.equal(setMorph.ok, true);
    assert.equal(setMorph.snapshot.settings.avatarId, 'morpheus');
    assert.equal(setMorph.snapshot.stats.hasSwitchedAvatar, true);
    assert.equal(setMorph.snapshot.catalog.avatars.morpheus.name, '莫菲丝');
    assert.equal(setMorph.snapshot.catalog.avatars.morpheus.title, '梦城堡主 · 塑灵术师');
    const cheer = eng.dispatch({ type: 'INTERACT_AVATAR' });
    const cheerEv = cheer.events.find((e) => e.type === 'AVATAR_CHEER');
    assert.ok(cheerEv && cheerEv.type === 'AVATAR_CHEER' && cheerEv.avatarId === 'morpheus');
    assert.ok(setMorph.snapshot.catalog.avatars.morpheus.chatter.includes(cheerEv.text));

    // 2. Forge Dream Carlton Doll from shield + mask_avemujica
    const forge = eng.dispatch({ type: 'MERGE_EQUIP', itemIdA: 'sh-1', itemIdB: 'mk-1' });
    assert.equal(forge.ok, true);
    const doll = forge.snapshot.equipInventory.find(
      (e) => e.itemId === 'carlton_doll' && e.tier === 'combo',
    )!;
    assert.ok(doll);

    // Equip Carlton Doll on carrier
    const eqRes = eng.dispatch({ type: 'EQUIP_ITEM', beeId: 'carrier', itemId: doll.id });
    assert.equal(eqRes.ok, true);
    const carrierStats = eqRes.snapshot.computedBees['carrier'];
    assert.equal(carrierStats.visualAura, 'gothic');
    approx(carrierStats.equipBonuses.nectarMult, 1.3);
    approx(carrierStats.equipBonuses.pollenMult, 1.4);
    approx(carrierStats.equipBonuses.iceHoneyMult, 1.3);
    // 90% of Ice Hive frost (2.7/s) transfers to Carlton Doll -> carrier takes only 10% (0.27/s)!
    approx(carrierStats.netFrostPerSec, 2.7 * 0.1);

    // Tick 2.0s -> carrier frost rises by 0.54, carltonCharge rises by 2.7 * 0.9 * 2.0 = 4.86!
    eng.tick(2.0);
    const after2s = eng.getSnapshot();
    const carrier2s = after2s.bees.find((b) => b.id === 'carrier')!;
    approx(carrier2s.frost, 2.7 * 0.1 * 2.0, 1e-3);
    approx(carrier2s.carltonCharge ?? 0, 2.7 * 0.9 * 2.0, 1e-3);
    approx(after2s.computedBees['carrier'].carltonCharge ?? -1, 2.7 * 0.9 * 2.0, 1e-3);

    // 3. Test CARLTON_REVIVE trigger at 100 charge -> resets charge to 0, awards +350% honey/iceHoney burst, clears -20 hive frost!
    const reviveEng = createGameEngine(
      makeSave({
        hives: [makeHive({ id: 'hive-1', type: 'ice' })],
        flowers: [{ id: 'f1', type: 'frost', pos: { x: 0.5, y: 0.8 } }],
        bees: [
          makeBee('carrier', 'worker', 0, {
            faction: 'victoria',
            frost: 10,
            carltonCharge: 96,
            equipIds: ['doll-1'],
            targetFlowerId: 'f1',
          }),
          makeBee('mate', 'worker', 1, {
            faction: 'yan',
            frost: 60,
            targetFlowerId: 'f1',
          }),
        ],
        equipInventory: [makeEquip('doll-1', 'carlton_doll', 'combo')],
      }),
      { rng: () => 0.99, now: 60_000 },
    );

    const honeyBefore = reviveEng.getSnapshot().currencies.honey;
    const iceBefore = reviveEng.getSnapshot().currencies.iceHoney;
    const revEvents = reviveEng.tick(2.5);
    const revEv = revEvents.find((e) => e.type === 'CARLTON_REVIVE');
    assert.ok(revEv && revEv.type === 'CARLTON_REVIVE');
    assert.equal(revEv.beeId, 'carrier');
    assert.equal(revEv.hiveId, 'hive-1');
    assert.ok(revEv.honeyBonus >= 50);
    assert.equal(revEv.frostCleared, 20);

    const afterRev = reviveEng.getSnapshot();
    assert.ok(afterRev.currencies.honey >= honeyBefore + revEv.honeyBonus);
    assert.ok(afterRev.currencies.iceHoney > iceBefore);
    // Charge reset cleanly after hitting 100 (at ~1.65s, leaving <= 2.5 charge accrued afterward)
    assert.ok((afterRev.bees.find((b) => b.id === 'carrier')!.carltonCharge ?? 0) < 5);
    // Mate frost (60 + 2.5*2.7 - 20 = 46.75) dropped well below 60!
    assert.ok(afterRev.bees.find((b) => b.id === 'mate')!.frost < 50);
  });

  it('applies v2.1 §9.6 early-game pacing ramp on standard/souls without hurting casual', () => {
    const eng = createGameEngine(
      makeSave({
        currencies: { honey: 10_000, pollen: 500, iceHoney: 0, skillPoints: 0 },
      }),
      { rng: () => 0.5, now: 10_000 },
    );

    // Standard (1.50x): first 3 skill points ramp 1.0x -> 1.15x -> 1.30x -> full 1.50x at n=3
    assert.equal(eng.getSnapshot().pricing.skillPointHoneyCost, 50);
    eng.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' });
    assert.equal(eng.getSnapshot().pricing.skillPointHoneyCost, Math.round(71 * 1.15)); // 82
    eng.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' });
    assert.equal(eng.getSnapshot().pricing.skillPointHoneyCost, Math.round(101 * 1.3)); // 131
    eng.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' });
    assert.equal(eng.getSnapshot().pricing.skillPointHoneyCost, Math.round(143 * 1.5)); // 215

    // First 4 recruited bees (totalBees = 2 < 6) get 0.75x subsidy -> 1.125x!
    const workerCostEarly = eng.getSnapshot().pricing.beeCosts.worker;
    const baseWorker2 = getBeeRecruitCost('worker', 2, 1.0);
    assert.equal(workerCostEarly, Math.round(baseWorker2 * 1.125));

    // 2nd hive (hiveCount === 1) gets 0.75x subsidy -> 1.125x!
    assert.equal(
      eng.getSnapshot().pricing.hiveCosts.standard.honey,
      Math.round((180 * 1.125) / 10) * 10, // 200
    );

    // Build 2nd hive -> 3rd hive (hiveCount === 2) uses full 1.50x!
    assert.equal(eng.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' }).ok, true);
    assert.equal(
      eng.getSnapshot().pricing.hiveCosts.standard.honey,
      Math.round((180 * 1.48 * 1.5) / 10) * 10, // 400
    );

    // Recruit 4 more bees (totalBees reaches 6) -> 7th bee uses full 1.50x!
    for (let i = 0; i < 4; i++) {
      assert.equal(eng.dispatch({ type: 'RECRUIT_BEE', beeType: 'worker' }).ok, true);
    }
    assert.equal(eng.getSnapshot().bees.length, 6);
    const baseWorker6 = getBeeRecruitCost('worker', 6, 1.0);
    assert.equal(eng.getSnapshot().pricing.beeCosts.worker, Math.round(baseWorker6 * 1.5));

    // Casual (0.85x) keeps 0.85x at n=0 (never raised to 1.0x!)
    const casualEng = createGameEngine(
      makeSave({ souls: { ...createDefaultSave().souls!, difficulty: 'casual' } }),
    );
    assert.equal(casualEng.getSnapshot().pricing.skillPointHoneyCost, Math.round(50 * 0.85));
  });

  it('migrates v2.0 saves missing v2.1 fields with cozy defaults and clamps soundVolume', () => {
    const legacyV2Save = createDefaultSave(100_000);
    // Strip all v2.1 fields to simulate an existing v2.0 save on disk
    delete (legacyV2Save as Partial<GameSaveData>).claimedMissions;
    delete (legacyV2Save.settings as Partial<GameSaveData['settings']>).soundEnabled;
    delete (legacyV2Save.settings as Partial<GameSaveData['settings']>).soundVolume;
    delete (legacyV2Save.settings as Partial<GameSaveData['settings']>).cozyFloatingText;
    delete legacyV2Save.stats.totalTreatsDropped;
    delete legacyV2Save.stats.totalDefrostPulses;
    delete legacyV2Save.stats.hasSwitchedAvatar;
    delete legacyV2Save.hives[0].autoDefrostTimer;
    delete legacyV2Save.hives[0].defrost5CooldownUntil;
    delete legacyV2Save.bees[0].carltonCharge;

    const eng = createGameEngine(legacyV2Save, { rng: () => 0.5, now: 100_000 });
    const snap = eng.getSnapshot();
    assert.equal(snap.settings.soundEnabled, true);
    approx(snap.settings.soundVolume, 0.45);
    assert.equal(snap.settings.cozyFloatingText, true);
    assert.equal(snap.missions.length, 12);
    assert.equal(snap.nectarTreat, null);
    assert.equal(snap.stats.totalTreatsDropped, 0);
    assert.equal(snap.stats.totalDefrostPulses, 0);
    assert.equal(snap.stats.hasSwitchedAvatar, false);
    assert.equal(snap.computedHives['hive-1'].autoDefrostTimer, 0);
    assert.equal(snap.bees[0].carltonCharge, 0);
    assert.equal(snap.computedBees['bee-1'].carltonCharge, undefined);

    // soundVolume clamping in UPDATE_SETTINGS
    const volRes = eng.dispatch({
      type: 'UPDATE_SETTINGS',
      patch: { soundEnabled: false, soundVolume: 2.5, cozyFloatingText: false },
    });
    assert.equal(volRes.ok, true);
    assert.equal(volRes.snapshot.settings.soundEnabled, false);
    assert.equal(volRes.snapshot.settings.soundVolume, 1.0);
    assert.equal(volRes.snapshot.settings.cozyFloatingText, false);
  });
});

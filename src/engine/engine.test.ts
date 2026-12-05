import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HIVE_SLOTS,
  MAX_FLOWERS,
  MAX_HIVES,
  type BeeEntity,
  type BeeType,
  type EliteTier,
  type FlowerEntity,
  type GameSaveData,
  type HiveEntity,
  type TechNodeId,
} from '../shared/types';
import {
  GAME_CATALOG,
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

function makeSave(overrides: Partial<GameSaveData> = {}): GameSaveData {
  const base = createDefaultSave(1_000_000);
  return {
    ...base,
    ...overrides,
    currencies: { ...base.currencies, ...(overrides.currencies ?? {}) },
    settings: { ...base.settings, ...(overrides.settings ?? {}) },
    stats: { ...base.stats, ...(overrides.stats ?? {}) },
  };
}

describe('1. Starter State & Catalog Integrity', () => {
  it('initializes lively starter desktop state matching GAME_DESIGN.md §1.3', () => {
    const engine = createGameEngine(undefined, { rng: () => 0.5, now: 1000 });
    const snap = engine.getSnapshot();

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
    assert.equal(snap.bees[0].hiveId, 'hive-1');
    assert.equal(snap.bees[1].hiveId, 'hive-1');
    assert.notEqual(snap.bees[0].tripProgress, snap.bees[1].tripProgress);
    assert.equal(snap.flowers.length, 2);
    approx(snap.floralAbundanceBonus, 0.05);
    assert.ok(snap.rates.honeyPerSec > 3.0);
    assert.ok(snap.rates.pollenPerSec > 1.0);
    assert.equal(snap.rates.iceHoneyPerSec, 0);
    assert.equal(snap.catalog.techNodes.length, 15);
    const totalPoints = snap.catalog.techNodes.reduce((sum, n) => sum + n.costPoints, 0);
    assert.equal(totalPoints, 24);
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
    // 0  1  2  3
    // 4  5  6  7
    // 8  9 10 11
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
    // Swift at slot 5 (1,1); WorkerA at slot 1 (cardinal), WorkerB at slot 0 (diagonal)
    const save = makeSave({
      flowers: [{ id: 'flower-1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('s1', 'swift', 5),
        makeBee('w-card', 'worker', 1),
        makeBee('w-diag', 'worker', 0),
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

    // Synergy links should only connect 5 -> 1, not 5 -> 0
    assert.equal(h.synergyLinks.length, 1);
    assert.deepEqual(h.synergyLinks[0], { fromSlot: 5, toSlot: 1, kind: 'swift', value: 0.25 });
  });

  it('upgrades ALL Swift bees in the same hive to 8-neighbor aura when >=3 Swift bees are deployed', () => {
    // Place 3 Swift bees at slots 5, 6, 9; Worker at slot 0 (diagonal to 5!)
    const save = makeSave({
      flowers: [{ id: 'flower-1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('s1', 'swift', 5, { elite: 0 }),
        makeBee('s2', 'swift', 6, { elite: 1 }),
        makeBee('s3', 'swift', 9, { elite: 2 }),
        makeBee('w-diag', 'worker', 0),
      ],
    });
    const engine = createGameEngine(save);
    const snap = engine.getSnapshot();
    const h = snap.computedHives['hive-1'];
    assert.equal(h.swiftCount, 3);
    assert.equal(h.swiftTier3Active, true);

    // Worker at slot 0 is diagonal to s1(slot 5, E0 +0.25) AND gets E2 global +0.08 from s3
    approx(snap.computedBees['w-diag'].swiftAura, 0.25);
    approx(snap.computedBees['w-diag'].effectiveSpeedMult, 1.0 * (1 + 0.25 + 0.08));

    // Swift bees buff each other! s1(slot 5) is adjacent to s2(slot 6, E1 +0.40) and s3(slot 9, E2 +0.60)
    approx(snap.computedBees['s1'].swiftAura, 0.4 + 0.6);
    approx(snap.computedBees['s1'].effectiveSpeedMult, 1.0 * (1 + 1.0 + 0.08));

    // Diagonal link 5 -> 0 must exist in synergyLinks
    assert.ok(
      h.synergyLinks.some((l) => l.fromSlot === 5 && l.toSlot === 0 && l.kind === 'swift'),
    );

    // Unassigning one Swift bee reverts hive back to <3 (4-neighbor mode)
    const res = engine.dispatch({ type: 'UNASSIGN_BEE', beeId: 's3' });
    assert.equal(res.ok, true);
    assert.equal(res.snapshot.computedHives['hive-1'].swiftCount, 2);
    assert.equal(res.snapshot.computedHives['hive-1'].swiftTier3Active, false);
    approx(res.snapshot.computedBees['w-diag'].swiftAura, 0);
  });

  it('caps Swift neighbor aura at +220% and excludes frozen Swift bees from emitting auras', () => {
    // Surround slot 5 with 6 E2 Swift bees in a Farsight hive with synergy_boost -> huge raw sum capped at 2.20
    const save = makeSave({
      hives: [
        {
          id: 'hive-1',
          name: 'Farsight',
          type: 'farsight',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      unlockedTech: ['synergy_boost'],
      bees: [
        makeBee('center', 'worker', 5),
        makeBee('s1', 'swift', 0, { elite: 2 }),
        makeBee('s2', 'swift', 1, { elite: 2 }),
        makeBee('s3', 'swift', 2, { elite: 2 }),
        makeBee('s4', 'swift', 4, { elite: 2 }),
        makeBee('s5', 'swift', 6, { elite: 2 }),
        makeBee('s6', 'swift', 9, { elite: 2 }),
      ],
    });
    const snap = createGameEngine(save).getSnapshot();
    approx(snap.computedBees['center'].swiftAura, 2.2);
    // Global E2 speed: 6 * 0.08 = 0.48 -> total speed mult = 1 + 2.20 + 0.48 = 3.68
    approx(snap.computedBees['center'].effectiveSpeedMult, 3.68);

    // Now test frozen Swift bee in Ice Hive: pact stays active for >=3 deployed, frozen bee gives no aura
    const iceSave = makeSave({
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      bees: [
        makeBee('s1', 'swift', 5, { frost: 100 }), // frozen
        makeBee('s2', 'swift', 6, { frost: 0 }),
        makeBee('s3', 'swift', 10, { frost: 0 }),
        makeBee('w-diag-s1', 'worker', 0), // diagonal only to frozen s1
        makeBee('w-diag-s2', 'worker', 3), // diagonal to non-frozen s2(6)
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
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      flowers: [{ id: 'flower-sun', type: 'sun', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('st0', 'steadfast', 0, { elite: 0, targetFlowerId: 'flower-sun' }),
        makeBee('w-adj0', 'worker', 1, { targetFlowerId: 'flower-sun' }),
        makeBee('st2', 'steadfast', 6, { elite: 2, targetFlowerId: 'flower-sun' }),
        makeBee('w-diag2', 'worker', 11, { frost: 80, targetFlowerId: 'flower-sun' }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });
    const snap = engine.getSnapshot();

    // st0 (E0): self resist 60% -> netFrost = 6 * 0.40 = 2.4/s
    approx(snap.computedBees['st0'].netFrostPerSec, 2.4);
    // w-adj0 (slot 1): adjacent to st0 (4-dir, 35%) AND diagonal to st2 (slot 6, E2 8-dir, 65% + -1.5/s thaw)!
    // Shield sum = 0.35 + 0.65 = 1.00 -> capped at 0.85!
    // netFrost = 6 * (1 - 0) * (1 - 0.85) - 1.5 = 0.9 - 1.5 = -0.6/s!
    approx(snap.computedBees['w-adj0'].netFrostPerSec, 6.0 * 0.15 - 1.5);
    // st2 (E2): self resist 90%, no steadfast neighbors -> 6 * 0.10 = 0.6/s
    approx(snap.computedBees['st2'].netFrostPerSec, 0.6);
    // w-diag2 (slot 11): diagonal to st2 (slot 6, E2 8-dir 65% + -1.5/s) -> 6 * 0.35 - 1.5 = 0.6/s
    approx(snap.computedBees['w-diag2'].netFrostPerSec, 6.0 * 0.35 - 1.5);

    // Check Steadfast E2 Sun flower harvest nectar:
    // baseNectar 14 * eliteYield 2.60 * sun 1.35 * floralAbundance 1.0 * steadfastE1 1.15 * sunSteadfast 1.20
    const expectedNectar = 14.0 * 2.6 * 1.35 * 1.0 * 1.15 * 1.2;
    const expectedHoney = expectedNectar * 0.8; // ice hive honeyMult = 0.8
    const expectedIceHoney = expectedNectar * 0.45;
    // Tick exact cycle of st2: 4.8 / 1.35 = 3.55555...s
    const events = engine.tick(4.8 / 1.35 + 0.05);
    const st2Harvest = events.find((e) => e.type === 'HARVEST' && e.beeId === 'st2');
    assert.ok(st2Harvest && st2Harvest.type === 'HARVEST');
    approx(st2Harvest.honey, expectedHoney, 1e-3);
    approx(st2Harvest.iceHoney, expectedIceHoney, 1e-3);
  });

  it('applies Assist E0 4-dir, E1 8-dir, E2 global buff, Ice Honey 50% weight & Osmanthus bloom', () => {
    const save = makeSave({
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      flowers: [{ id: 'f-osm', type: 'osmanthus', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('a0', 'assist', 5, { elite: 0, targetFlowerId: 'f-osm' }),
        makeBee('w-card', 'worker', 1, { targetFlowerId: 'f-osm' }),
        makeBee('w-diag', 'worker', 0, { targetFlowerId: 'f-osm' }),
      ],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });
    let snap = engine.getSnapshot();
    // E0 assist: 4-dir only
    approx(snap.computedBees['w-card'].assistHoneyBuff, 0.3);
    approx(snap.computedBees['w-card'].assistPollenBuff, 0.45);
    approx(snap.computedBees['w-diag'].assistHoneyBuff, 0);

    // Upgrade to E1 -> expands to 8-dir (+0.45 honey, +0.70 pollen)
    const saveE1 = makeSave({
      ...save,
      bees: [
        makeBee('a1', 'assist', 5, { elite: 1, targetFlowerId: 'f-osm' }),
        makeBee('w-diag', 'worker', 0, { targetFlowerId: 'f-osm' }),
      ],
    });
    snap = createGameEngine(saveE1).getSnapshot();
    approx(snap.computedBees['w-diag'].assistHoneyBuff, 0.45);
    approx(snap.computedBees['w-diag'].assistPollenBuff, 0.7);

    // Upgrade to E2 -> 8-dir (+0.65/+1.00) + global (+0.15/+0.25) = +0.80 honey / +1.25 pollen
    const saveE2 = makeSave({
      ...save,
      bees: [
        makeBee('a2', 'assist', 5, { elite: 2, targetFlowerId: 'f-osm', tripProgress: 0.99 }),
        makeBee('w-diag', 'worker', 0, { targetFlowerId: 'f-osm', tripProgress: 0.5 }),
      ],
    });
    const eng2 = createGameEngine(saveE2, { rng: () => 0.99 });
    snap = eng2.getSnapshot();
    approx(snap.computedBees['w-diag'].assistHoneyBuff, 0.8);
    approx(snap.computedBees['w-diag'].assistPollenBuff, 1.25);
    // Self gets global E2 bonus only
    approx(snap.computedBees['a2'].assistHoneyBuff, 0.15);
    approx(snap.computedBees['a2'].assistPollenBuff, 0.25);

    // Tick briefly so a2 harvests osmanthus -> triggers +10% hive bloom
    const preRate = snap.computedBees['w-diag'].estHoneyPerSec;
    eng2.tick(0.2);
    const postRate = eng2.getSnapshot().computedBees['w-diag'].estHoneyPerSec;
    approx(postRate / preRate, 1.1, 1e-3);

    // Verify 50% assist weight on Ice Honey
    // For w-diag: assistHoneyBuff = 0.80 -> ice honey gets *(1 + 0.80 * 0.50) = *1.40
    const wHarvestEvents = eng2.tick(2.5);
    const wHarvest = wHarvestEvents.find((e) => e.type === 'HARVEST' && e.beeId === 'w-diag');
    assert.ok(wHarvest && wHarvest.type === 'HARVEST');
    const nectar = 6.0 * 1.0 * 1.3; // osmanthus nectarMult 1.3
    approx(wHarvest.iceHoney, nectar * 0.45 * (1 + 0.8 * 0.5) * 1.1, 1e-3);
  });

  it('applies Precision E0/E1/E2 crits, +3 bonus crit pollen, Clover +12% crit, and E2 4-dir share', () => {
    const save = makeSave({
      flowers: [{ id: 'f-clover', type: 'clover', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('p2', 'precision', 5, { elite: 2, targetFlowerId: 'f-clover', tripProgress: 0.95 }),
        makeBee('w-card', 'worker', 1, { targetFlowerId: 'f-clover', tripProgress: 0.95 }),
        makeBee('w-diag', 'worker', 0, { targetFlowerId: 'f-clover' }),
      ],
    });
    // rng = 0.0 -> always crits!
    const engine = createGameEngine(save, { rng: () => 0.0 });
    const snap = engine.getSnapshot();

    approx(snap.computedBees['p2'].critChance, 0.65);
    approx(snap.computedBees['p2'].critMult, 3.2);
    // Cardinal neighbor gets +15% crit chance and +0.4x crit mult
    approx(snap.computedBees['w-card'].critChance, 0.05 + 0.15);
    approx(snap.computedBees['w-card'].critMult, 1.5 + 0.4);
    // Diagonal neighbor gets NO precision E2 share
    approx(snap.computedBees['w-diag'].critChance, 0.05);
    approx(snap.computedBees['w-diag'].critMult, 1.5);

    const events = engine.tick(0.5);
    const p2Harvest = events.find((e) => e.type === 'HARVEST' && e.beeId === 'p2');
    assert.ok(p2Harvest && p2Harvest.type === 'HARVEST');
    assert.equal(p2Harvest.isCrit, true);
    // Precision E2 harvest on Clover (1.10 nectar, 1.30 pollen):
    // honey = 9.0 * 2.60 * 1.10 * 3.2
    approx(p2Harvest.honey, 9.0 * 2.6 * 1.1 * 3.2, 1e-3);
    // pollen = 3.5 * 2.60 * 1.30 * 3.2 + 3 (E1+ crit bonus pollen)
    approx(p2Harvest.pollen, 3.5 * 2.6 * 1.3 * 3.2 + 3, 1e-3);
  });

  it('applies Worker E1 hive collaboration and E2 +20% nectar + every-5-harvests thaw perk', () => {
    const save = makeSave({
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: true,
          warmerOn: true,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      flowers: [{ id: 'f-gold', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('w2', 'worker', 0, {
          elite: 2,
          harvestCount: 4, // next harvest is #5!
          tripProgress: 0.95,
          frost: 0,
          warmImmunitySec: 10,
          targetFlowerId: 'f-gold',
        }),
        makeBee('cold-mate', 'worker', 1, {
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
    // workerCollab = 1 + 1*0.03 = 1.03, workerE2Bonus = 1.20, ice hive honeyMult = 0.80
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
      hives: [
        {
          id: 'hive-1',
          name: 'Farsight',
          type: 'farsight',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      unlockedTech: ['synergy_boost'],
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [
        makeBee('s0', 'swift', 0, { targetFlowerId: 'f1' }),
        makeBee('a0', 'assist', 5, { targetFlowerId: 'f1' }),
        makeBee('w0', 'worker', 1, { targetFlowerId: 'f1', tripProgress: 0.95 }),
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
    assert.deepEqual(convertCost, { honey: 490, pollen: 80 });

    const res = engine.dispatch({
      type: 'CONVERT_HIVE',
      hiveId: 'hive-1',
      targetType: 'farsight',
    });
    assert.equal(res.ok, true);
    assert.equal(res.snapshot.hives[0].type, 'farsight');
    assert.equal(res.snapshot.bees.length, 2);
    assert.equal(res.snapshot.bees[0].hiveId, 'hive-1');
    assert.equal(res.snapshot.currencies.honey, 2000 - 490);
    assert.equal(res.snapshot.currencies.pollen, 500 - 80);
  });
});

describe('6. Ice Hive (冰蜂巢) Frost Physics, Freezing & All 4 Thaw Counters', () => {
  it('builds frost 0 -> chilled (50, -30% speed) -> frozen (100, stops working)', () => {
    const save = makeSave({
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      flowers: [{ id: 'f-frost', type: 'frost', pos: { x: 0.5, y: 0.8 } }],
      bees: [makeBee('w1', 'worker', 0, { targetFlowerId: 'f-frost' })],
    });
    const engine = createGameEngine(save, { rng: () => 0.99 });

    // At +6/s, after 9s frost = 54 (chilled)
    const ev1 = engine.tick(9.0);
    assert.ok(ev1.some((e) => e.type === 'BEE_CHILLED' && e.beeId === 'w1'));
    let snap = engine.getSnapshot();
    approx(snap.bees[0].frost, 54);
    assert.equal(snap.computedBees['w1'].frostState, 'chilled');
    approx(snap.computedBees['w1'].effectiveSpeedMult, 0.7);
    assert.ok(snap.currencies.iceHoney > 0); // produced iceHoney before freezing!

    // Another 8s -> hits 100 (frozen)
    const ev2 = engine.tick(8.0);
    assert.ok(ev2.some((e) => e.type === 'BEE_FROZEN' && e.beeId === 'w1'));
    snap = engine.getSnapshot();
    assert.equal(snap.bees[0].frost, 100);
    assert.equal(snap.computedBees['w1'].frostState, 'frozen');
    assert.equal(snap.computedBees['w1'].effectiveSpeedMult, 0);
    assert.equal(snap.computedBees['w1'].effectiveCycleSec, Infinity);
    assert.equal(snap.computedBees['w1'].estHoneyPerSec, 0);

    // While frozen, ticking produces ZERO harvests
    const harvestsBefore = snap.stats.totalHarvests;
    const ev3 = engine.tick(10.0);
    assert.equal(ev3.filter((e) => e.type === 'HARVEST').length, 0);
    assert.equal(engine.getSnapshot().stats.totalHarvests, harvestsBefore);
  });

  it('supports Counter 1 (INTERACT_BEE warm/thaw + 10s immunity & PAT_HIVE cooldown)', () => {
    const save = makeSave({
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      bees: [makeBee('w1', 'worker', 0, { frost: 100 })],
    });
    const engine = createGameEngine(save, { rng: () => 0.5 });

    // Click 1 via INTERACT_BEE -> -40 frost (100 -> 60), unfrozen + 10s warm immunity!
    const r1 = engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' });
    assert.equal(r1.ok, true);
    assert.ok(r1.events.some((e) => e.type === 'BEE_WARMED' && e.frostDelta === -40 && e.thawed));
    assert.equal(r1.snapshot.bees[0].frost, 60);
    assert.equal(r1.snapshot.bees[0].warmImmunitySec, 10);

    // During warm immunity, frost does NOT rise!
    engine.tick(5.0);
    assert.equal(engine.getSnapshot().bees[0].frost, 60);

    // PAT_HIVE drops frost by -15 (60 -> 45) and starts 5s cooldown
    const pat1 = engine.dispatch({ type: 'PAT_HIVE', hiveId: 'hive-1' });
    assert.equal(pat1.ok, true);
    assert.equal(pat1.snapshot.bees[0].frost, 45);
    assert.equal(pat1.snapshot.hives[0].patCooldownSec, 5);

    // Second immediate PAT_HIVE rejected due to cooldown
    const pat2 = engine.dispatch({ type: 'PAT_HIVE', hiveId: 'hive-1' });
    assert.equal(pat2.ok, false);

    // Click twice more to reach 0 frost, then INTERACT_BEE switches to PET_BEE!
    engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' }); // 45 -> 5
    engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' }); // 5 -> 0
    assert.equal(engine.getSnapshot().bees[0].frost, 0);

    const petRes = engine.dispatch({ type: 'INTERACT_BEE', beeId: 'w1' });
    assert.equal(petRes.ok, true);
    assert.ok(petRes.events.some((e) => e.type === 'BEE_PETTED' && e.honeyBonus >= 3));
  });

  it('supports Counter 3 (Originium Warmer install/toggle + Heat Pulse) and Counter 4 (Anti-Frost Tech & 20s Thermostat auto-thaw)', () => {
    const save = makeSave({
      currencies: { honey: 1000, pollen: 0, iceHoney: 100, skillPoints: 10 },
      unlockedTech: ['unlock_steadfast', 'unlock_ice_hive', 'unlock_warmer'],
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      bees: [makeBee('w1', 'worker', 0, { frost: 95 })],
    });
    const engine = createGameEngine(save);

    // Buy warmer -> costs 350 honey + 40 iceHoney, turns warmer on -> frost rate 6 * 0.35 = 2.1/s
    const buyRes = engine.dispatch({ type: 'BUY_WARMER', hiveId: 'hive-1' });
    assert.equal(buyRes.ok, true);
    assert.equal(buyRes.snapshot.hives[0].hasWarmer, true);
    assert.equal(buyRes.snapshot.hives[0].warmerOn, true);
    approx(buyRes.snapshot.computedBees['w1'].netFrostPerSec, 6.0 * 0.35);

    // Toggle warmer off -> back to 6.0/s
    const offRes = engine.dispatch({ type: 'TOGGLE_WARMER', hiveId: 'hive-1' });
    assert.equal(offRes.snapshot.hives[0].warmerOn, false);
    approx(offRes.snapshot.computedBees['w1'].netFrostPerSec, 6.0);

    // Trigger Heat Pulse -> -60 frost (95 -> 35), 30s cooldown
    const pulseRes = engine.dispatch({ type: 'TRIGGER_HEAT_PULSE', hiveId: 'hive-1' });
    assert.equal(pulseRes.ok, true);
    assert.equal(pulseRes.snapshot.bees[0].frost, 35);
    assert.equal(pulseRes.snapshot.hives[0].heatPulseCooldownSec, 30);
    assert.equal(engine.dispatch({ type: 'TRIGGER_HEAT_PULSE', hiveId: 'hive-1' }).ok, false);

    // Unlock frost_coating (-35% frost, -60 manual click thaw) and kjerag_thermostat (-50% frost, 20s auto-thaw)
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'frost_coating' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'kjerag_thermostat' }).ok, true);

    // Turn warmer back on -> frost rate = 6 * 0.35 * 0.65 * 0.50 = 0.6825/s
    engine.dispatch({ type: 'TOGGLE_WARMER', hiveId: 'hive-1' });
    approx(engine.getSnapshot().computedBees['w1'].netFrostPerSec, 6.0 * 0.35 * 0.65 * 0.5);

    // Verify manual thaw is now -60 with frost_coating
    const frozenSave = makeSave({
      unlockedTech: ['unlock_steadfast', 'unlock_ice_hive', 'unlock_warmer', 'frost_coating', 'kjerag_thermostat'],
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      bees: [
        makeBee('w-click', 'worker', 0, { frost: 100 }),
        makeBee('w-auto', 'worker', 1, { frost: 100 }),
      ],
    });
    const engTherm = createGameEngine(frozenSave);
    const clickRes = engTherm.dispatch({ type: 'WARM_BEE', beeId: 'w-click' });
    assert.equal(clickRes.ok, true);
    assert.equal(clickRes.snapshot.bees.find((b) => b.id === 'w-click')!.frost, 40);

    // Tick 20s -> w-auto automatically thaws to frost = 40 via kjerag_thermostat!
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
    // Skill points (Honey): 50, 71, 101, 143, 203, 289
    assert.deepEqual(
      [0, 1, 2, 3, 4, 5].map((n) => getSkillPointHoneyCost(n)),
      [50, 71, 101, 143, 203, 289],
    );
    // Skill points (Ice Honey): 35, 51, 74, 107
    assert.deepEqual(
      [0, 1, 2, 3].map((m) => getSkillPointIceCost(m)),
      [35, 51, 74, 107],
    );
    // Worker recruit costs: 1st(k=0)=25, 5th(k=4)=39, 10th(k=9)=69
    assert.equal(getBeeRecruitCost('worker', 0), 25);
    assert.equal(getBeeRecruitCost('worker', 4), 39);
    assert.equal(getBeeRecruitCost('worker', 9), 69);
    // Standard hive build costs: 2nd(h=1)=180, 3rd=270, 4th=390, 5th=580, 9th(h=8)=2800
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

    // Ice Honey skill point purchase blocked until unlock_ice_hive
    assert.equal(
      engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'iceHoney' }).ok,
      false,
    );

    // Buy 3 points with Honey: 50 + 71 + 101 = 222
    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' }).ok, true);
    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' }).ok, true);
    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'honey' }).ok, true);
    assert.equal(engine.getSnapshot().currencies.skillPoints, 3);
    assert.equal(engine.getSnapshot().currencies.honey, 5000 - (50 + 71 + 101));
    assert.equal(engine.getSnapshot().pricing.skillPointHoneyCost, 143);

    // Cannot unlock assist (requiresAny swift|steadfast), precision, e2, ice_hive yet
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_assist' }).ok, false);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_ice_hive' }).ok, false);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_e2' }).ok, false);

    // Unlock steadfast (1 pt) -> unlocks ice_hive (2 pts) -> unlocks Ice Honey skill point shop!
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_steadfast' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_ice_hive' }).ok, true);
    assert.equal(engine.getSnapshot().pricing.skillPointIceUnlocked, true);

    // Now buy skill point with Ice Honey (cost 35, then 51)
    const iceBuy = engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'iceHoney' });
    assert.equal(iceBuy.ok, true);
    assert.equal(iceBuy.snapshot.currencies.iceHoney, 500 - 35);
    assert.equal(iceBuy.snapshot.pricing.skillPointIceCost, 51);

    // Unlocking assist via requiresAny (steadfast unlocked!) now works once we have 2 pts
    assert.equal(engine.dispatch({ type: 'BUY_SKILL_POINT', currency: 'iceHoney' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_assist' }).ok, true);
    // Double-unlock rejected
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_assist' }).ok, false);
  });

  it('enforces E0 -> E1 -> E2 evolution gates, costs, events, and multipliers', () => {
    const save = makeSave({
      currencies: { honey: 2000, pollen: 500, iceHoney: 200, skillPoints: 10 },
      bees: [makeBee('w1', 'worker', 0)],
    });
    const engine = createGameEngine(save);

    // Blocked before unlock_e1
    assert.equal(engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' }).ok, false);

    // Unlock E1 and promote w1 to E1 (120H, 35P)
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_e1' }).ok, true);
    const e1Res = engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' });
    assert.equal(e1Res.ok, true);
    assert.equal(e1Res.snapshot.bees[0].elite, 1);
    assert.ok(e1Res.events.some((e) => e.type === 'BEE_EVOLVED' && e.newElite === 1));
    assert.equal(e1Res.snapshot.currencies.honey, 2000 - 120);
    assert.equal(e1Res.snapshot.currencies.pollen, 500 - 35);
    approx(e1Res.snapshot.computedBees['w1'].effectiveSpeedMult, 1.15);

    // E2 blocked until unlock_e2 (which requires unlock_e1 + unlock_ice_hive)
    assert.equal(engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' }).ok, false);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_steadfast' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_ice_hive' }).ok, true);
    assert.equal(engine.dispatch({ type: 'UNLOCK_TECH', techId: 'unlock_e2' }).ok, true);

    const e2Res = engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' });
    assert.equal(e2Res.ok, true);
    assert.equal(e2Res.snapshot.bees[0].elite, 2);
    assert.equal(e2Res.snapshot.currencies.iceHoney, 200 - 45);
    approx(e2Res.snapshot.computedBees['w1'].effectiveSpeedMult, 1.35);

    // Cannot evolve past E2
    assert.equal(engine.dispatch({ type: 'EVOLVE_BEE', beeId: 'w1' }).ok, false);
  });
});

describe('8. Max 9 Hives, 12 Slots/Hive, Reserve Bench, Flowers & Airdrops', () => {
  it('expands hive cap 2 -> 4 -> 6 -> 9, enforces max 9 hives, and routes 13th bee to reserve bench', () => {
    const save = makeSave({
      currencies: { honey: 1_000_000, pollen: 100_000, iceHoney: 10_000, skillPoints: 10 },
    });
    const engine = createGameEngine(save);

    // Starts with 1 hive, cap 2 -> can build 1 more, then blocked
    assert.equal(engine.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' }).ok, true);
    assert.equal(engine.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' }).ok, false);

    // Expand cap 2 -> 4 -> 6 -> 9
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
    // 10th hive rejected!
    assert.equal(engine.dispatch({ type: 'BUILD_HIVE', hiveType: 'standard' }).ok, false);

    // Fill hive-1 to all 12 slots (already has 2 starter bees -> recruit 10 more into hive-1)
    for (let i = 0; i < HIVE_SLOTS - 2; i++) {
      const r = engine.dispatch({
        type: 'RECRUIT_BEE',
        beeType: 'worker',
        targetHiveId: 'hive-1',
      });
      assert.equal(r.ok, true);
    }
    assert.equal(engine.getSnapshot().computedHives['hive-1'].beeCount, HIVE_SLOTS);

    // 13th bee targeting full hive-1 goes to Reserve Bench
    const benchRes = engine.dispatch({
      type: 'RECRUIT_BEE',
      beeType: 'worker',
      targetHiveId: 'hive-1',
    });
    assert.equal(benchRes.ok, true);
    const benched = benchRes.snapshot.bees[benchRes.snapshot.bees.length - 1];
    assert.equal(benched.hiveId, null);
    assert.equal(benched.slotIndex, null);

    // SWAP_SLOTS and PLACE_BEE from bench onto occupied slot
    const swapRes = engine.dispatch({ type: 'SWAP_SLOTS', hiveId: 'hive-1', slotA: 0, slotB: 11 });
    assert.equal(swapRes.ok, true);
    const placeRes = engine.dispatch({
      type: 'PLACE_BEE',
      beeId: benched.id,
      hiveId: 'hive-1',
      slotIndex: 0,
    });
    assert.equal(placeRes.ok, true);
    assert.equal(
      placeRes.snapshot.bees.find((b) => b.id === benched.id)!.slotIndex,
      0,
    );
    assert.equal(placeRes.snapshot.computedHives['hive-1'].beeCount, HIVE_SLOTS);
  });

  it('enforces MAX_FLOWERS = 12, floral abundance up to +55%, affinity weights & flower removal', () => {
    const save = makeSave({
      currencies: { honey: 50_000, pollen: 10_000, iceHoney: 0, skillPoints: 0 },
    });
    const engine = createGameEngine(save);

    // Starts with 2 flowers; plant 10 more to reach 12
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

    // 13th flower rejected
    assert.equal(engine.dispatch({ type: 'PLANT_FLOWER', flowerType: 'gold' }).ok, false);

    // Verify affinity weights
    const iceHive: HiveEntity = { ...snap.hives[0], type: 'ice' };
    const frostFlower = snap.flowers.find((f) => f.type === 'frost')!;
    const cloverFlower = snap.flowers.find((f) => f.type === 'clover')!;
    const sunFlower = snap.flowers.find((f) => f.type === 'sun')!;
    const osmanthusFlower = snap.flowers.find((f) => f.type === 'osmanthus')!;
    assert.equal(getFlowerAffinityWeight(makeBee('b', 'worker', 0), iceHive, frostFlower), 2.5);
    assert.equal(getFlowerAffinityWeight(makeBee('b', 'precision', 0), snap.hives[0], cloverFlower), 2.2);
    assert.equal(getFlowerAffinityWeight(makeBee('b', 'steadfast', 0), snap.hives[0], sunFlower), 2.0);
    assert.equal(getFlowerAffinityWeight(makeBee('b', 'assist', 0), snap.hives[0], osmanthusFlower), 2.2);

    // Remove flower-1 -> bees targeting it re-target cleanly
    const remRes = engine.dispatch({ type: 'REMOVE_FLOWER', flowerId: 'flower-1' });
    assert.equal(remRes.ok, true);
    assert.ok(remRes.snapshot.bees.every((b) => b.targetFlowerId !== 'flower-1'));
  });

  it('spawns and claims Closure honey airdrop and handles dismiss/layout/settings/pause/reset', () => {
    // rng = 0.0 -> airdrop interval is 120s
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

    // Dismiss one starter bee -> 50% refund, cannot dismiss last remaining bee
    const dismiss1 = engine.dispatch({ type: 'DISMISS_BEE', beeId: 'bee-2' });
    assert.equal(dismiss1.ok, true);
    assert.equal(dismiss1.snapshot.bees.length, 1);
    assert.equal(engine.dispatch({ type: 'DISMISS_BEE', beeId: 'bee-1' }).ok, false);

    // Layout clamping, rename, settings, pause, reset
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

describe('9. Save/Load Round-Trip & Offline Progress', () => {
  it('round-trips JSON save cleanly without ID collisions and sanitizes corrupt slot duplicates', () => {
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

    // Recruiting after reload generates a unique ID (no collision!)
    const afterRecruit = engine2.dispatch({ type: 'RECRUIT_BEE', beeType: 'worker' });
    assert.equal(afterRecruit.ok, true);
    const ids = new Set(afterRecruit.snapshot.bees.map((b) => b.id));
    assert.equal(ids.size, afterRecruit.snapshot.bees.length);
  });

  it('applies offline progress with 60s threshold, 8h cap, 0.75x efficiency, and Ice Hive frost cap 70', () => {
    const save = makeSave({
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 25,
          patCooldownSec: 5,
        },
      ],
      flowers: [{ id: 'f-frost', type: 'frost', pos: { x: 0.5, y: 0.8 } }],
      bees: [makeBee('w1', 'worker', 0, { frost: 10, targetFlowerId: 'f-frost' })],
    });
    const engine = createGameEngine(save);

    // <= 60s returns null
    assert.equal(engine.applyOfflineProgress(60), null);
    assert.equal(engine.getSnapshot().offlineReport, null);

    const preSnap = engine.getSnapshot();
    const expectedRates = preSnap.rates;

    // 10 hours (36,000s) -> capped at 8 hours (28,800s) * 0.75
    const report = engine.applyOfflineProgress(36_000);
    assert.ok(report !== null);
    assert.equal(report.elapsedSec, 36_000);
    assert.equal(report.cappedSec, 28_800);
    approx(report.honeyGained, expectedRates.honeyPerSec * 28_800 * 0.75, 1e-2);
    approx(report.pollenGained, expectedRates.pollenPerSec * 28_800 * 0.75, 1e-2);
    approx(report.iceHoneyGained, expectedRates.iceHoneyPerSec * 28_800 * 0.75, 1e-2);

    // Ice hive bee frost is capped at 70 (chilled, NOT frozen!) & cooldowns cleared
    const postSnap = engine.getSnapshot();
    assert.equal(postSnap.bees[0].frost, 70);
    assert.equal(postSnap.hives[0].heatPulseCooldownSec, 0);
    assert.equal(postSnap.hives[0].patCooldownSec, 0);
    assert.ok(postSnap.offlineReport !== null);

    // DISMISS_OFFLINE_REPORT clears the report
    const dismiss = engine.dispatch({ type: 'DISMISS_OFFLINE_REPORT' });
    assert.equal(dismiss.ok, true);
    assert.equal(dismiss.snapshot.offlineReport, null);
  });

  it('unlocks all 15 tech nodes with exactly 24 points and applies hive_cap_6 & hive_cap_9 global bonuses', () => {
    const save = makeSave({
      currencies: { honey: 0, pollen: 0, iceHoney: 0, skillPoints: 24 },
      hives: [
        {
          id: 'hive-1',
          name: 'Ice',
          type: 'ice',
          pos: { x: 0.8, y: 0.8 },
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        },
      ],
      flowers: [{ id: 'f1', type: 'gold', pos: { x: 0.5, y: 0.8 } }],
      bees: [makeBee('w1', 'worker', 0, { targetFlowerId: 'f1' })],
    });
    const engine = createGameEngine(save);
    const baseRates = engine.getSnapshot().rates;

    const unlockOrder: TechNodeId[] = [
      'unlock_swift',
      'unlock_steadfast',
      'unlock_assist',
      'unlock_precision',
      'unlock_e1',
      'synergy_boost',
      'unlock_farsight_hive',
      'unlock_ice_hive',
      'unlock_e2',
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
    assert.equal(finalSnap.unlockedTech.length, 15);
    assert.equal(finalSnap.currencies.skillPoints, 0);
    // Global bonuses: honey * 1.10 * 1.15, pollen * 1.15, iceHoney * 1.15
    approx(finalSnap.rates.honeyPerSec / baseRates.honeyPerSec, 1.1 * 1.15, 1e-4);
    approx(finalSnap.rates.pollenPerSec / baseRates.pollenPerSec, 1.15, 1e-4);
    approx(finalSnap.rates.iceHoneyPerSec / baseRates.iceHoneyPerSec, 1.15, 1e-4);
  });

  it('sanitizes duplicate slots, invalid selectedHiveId, and stale flower targets on save load', () => {
    const corrupt = makeSave({
      selectedHiveId: 'nonexistent-hive',
      bees: [
        makeBee('b1', 'worker', 0, { targetFlowerId: 'missing-flower' }),
        makeBee('b2', 'worker', 0, { targetFlowerId: 'flower-1' }), // duplicate slot 0!
      ],
    });
    const engine = createGameEngine(corrupt);
    const snap = engine.getSnapshot();
    assert.equal(snap.selectedHiveId, 'hive-1');
    assert.equal(snap.bees[0].slotIndex, 0);
    assert.ok(snap.bees[0].targetFlowerId !== 'missing-flower');
    // Second bee on duplicate slot 0 safely moved to Reserve Bench
    assert.equal(snap.bees[1].hiveId, null);
    assert.equal(snap.bees[1].slotIndex, null);
  });
});

/**
 * 罗德岛蜂群协议 (Arknights Bee Pet) — Pure TypeScript Simulation Engine
 * Owned by `engine`. Zero Electron/DOM/window imports.
 */

import {
  HIVE_SLOTS,
  MAX_FLOWERS,
  MAX_HIVES,
  type ActionResult,
  type AirdropEntity,
  type BeeEntity,
  type BeeType,
  type DesktopSettings,
  type EliteTier,
  type FlowerEntity,
  type GameAction,
  type GameEvent,
  type GameSaveData,
  type GameSnapshot,
  type GameStats,
  type HiveEntity,
  type IGameEngine,
  type NormalizedPos,
  type OfflineReport,
  type PrtsLogEntry,
  type TechNodeId,
} from '../shared/types';
import {
  AIRDROP_LIFETIME_SEC,
  AIRDROP_MAX_INTERVAL_SEC,
  AIRDROP_MIN_INTERVAL_SEC,
  DEFAULT_FLOWER_POSITIONS,
  DEFAULT_HIVE_POSITIONS,
  FREEZE_THRESHOLD,
  GAME_CATALOG,
  HEAT_PULSE_COOLDOWN_SEC,
  HEAT_PULSE_FROST_REDUCTION,
  MANUAL_THAW_BASE,
  MANUAL_THAW_COATING,
  MANUAL_THAW_IMMUNITY_SEC,
  MAX_RECENT_LOGS,
  NON_ICE_THAW_PER_SEC,
  OFFLINE_EFFICIENCY,
  OFFLINE_FROST_CAP,
  OFFLINE_MAX_SEC,
  OFFLINE_MIN_SEC,
  OSMANTHUS_ASSIST_BLOOM_SEC,
  PAT_HIVE_COOLDOWN_SEC,
  PAT_HIVE_FROST_REDUCTION,
  SAVE_VERSION,
  TECH_NODE_MAP,
  THERMOSTAT_FREEZE_SEC,
  THERMOSTAT_RESET_FROST,
  WARMER_COST,
  WORKER_E2_HARVEST_INTERVAL,
  WORKER_E2_THAW_AMOUNT,
} from './catalog';
import {
  AIRDROP_CLAIM_LINE,
  AIRDROP_SPAWN_LINE,
  AMBIENT_CHATTER_LINES,
  BOOT_LOG_LINE,
  CHILLED_LINES,
  FIRST_SKILL_POINT_LINE,
  FROZEN_LINES,
  PET_LINES_BY_TYPE,
  SWIFT_TIER3_LINE,
  THAWED_SUCCESS_LINE,
  THERMOSTAT_THAW_LINE,
  WARMED_PARTIAL_LINE,
  WORKER_E2_THAW_LINE,
  getDefaultHiveName,
  getEvolveLine,
  getHiveBuiltLine,
  pickLine,
} from './copy';
import {
  canAfford,
  canUnlockTech,
  computeShopPricing,
  getBeeDismissRefund,
  getHiveCap,
  getMissingResourceError,
  spendCost,
} from './pricing';
import {
  computeTripYield,
  computeWorldStats,
  getFloralAbundanceBonus,
  isValidSlot,
  pickWeightedFlower,
} from './synergy';

export * from './catalog';
export * from './pricing';
export * from './synergy';

export interface EngineOptions {
  /** Custom deterministic RNG returning [0, 1). Defaults to Math.random. */
  rng?: () => number;
  /** Optional initial timestamp in ms. Defaults to Date.now(). */
  now?: number;
}

const MAX_SUBSTEP_SEC = 0.5;
const MIN_POS_X = 0.04;
const MAX_POS_X = 0.96;
const MIN_POS_Y = 0.06;
const MAX_POS_Y = 0.92;

const DEFAULT_SETTINGS: DesktopSettings = {
  alwaysOnTop: true,
  clickThroughLock: false,
  layoutLocked: false,
  petHidden: false,
  muted: false,
  showSpeechBubbles: true,
  showFrostAlerts: true,
  petScale: 1.0,
};

const DEFAULT_STATS: GameStats = {
  totalHoneyEarned: 30,
  totalPollenEarned: 0,
  totalIceHoneyEarned: 0,
  totalHarvests: 0,
  totalCrits: 0,
  totalPets: 0,
  totalThaws: 0,
  skillPointsBoughtHoney: 0,
  skillPointsBoughtIce: 0,
  playTimeSec: 0,
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function clampPos(pos: NormalizedPos): NormalizedPos {
  return {
    x: clamp(Number.isFinite(pos.x) ? pos.x : 0.5, MIN_POS_X, MAX_POS_X),
    y: clamp(Number.isFinite(pos.y) ? pos.y : 0.5, MIN_POS_Y, MAX_POS_Y),
  };
}

function safeNonNegative(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;
}

export function createDefaultSave(now = Date.now()): GameSaveData {
  return {
    version: SAVE_VERSION,
    savedAt: now,
    currencies: { honey: 30, pollen: 0, iceHoney: 0, skillPoints: 0 },
    hives: [
      {
        id: 'hive-1',
        name: '罗德岛 01 号蜂箱',
        type: 'standard',
        pos: { ...DEFAULT_HIVE_POSITIONS[0] },
        hasWarmer: false,
        warmerOn: false,
        heatPulseCooldownSec: 0,
        patCooldownSec: 0,
      },
    ],
    bees: [
      {
        id: 'bee-1',
        type: 'worker',
        elite: 0,
        hiveId: 'hive-1',
        slotIndex: 0,
        frost: 0,
        warmImmunitySec: 0,
        frozenDurationSec: 0,
        tripProgress: 0.1,
        targetFlowerId: 'flower-1',
        harvestCount: 0,
        petCount: 0,
      },
      {
        id: 'bee-2',
        type: 'worker',
        elite: 0,
        hiveId: 'hive-1',
        slotIndex: 1,
        frost: 0,
        warmImmunitySec: 0,
        frozenDurationSec: 0,
        tripProgress: 0.55,
        targetFlowerId: 'flower-2',
        harvestCount: 0,
        petCount: 0,
      },
    ],
    flowers: [
      { id: 'flower-1', type: 'gold', pos: { ...DEFAULT_FLOWER_POSITIONS[0] } },
      { id: 'flower-2', type: 'sun', pos: { ...DEFAULT_FLOWER_POSITIONS[1] } },
    ],
    unlockedTech: [],
    settings: { ...DEFAULT_SETTINGS },
    stats: { ...DEFAULT_STATS },
    selectedHiveId: 'hive-1',
  };
}

function extractMaxIdNumber(ids: string[]): number {
  let max = 0;
  for (const id of ids) {
    const match = /-(\d+)$/.exec(id);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max;
}

function pickNonOverlappingPos(
  candidates: NormalizedPos[],
  existing: NormalizedPos[],
): NormalizedPos {
  for (const cand of candidates) {
    const tooClose = existing.some(
      (p) => Math.hypot(p.x - cand.x, p.y - cand.y) < 0.045,
    );
    if (!tooClose) return clampPos(cand);
  }
  const idx = existing.length;
  return clampPos({
    x: 0.14 + ((idx * 0.11) % 0.74),
    y: 0.25 + ((Math.floor(idx / 7) * 0.14) % 0.55),
  });
}

export class GameEngine implements IGameEngine {
  private state: GameSaveData;
  private rng: () => number;
  private paused = false;
  private airdrop: AirdropEntity | null = null;
  private offlineReport: OfflineReport | null = null;
  private recentLogs: PrtsLogEntry[] = [];
  private hiveBloomTimers = new Map<string, number>();
  private nextIdSeq = 1;
  private nextLogSeq = 1;
  private nextAirdropSec: number;
  private nextChatterSec: number;
  private lastNow: number;

  constructor(saved?: GameSaveData, options?: EngineOptions) {
    this.rng = options?.rng ?? Math.random;
    this.lastNow = options?.now ?? Date.now();
    this.state = saved ? this.normalizeSave(saved) : createDefaultSave(this.lastNow);
    this.nextIdSeq =
      extractMaxIdNumber([
        ...this.state.hives.map((h) => h.id),
        ...this.state.bees.map((b) => b.id),
        ...this.state.flowers.map((f) => f.id),
      ]) + 1;
    this.nextAirdropSec = this.rollAirdropInterval();
    this.nextChatterSec = 45 + this.rng() * 30;
    this.pushLog('info', BOOT_LOG_LINE, this.lastNow);
  }

  private normalizeSave(raw: GameSaveData): GameSaveData {
    const cloned = structuredClone(raw);
    const defaults = createDefaultSave(this.lastNow);

    const hives: HiveEntity[] =
      Array.isArray(cloned.hives) && cloned.hives.length > 0
        ? cloned.hives.slice(0, MAX_HIVES).map((h, i) => ({
            id: typeof h.id === 'string' && h.id ? h.id : `hive-${i + 1}`,
            name:
              typeof h.name === 'string' && h.name.trim()
                ? h.name.trim()
                : getDefaultHiveName(h.type in GAME_CATALOG.hives ? h.type : 'standard', i + 1),
            type: h.type in GAME_CATALOG.hives ? h.type : 'standard',
            pos: clampPos(h.pos ?? DEFAULT_HIVE_POSITIONS[i % DEFAULT_HIVE_POSITIONS.length]),
            hasWarmer: Boolean(h.hasWarmer),
            warmerOn: Boolean(h.hasWarmer && h.warmerOn),
            heatPulseCooldownSec: safeNonNegative(h.heatPulseCooldownSec),
            patCooldownSec: safeNonNegative(h.patCooldownSec),
          }))
        : defaults.hives;

    const hiveIds = new Set(hives.map((h) => h.id));

    const flowers: FlowerEntity[] = Array.isArray(cloned.flowers)
      ? cloned.flowers.slice(0, MAX_FLOWERS).map((f, i) => ({
          id: typeof f.id === 'string' && f.id ? f.id : `flower-${i + 1}`,
          type: f.type in GAME_CATALOG.flowers ? f.type : 'gold',
          pos: clampPos(f.pos ?? DEFAULT_FLOWER_POSITIONS[i % DEFAULT_FLOWER_POSITIONS.length]),
        }))
      : defaults.flowers;
    const flowerIds = new Set(flowers.map((f) => f.id));

    const occupiedSlots = new Set<string>();
    const rawBees = Array.isArray(cloned.bees) ? cloned.bees : defaults.bees;
    const bees: BeeEntity[] = rawBees.map((b, i) => {
      let hiveId = typeof b.hiveId === 'string' && hiveIds.has(b.hiveId) ? b.hiveId : null;
      let slotIndex =
        hiveId !== null && typeof b.slotIndex === 'number' && isValidSlot(b.slotIndex)
          ? b.slotIndex
          : null;
      if (hiveId !== null && slotIndex !== null) {
        const key = `${hiveId}:${slotIndex}`;
        if (occupiedSlots.has(key)) {
          hiveId = null;
          slotIndex = null;
        } else {
          occupiedSlots.add(key);
        }
      } else {
        hiveId = null;
        slotIndex = null;
      }

      const elite: EliteTier = b.elite === 2 ? 2 : b.elite === 1 ? 1 : 0;
      const bee: BeeEntity = {
        id: typeof b.id === 'string' && b.id ? b.id : `bee-${i + 1}`,
        type: b.type in GAME_CATALOG.bees ? b.type : 'worker',
        elite,
        hiveId,
        slotIndex,
        frost: clamp(safeNonNegative(b.frost), 0, FREEZE_THRESHOLD),
        warmImmunitySec: safeNonNegative(b.warmImmunitySec),
        frozenDurationSec: safeNonNegative(b.frozenDurationSec),
        tripProgress: clamp(safeNonNegative(b.tripProgress), 0, 0.9999),
        targetFlowerId:
          typeof b.targetFlowerId === 'string' && flowerIds.has(b.targetFlowerId)
            ? b.targetFlowerId
            : null,
        harvestCount: Math.floor(safeNonNegative(b.harvestCount)),
        petCount: Math.floor(safeNonNegative(b.petCount)),
      };

      if (bee.hiveId !== null && bee.targetFlowerId === null && flowers.length > 0) {
        const hive = hives.find((h) => h.id === bee.hiveId)!;
        bee.targetFlowerId = pickWeightedFlower(bee, hive, flowers, this.rng)?.id ?? null;
      }
      return bee;
    });

    const unlockedTech: TechNodeId[] = Array.isArray(cloned.unlockedTech)
      ? Array.from(
          new Set(cloned.unlockedTech.filter((id): id is TechNodeId => id in TECH_NODE_MAP)),
        )
      : [];

    const mergedSettings: DesktopSettings = {
      ...DEFAULT_SETTINGS,
      ...(cloned.settings ?? {}),
      petScale: clamp(
        typeof cloned.settings?.petScale === 'number' && Number.isFinite(cloned.settings.petScale)
          ? cloned.settings.petScale
          : DEFAULT_SETTINGS.petScale,
        0.5,
        2.0,
      ),
    };

    const mergedStats: GameStats = {
      ...DEFAULT_STATS,
      ...(cloned.stats ?? {}),
    };

    const selectedHiveId =
      typeof cloned.selectedHiveId === 'string' && hiveIds.has(cloned.selectedHiveId)
        ? cloned.selectedHiveId
        : hives[0]?.id ?? null;

    return {
      version: SAVE_VERSION,
      savedAt: typeof cloned.savedAt === 'number' ? cloned.savedAt : this.lastNow,
      currencies: {
        honey: safeNonNegative(cloned.currencies?.honey),
        pollen: safeNonNegative(cloned.currencies?.pollen),
        iceHoney: safeNonNegative(cloned.currencies?.iceHoney),
        skillPoints: Math.floor(safeNonNegative(cloned.currencies?.skillPoints)),
      },
      hives,
      bees,
      flowers,
      unlockedTech,
      settings: mergedSettings,
      stats: mergedStats,
      selectedHiveId,
    };
  }

  private rollAirdropInterval(): number {
    return (
      AIRDROP_MIN_INTERVAL_SEC +
      this.rng() * (AIRDROP_MAX_INTERVAL_SEC - AIRDROP_MIN_INTERVAL_SEC)
    );
  }

  private nextId(prefix: string): string {
    const id = `${prefix}-${this.nextIdSeq}`;
    this.nextIdSeq += 1;
    return id;
  }

  private pushLog(
    severity: PrtsLogEntry['severity'],
    text: string,
    timestamp = this.lastNow,
  ): void {
    this.recentLogs.push({
      id: `log-${this.nextLogSeq++}`,
      timestamp,
      severity,
      text,
    });
    if (this.recentLogs.length > MAX_RECENT_LOGS) {
      this.recentLogs.splice(0, this.recentLogs.length - MAX_RECENT_LOGS);
    }
  }

  private getUnlockedTechSet(): Set<TechNodeId> {
    return new Set(this.state.unlockedTech);
  }

  private findFirstEmptySlot(hiveId: string): number | null {
    const used = new Set<number>();
    for (const bee of this.state.bees) {
      if (bee.hiveId === hiveId && bee.slotIndex !== null) {
        used.add(bee.slotIndex);
      }
    }
    for (let slot = 0; slot < HIVE_SLOTS; slot++) {
      if (!used.has(slot)) return slot;
    }
    return null;
  }

  private findBeeAtSlot(hiveId: string, slotIndex: number): BeeEntity | undefined {
    return this.state.bees.find((b) => b.hiveId === hiveId && b.slotIndex === slotIndex);
  }

  private countSwiftInHive(hiveId: string): number {
    let count = 0;
    for (const b of this.state.bees) {
      if (b.hiveId === hiveId && b.type === 'swift') count += 1;
    }
    return count;
  }

  getSnapshot(): GameSnapshot {
    const unlockedTechSet = this.getUnlockedTechSet();
    const world = computeWorldStats(
      this.state.hives,
      this.state.bees,
      this.state.flowers,
      unlockedTechSet,
      this.hiveBloomTimers,
    );
    const pricing = computeShopPricing(
      this.state.bees,
      this.state.hives.length,
      this.state.stats.skillPointsBoughtHoney,
      this.state.stats.skillPointsBoughtIce,
      unlockedTechSet,
    );

    return {
      version: this.state.version,
      now: Date.now(),
      paused: this.paused,
      currencies: { ...this.state.currencies },
      hiveCap: getHiveCap(unlockedTechSet),
      maxHives: MAX_HIVES,
      maxFlowers: MAX_FLOWERS,
      floralAbundanceBonus: getFloralAbundanceBonus(this.state.flowers.length),
      hives: this.state.hives.map((h) => ({ ...h, pos: { ...h.pos } })),
      bees: this.state.bees.map((b) => ({ ...b })),
      flowers: this.state.flowers.map((f) => ({ ...f, pos: { ...f.pos } })),
      airdrop: this.airdrop
        ? { ...this.airdrop, pos: { ...this.airdrop.pos } }
        : null,
      unlockedTech: [...this.state.unlockedTech],
      selectedHiveId: this.state.selectedHiveId,
      settings: { ...this.state.settings },
      stats: { ...this.state.stats },
      rates: { ...world.rates },
      computedHives: world.computedHives,
      computedBees: world.computedBees,
      pricing,
      catalog: GAME_CATALOG,
      recentLogs: this.recentLogs.map((l) => ({ ...l })),
      offlineReport: this.offlineReport ? { ...this.offlineReport } : null,
    };
  }

  exportSave(): GameSaveData {
    return {
      ...structuredClone(this.state),
      savedAt: Date.now(),
    };
  }

  tick(dtSec: number, now = Date.now()): GameEvent[] {
    this.lastNow = now;
    if (this.paused || !Number.isFinite(dtSec) || dtSec <= 0) return [];

    const events: GameEvent[] = [];
    let remaining = dtSec;

    while (remaining > 1e-9) {
      const step = Math.min(MAX_SUBSTEP_SEC, remaining);
      remaining -= step;
      this.stepSimulation(step, now, events);
    }

    return events;
  }

  private stepSimulation(dtSec: number, now: number, events: GameEvent[]): void {
    this.state.stats.playTimeSec += dtSec;

    // Cooldowns & temporary hive blooms
    for (const hive of this.state.hives) {
      if (hive.heatPulseCooldownSec > 0) {
        hive.heatPulseCooldownSec = Math.max(0, hive.heatPulseCooldownSec - dtSec);
      }
      if (hive.patCooldownSec > 0) {
        hive.patCooldownSec = Math.max(0, hive.patCooldownSec - dtSec);
      }
    }
    for (const [hiveId, timer] of this.hiveBloomTimers.entries()) {
      const next = timer - dtSec;
      if (next <= 0) this.hiveBloomTimers.delete(hiveId);
      else this.hiveBloomTimers.set(hiveId, next);
    }

    const unlockedTechSet = this.getUnlockedTechSet();
    const world = computeWorldStats(
      this.state.hives,
      this.state.bees,
      this.state.flowers,
      unlockedTechSet,
      this.hiveBloomTimers,
    );

    const hiveById = new Map<string, HiveEntity>();
    for (const h of this.state.hives) hiveById.set(h.id, h);

    const flowerById = new Map<string, FlowerEntity>();
    for (const f of this.state.flowers) flowerById.set(f.id, f);

    const hasThermostat = unlockedTechSet.has('kjerag_thermostat');
    let loggedChillThisStep = false;
    let loggedFreezeThisStep = false;

    for (const bee of this.state.bees) {
      const beeStats = world.computedBees[bee.id];
      const hive = bee.hiveId ? hiveById.get(bee.hiveId) ?? null : null;

      // 1. Frost physics & immunity decay
      const prevFrost = bee.frost;
      const netFrost = beeStats ? beeStats.netFrostPerSec : 0;

      if (bee.warmImmunitySec > 0) {
        bee.warmImmunitySec = Math.max(0, bee.warmImmunitySec - dtSec);
      }

      if (netFrost !== 0) {
        bee.frost = clamp(bee.frost + netFrost * dtSec, 0, FREEZE_THRESHOLD);
      }

      if (hive && hive.type === 'ice') {
        if (prevFrost < 50 && bee.frost >= 50 && bee.frost < FREEZE_THRESHOLD) {
          const line = pickLine(CHILLED_LINES, this.rng);
          events.push({ type: 'BEE_CHILLED', beeId: bee.id, hiveId: hive.id, line });
          if (this.state.settings.showFrostAlerts && !loggedChillThisStep) {
            this.pushLog('warn', line, now);
            loggedChillThisStep = true;
          }
        } else if (prevFrost < FREEZE_THRESHOLD && bee.frost >= FREEZE_THRESHOLD) {
          bee.frost = FREEZE_THRESHOLD;
          bee.frozenDurationSec = 0;
          const line = pickLine(FROZEN_LINES, this.rng);
          events.push({ type: 'BEE_FROZEN', beeId: bee.id, hiveId: hive.id, line });
          if (this.state.settings.showFrostAlerts && !loggedFreezeThisStep) {
            this.pushLog('alert', line, now);
            loggedFreezeThisStep = true;
          }
        }

        if (bee.frost >= FREEZE_THRESHOLD) {
          bee.frozenDurationSec += dtSec;
          if (hasThermostat && bee.frozenDurationSec >= THERMOSTAT_FREEZE_SEC) {
            const delta = THERMOSTAT_RESET_FROST - bee.frost;
            bee.frost = THERMOSTAT_RESET_FROST;
            bee.frozenDurationSec = 0;
            this.state.stats.totalThaws += 1;
            events.push({
              type: 'BEE_WARMED',
              beeId: bee.id,
              frostDelta: delta,
              thawed: true,
              line: THERMOSTAT_THAW_LINE,
            });
            this.pushLog('info', THERMOSTAT_THAW_LINE, now);
          }
        } else {
          bee.frozenDurationSec = 0;
        }
      } else {
        bee.frozenDurationSec = 0;
      }

      // 2. Harvest flight progression
      if (!hive || !beeStats) continue;
      if (bee.frost >= FREEZE_THRESHOLD) continue;
      if (!Number.isFinite(beeStats.effectiveCycleSec) || beeStats.effectiveCycleSec <= 0) {
        continue;
      }

      if (
        (bee.targetFlowerId === null || !flowerById.has(bee.targetFlowerId)) &&
        this.state.flowers.length > 0
      ) {
        const picked = pickWeightedFlower(bee, hive, this.state.flowers, this.rng);
        bee.targetFlowerId = picked ? picked.id : null;
      }

      bee.tripProgress += dtSec / beeStats.effectiveCycleSec;

      const hiveStats = world.computedHives[hive.id];
      const hiveBeeCount = hiveStats ? hiveStats.beeCount : 1;

      while (bee.tripProgress >= 1) {
        bee.tripProgress -= 1;

        const targetFlower = bee.targetFlowerId ? flowerById.get(bee.targetFlowerId) ?? null : null;
        const hiveBloomActive = (this.hiveBloomTimers.get(hive.id) ?? 0) > 0;

        const result = computeTripYield({
          bee,
          hive,
          hiveBeeCount,
          beeStats,
          flower: targetFlower,
          flowerCount: this.state.flowers.length,
          unlockedTech: unlockedTechSet,
          hiveBloomActive,
          mode: { kind: 'roll', rng: this.rng },
        });

        this.state.currencies.honey += result.honey;
        this.state.currencies.pollen += result.pollen;
        this.state.currencies.iceHoney += result.iceHoney;

        this.state.stats.totalHoneyEarned += result.honey;
        this.state.stats.totalPollenEarned += result.pollen;
        this.state.stats.totalIceHoneyEarned += result.iceHoney;
        this.state.stats.totalHarvests += 1;
        if (result.isCrit) {
          this.state.stats.totalCrits += 1;
        }
        bee.harvestCount += 1;

        events.push({
          type: 'HARVEST',
          beeId: bee.id,
          hiveId: hive.id,
          flowerId: targetFlower ? targetFlower.id : null,
          honey: result.honey,
          pollen: result.pollen,
          iceHoney: result.iceHoney,
          isCrit: result.isCrit,
        });

        // Assist bee + Osmanthus flower: triggers whole-hive +10% fragrant harvest bloom!
        if (bee.type === 'assist' && targetFlower?.type === 'osmanthus') {
          this.hiveBloomTimers.set(hive.id, OSMANTHUS_ASSIST_BLOOM_SEC);
        }

        // Worker E2 perk: every 5 completed harvests dispels -15 frost from 1 random cold hive-mate
        if (
          bee.type === 'worker' &&
          bee.elite >= 2 &&
          bee.harvestCount % WORKER_E2_HARVEST_INTERVAL === 0
        ) {
          const coldMates = this.state.bees.filter(
            (other) => other.hiveId === hive.id && other.frost > 0,
          );
          if (coldMates.length > 0) {
            const idx = Math.min(coldMates.length - 1, Math.floor(this.rng() * coldMates.length));
            const target = coldMates[idx];
            const prevTargetFrost = target.frost;
            const wasFrozen = prevTargetFrost >= FREEZE_THRESHOLD;
            target.frost = Math.max(0, target.frost - WORKER_E2_THAW_AMOUNT);
            const thawed = (wasFrozen && target.frost < FREEZE_THRESHOLD) || target.frost === 0;
            if (wasFrozen && target.frost < FREEZE_THRESHOLD) {
              target.frozenDurationSec = 0;
              this.state.stats.totalThaws += 1;
            }
            events.push({
              type: 'BEE_WARMED',
              beeId: target.id,
              frostDelta: target.frost - prevTargetFrost,
              thawed,
              line: WORKER_E2_THAW_LINE,
            });
          }
        }

        // Select next target flower for next trip
        if (this.state.flowers.length > 0) {
          const nextFlower = pickWeightedFlower(bee, hive, this.state.flowers, this.rng);
          bee.targetFlowerId = nextFlower ? nextFlower.id : null;
        } else {
          bee.targetFlowerId = null;
        }
      }
    }

    // 3. Closure's Honey Airdrop lifecycle
    if (this.airdrop) {
      this.airdrop.remainingSec -= dtSec;
      if (this.airdrop.remainingSec <= 0) {
        this.airdrop = null;
        this.nextAirdropSec = this.rollAirdropInterval();
      }
    } else {
      this.nextAirdropSec -= dtSec;
      if (this.nextAirdropSec <= 0) {
        const rewardHoney = Math.max(30, Math.round(world.rates.honeyPerSec * 30));
        const rewardPollen = Math.max(8, Math.round(world.rates.pollenPerSec * 20));
        this.airdrop = {
          id: this.nextId('airdrop'),
          pos: {
            x: 0.16 + this.rng() * 0.68,
            y: 0.14 + this.rng() * 0.34,
          },
          remainingSec: AIRDROP_LIFETIME_SEC,
          rewardHoney,
          rewardPollen,
        };
        events.push({
          type: 'AIRDROP_SPAWNED',
          airdrop: { ...this.airdrop, pos: { ...this.airdrop.pos } },
        });
        this.pushLog('info', AIRDROP_SPAWN_LINE, now);
      }
    }

    // 4. Ambient PRTS chatter bubbles
    this.nextChatterSec -= dtSec;
    if (this.nextChatterSec <= 0) {
      this.nextChatterSec = 50 + this.rng() * 30;
      if (this.state.settings.showSpeechBubbles) {
        const deployed = this.state.bees.filter((b) => b.hiveId !== null && b.frost < 50);
        const speaker =
          deployed.length > 0
            ? deployed[Math.min(deployed.length - 1, Math.floor(this.rng() * deployed.length))]
            : undefined;
        const line = pickLine(AMBIENT_CHATTER_LINES, this.rng);
        events.push({
          type: 'PRTS_MESSAGE',
          severity: 'info',
          text: line,
          beeId: speaker?.id,
        });
      }
    }
  }

  private performWarmBee(bee: BeeEntity, now: number, events: GameEvent[]): ActionResult {
    if (bee.frost <= 0) {
      return {
        ok: false,
        error: '该蜜蜂体温正常，无需解冻',
        snapshot: this.getSnapshot(),
        events,
      };
    }

    const hasCoating = this.getUnlockedTechSet().has('frost_coating');
    const reduction = hasCoating ? MANUAL_THAW_COATING : MANUAL_THAW_BASE;
    const prevFrost = bee.frost;
    const wasFrozen = prevFrost >= FREEZE_THRESHOLD;
    bee.frost = Math.max(0, bee.frost - reduction);
    const frostDelta = bee.frost - prevFrost;
    bee.warmImmunitySec = Math.max(bee.warmImmunitySec, MANUAL_THAW_IMMUNITY_SEC);

    const unfroze = wasFrozen && bee.frost < FREEZE_THRESHOLD;
    const thawed = unfroze || bee.frost === 0;
    if (unfroze) {
      bee.frozenDurationSec = 0;
    }
    if (thawed) {
      this.state.stats.totalThaws += 1;
    }

    const line = thawed ? THAWED_SUCCESS_LINE : WARMED_PARTIAL_LINE;
    events.push({
      type: 'BEE_WARMED',
      beeId: bee.id,
      frostDelta,
      thawed,
      line,
    });
    if (unfroze) {
      this.pushLog('info', line, now);
    }

    return { ok: true, snapshot: this.getSnapshot(), events };
  }

  private performPetBee(bee: BeeEntity, events: GameEvent[]): ActionResult {
    const unlockedTechSet = this.getUnlockedTechSet();
    const world = computeWorldStats(
      this.state.hives,
      this.state.bees,
      this.state.flowers,
      unlockedTechSet,
      this.hiveBloomTimers,
    );
    const hiveRate =
      bee.hiveId && world.computedHives[bee.hiveId]
        ? world.computedHives[bee.hiveId].estHoneyPerSec
        : world.rates.honeyPerSec;
    const honeyBonus = Math.max(3, Math.round(hiveRate * 1.5));

    this.state.currencies.honey += honeyBonus;
    this.state.stats.totalHoneyEarned += honeyBonus;
    bee.petCount += 1;
    this.state.stats.totalPets += 1;

    let line = pickLine(PET_LINES_BY_TYPE[bee.type], this.rng);
    if (
      bee.type === 'swift' &&
      bee.hiveId &&
      world.computedHives[bee.hiveId]?.swiftTier3Active
    ) {
      line = SWIFT_TIER3_LINE;
    }

    events.push({
      type: 'BEE_PETTED',
      beeId: bee.id,
      honeyBonus,
      line,
    });

    return { ok: true, snapshot: this.getSnapshot(), events };
  }

  private maybeAnnounceSwiftTier3(
    hiveId: string,
    wasActive: boolean,
    now: number,
    events: GameEvent[],
  ): void {
    const isNowActive = this.countSwiftInHive(hiveId) >= 3;
    if (!wasActive && isNowActive) {
      this.pushLog('celebrate', SWIFT_TIER3_LINE, now);
      events.push({
        type: 'PRTS_MESSAGE',
        severity: 'celebrate',
        text: SWIFT_TIER3_LINE,
      });
    }
  }

  dispatch(action: GameAction, now = Date.now()): ActionResult {
    this.lastNow = now;
    const events: GameEvent[] = [];
    const fail = (error: string): ActionResult => ({
      ok: false,
      error,
      snapshot: this.getSnapshot(),
      events,
    });

    const unlockedTechSet = this.getUnlockedTechSet();
    const pricing = computeShopPricing(
      this.state.bees,
      this.state.hives.length,
      this.state.stats.skillPointsBoughtHoney,
      this.state.stats.skillPointsBoughtIce,
      unlockedTechSet,
    );

    switch (action.type) {
      case 'BUY_SKILL_POINT': {
        if (action.currency === 'honey') {
          const cost = { honey: pricing.skillPointHoneyCost };
          if (!canAfford(this.state.currencies, cost)) {
            return fail(getMissingResourceError(this.state.currencies, cost));
          }
          const isFirst =
            this.state.stats.skillPointsBoughtHoney + this.state.stats.skillPointsBoughtIce === 0;
          spendCost(this.state.currencies, cost);
          this.state.currencies.skillPoints += 1;
          this.state.stats.skillPointsBoughtHoney += 1;
          if (isFirst) {
            this.pushLog('celebrate', FIRST_SKILL_POINT_LINE, now);
            events.push({
              type: 'PRTS_MESSAGE',
              severity: 'celebrate',
              text: FIRST_SKILL_POINT_LINE,
            });
          }
        } else if (action.currency === 'iceHoney') {
          if (!pricing.skillPointIceUnlocked) {
            return fail('需先在协议研发解锁「谢拉格冰蜂巢蓝图」');
          }
          const cost = { iceHoney: pricing.skillPointIceCost };
          if (!canAfford(this.state.currencies, cost)) {
            return fail(getMissingResourceError(this.state.currencies, cost));
          }
          spendCost(this.state.currencies, cost);
          this.state.currencies.skillPoints += 1;
          this.state.stats.skillPointsBoughtIce += 1;
          const line = '冰蜂蜜特供交易完成！研发点数 +1！';
          this.pushLog('celebrate', line, now);
          events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line });
        } else {
          return fail('无效的购买货币类型');
        }
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'RECRUIT_BEE': {
        const entry = GAME_CATALOG.bees[action.beeType];
        if (!entry) return fail('未知蜜蜂职业');
        if (entry.unlockTech && !unlockedTechSet.has(entry.unlockTech)) {
          const techName = TECH_NODE_MAP[entry.unlockTech]?.name ?? entry.unlockTech;
          return fail(`需先在协议研发解锁「${techName}」`);
        }
        const cost = { honey: pricing.beeCosts[action.beeType] };
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }

        // Resolve placement: explicit targetHiveId -> selectedHiveId -> bench
        let assignedHiveId: string | null = null;
        let assignedSlot: number | null = null;

        const preferredHiveId = action.targetHiveId ?? this.state.selectedHiveId;
        if (preferredHiveId && this.state.hives.some((h) => h.id === preferredHiveId)) {
          if (
            action.targetSlot !== undefined &&
            isValidSlot(action.targetSlot) &&
            !this.findBeeAtSlot(preferredHiveId, action.targetSlot)
          ) {
            assignedHiveId = preferredHiveId;
            assignedSlot = action.targetSlot;
          } else {
            const emptySlot = this.findFirstEmptySlot(preferredHiveId);
            if (emptySlot !== null) {
              assignedHiveId = preferredHiveId;
              assignedSlot = emptySlot;
            }
          }
        }

        const wasSwiftTier3 =
          assignedHiveId !== null ? this.countSwiftInHive(assignedHiveId) >= 3 : false;

        spendCost(this.state.currencies, cost);

        const newBee: BeeEntity = {
          id: this.nextId('bee'),
          type: action.beeType,
          elite: 0,
          hiveId: assignedHiveId,
          slotIndex: assignedSlot,
          frost: 0,
          warmImmunitySec: 0,
          frozenDurationSec: 0,
          tripProgress: assignedHiveId !== null ? this.rng() * 0.15 : 0,
          targetFlowerId: null,
          harvestCount: 0,
          petCount: 0,
        };

        if (assignedHiveId !== null && this.state.flowers.length > 0) {
          const hive = this.state.hives.find((h) => h.id === assignedHiveId)!;
          newBee.targetFlowerId =
            pickWeightedFlower(newBee, hive, this.state.flowers, this.rng)?.id ?? null;
        }

        this.state.bees.push(newBee);

        const msg =
          assignedHiveId !== null
            ? `已招募「${entry.name}」并部署至蜂箱格位 #${assignedSlot! + 1}！`
            : `已招募「${entry.name}」，当前蜂箱已满，已转入待命蜂仓。`;
        this.pushLog('info', msg, now);

        if (assignedHiveId !== null && action.beeType === 'swift') {
          this.maybeAnnounceSwiftTier3(assignedHiveId, wasSwiftTier3, now, events);
        }

        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'DISMISS_BEE': {
        const idx = this.state.bees.findIndex((b) => b.id === action.beeId);
        if (idx === -1) return fail('未找到指定蜜蜂干员');
        if (this.state.bees.length <= 1) {
          return fail('至少需要保留 1 只蜜蜂干员维持蜂群运转');
        }
        const bee = this.state.bees[idx];
        const countOfType = this.state.bees.filter((b) => b.type === bee.type).length;
        const refund = getBeeDismissRefund(bee.type, countOfType);
        this.state.bees.splice(idx, 1);
        this.state.currencies.honey += refund;
        this.pushLog(
          'info',
          `「${GAME_CATALOG.bees[bee.type].name}」已退役遣返，返还 ${refund} 蜂蜜。`,
          now,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'BUILD_HIVE': {
        const hiveCap = getHiveCap(unlockedTechSet);
        if (this.state.hives.length >= hiveCap || this.state.hives.length >= MAX_HIVES) {
          return fail(
            this.state.hives.length >= MAX_HIVES
              ? '已达 9 座蜂箱满编上限'
              : `已达当前蜂箱上限（${hiveCap} 座），请先在协议研发扩充编制`,
          );
        }
        const entry = GAME_CATALOG.hives[action.hiveType];
        if (!entry) return fail('未知蜂箱类型');
        if (entry.unlockTech && !unlockedTechSet.has(entry.unlockTech)) {
          const techName = TECH_NODE_MAP[entry.unlockTech]?.name ?? entry.unlockTech;
          return fail(`需先在协议研发解锁「${techName}」`);
        }
        const cost = pricing.hiveCosts[action.hiveType];
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }

        spendCost(this.state.currencies, cost);
        const newIndex = this.state.hives.length + 1;
        const pos = action.pos
          ? clampPos(action.pos)
          : pickNonOverlappingPos(
              DEFAULT_HIVE_POSITIONS,
              this.state.hives.map((h) => h.pos),
            );
        const newHive: HiveEntity = {
          id: this.nextId('hive'),
          name: getDefaultHiveName(action.hiveType, newIndex),
          type: action.hiveType,
          pos,
          hasWarmer: false,
          warmerOn: false,
          heatPulseCooldownSec: 0,
          patCooldownSec: 0,
        };
        this.state.hives.push(newHive);
        this.state.selectedHiveId = newHive.id;

        const line = getHiveBuiltLine(action.hiveType, this.state.hives.length);
        this.pushLog('celebrate', line, now);
        events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line });
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'CONVERT_HIVE': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        if (hive.type === action.targetType) return fail('该蜂箱已是目标类型');
        const entry = GAME_CATALOG.hives[action.targetType];
        if (!entry) return fail('未知目标蜂箱类型');
        if (entry.unlockTech && !unlockedTechSet.has(entry.unlockTech)) {
          const techName = TECH_NODE_MAP[entry.unlockTech]?.name ?? entry.unlockTech;
          return fail(`需先在协议研发解锁「${techName}」`);
        }
        const cost = pricing.convertHiveCosts[action.targetType];
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }

        spendCost(this.state.currencies, cost);
        hive.type = action.targetType;
        if (action.targetType !== 'ice') {
          hive.warmerOn = false;
        } else if (hive.hasWarmer) {
          hive.warmerOn = true;
        }

        const line =
          action.targetType === 'ice'
            ? `「${hive.name}」已改建为谢拉格冰蜂巢！提醒合霜博士：谨防蜜蜂全冻死了！`
            : `「${hive.name}」已成功改建为「${entry.name}」，箱内蜜蜂编队已全部保留！`;
        this.pushLog('celebrate', line, now);
        events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line });
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'BUY_WARMER': {
        if (!unlockedTechSet.has('unlock_warmer')) {
          return fail('需先在协议研发解锁「源石暖炉工艺」');
        }
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        if (hive.type !== 'ice') return fail('仅谢拉格冰蜂巢可加装源石暖炉');
        if (hive.hasWarmer) return fail('该冰蜂巢已安装源石暖炉');
        if (!canAfford(this.state.currencies, WARMER_COST)) {
          return fail(getMissingResourceError(this.state.currencies, WARMER_COST));
        }

        spendCost(this.state.currencies, WARMER_COST);
        hive.hasWarmer = true;
        hive.warmerOn = true;
        const line = `「${hive.name}」已加装源石暖炉并启动！寒速 -65%，热能脉冲就绪！`;
        this.pushLog('celebrate', line, now);
        events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line });
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'PLANT_FLOWER': {
        if (this.state.flowers.length >= MAX_FLOWERS) {
          return fail(`桌面花卉已达上限（${MAX_FLOWERS} 株），可先移除旧花再换种`);
        }
        const entry = GAME_CATALOG.flowers[action.flowerType];
        if (!entry) return fail('未知花卉种类');
        if (!canAfford(this.state.currencies, entry.cost)) {
          return fail(getMissingResourceError(this.state.currencies, entry.cost));
        }

        spendCost(this.state.currencies, entry.cost);
        const pos = action.pos
          ? clampPos(action.pos)
          : pickNonOverlappingPos(
              DEFAULT_FLOWER_POSITIONS,
              this.state.flowers.map((f) => f.pos),
            );
        const newFlower: FlowerEntity = {
          id: this.nextId('flower'),
          type: action.flowerType,
          pos,
        };
        this.state.flowers.push(newFlower);

        // Assign flower to any deployed bee currently without a target
        for (const bee of this.state.bees) {
          if (bee.hiveId !== null && bee.targetFlowerId === null) {
            bee.targetFlowerId = newFlower.id;
          }
        }

        this.pushLog(
          'info',
          `已在桌面种下「${entry.name}」（当前 ${this.state.flowers.length}/${MAX_FLOWERS} 株）。`,
          now,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'REMOVE_FLOWER': {
        const idx = this.state.flowers.findIndex((f) => f.id === action.flowerId);
        if (idx === -1) return fail('未找到指定花卉');
        if (this.state.flowers.length <= 1) {
          return fail('至少需保留 1 株生态花卉供蜜蜂采蜜');
        }
        const [removed] = this.state.flowers.splice(idx, 1);
        for (const bee of this.state.bees) {
          if (bee.targetFlowerId === removed.id) {
            const hive = bee.hiveId
              ? this.state.hives.find((h) => h.id === bee.hiveId) ?? null
              : null;
            bee.targetFlowerId = hive
              ? pickWeightedFlower(bee, hive, this.state.flowers, this.rng)?.id ?? null
              : null;
          }
        }
        this.pushLog('info', `已移除「${GAME_CATALOG.flowers[removed.type].name}」。`, now);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'UNLOCK_TECH': {
        const check = canUnlockTech(
          action.techId,
          unlockedTechSet,
          this.state.currencies.skillPoints,
        );
        if (!check.ok) return fail(check.error);

        const node = TECH_NODE_MAP[action.techId];
        this.state.currencies.skillPoints -= node.costPoints;
        this.state.unlockedTech.push(action.techId);

        const line = `协议研发完成：已解锁「${node.name}」！`;
        this.pushLog('celebrate', line, now);
        events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line });
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'SELECT_HIVE': {
        if (!this.state.hives.some((h) => h.id === action.hiveId)) {
          return fail('未找到指定蜂箱');
        }
        this.state.selectedHiveId = action.hiveId;
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'RENAME_HIVE': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        const trimmed = action.name.trim();
        if (!trimmed) return fail('蜂箱名称不能为空');
        hive.name = trimmed.slice(0, 24);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'PLACE_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        const targetHive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!targetHive) return fail('未找到目标蜂箱');
        if (!isValidSlot(action.slotIndex)) return fail('无效的蜂箱格位索引（须为 0..11）');

        if (bee.hiveId === targetHive.id && bee.slotIndex === action.slotIndex) {
          return { ok: true, snapshot: this.getSnapshot(), events };
        }

        const wasTargetSwift3 = this.countSwiftInHive(targetHive.id) >= 3;
        const oldHiveId = bee.hiveId;
        const oldSlot = bee.slotIndex;
        const occupant = this.findBeeAtSlot(targetHive.id, action.slotIndex);

        if (occupant && occupant.id !== bee.id) {
          if (oldHiveId !== null && oldSlot !== null) {
            const wasOldSwift3 = this.countSwiftInHive(oldHiveId) >= 3;
            occupant.hiveId = oldHiveId;
            occupant.slotIndex = oldSlot;
            if (oldHiveId !== targetHive.id && this.state.flowers.length > 0) {
              const oldHive = this.state.hives.find((h) => h.id === oldHiveId)!;
              occupant.targetFlowerId =
                pickWeightedFlower(occupant, oldHive, this.state.flowers, this.rng)?.id ?? null;
            }
            bee.hiveId = targetHive.id;
            bee.slotIndex = action.slotIndex;
            if (oldHiveId !== targetHive.id && this.state.flowers.length > 0) {
              bee.targetFlowerId =
                pickWeightedFlower(bee, targetHive, this.state.flowers, this.rng)?.id ?? null;
            }
            if (oldHiveId !== targetHive.id) {
              this.maybeAnnounceSwiftTier3(oldHiveId, wasOldSwift3, now, events);
              this.maybeAnnounceSwiftTier3(targetHive.id, wasTargetSwift3, now, events);
            }
          } else {
            // Coming from bench onto occupied slot -> send occupant to bench
            occupant.hiveId = null;
            occupant.slotIndex = null;
            occupant.targetFlowerId = null;
            occupant.tripProgress = 0;

            bee.hiveId = targetHive.id;
            bee.slotIndex = action.slotIndex;
            if (this.state.flowers.length > 0) {
              bee.targetFlowerId =
                pickWeightedFlower(bee, targetHive, this.state.flowers, this.rng)?.id ?? null;
            }
            this.maybeAnnounceSwiftTier3(targetHive.id, wasTargetSwift3, now, events);
          }
        } else {
          bee.hiveId = targetHive.id;
          bee.slotIndex = action.slotIndex;
          if ((oldHiveId !== targetHive.id || bee.targetFlowerId === null) && this.state.flowers.length > 0) {
            bee.targetFlowerId =
              pickWeightedFlower(bee, targetHive, this.state.flowers, this.rng)?.id ?? null;
          }
          if (oldHiveId !== targetHive.id) {
            this.maybeAnnounceSwiftTier3(targetHive.id, wasTargetSwift3, now, events);
          }
        }

        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'SWAP_SLOTS': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        if (!isValidSlot(action.slotA) || !isValidSlot(action.slotB)) {
          return fail('无效的蜂箱格位索引（须为 0..11）');
        }
        if (action.slotA === action.slotB) {
          return { ok: true, snapshot: this.getSnapshot(), events };
        }
        const beeA = this.findBeeAtSlot(hive.id, action.slotA);
        const beeB = this.findBeeAtSlot(hive.id, action.slotB);
        if (beeA) beeA.slotIndex = action.slotB;
        if (beeB) beeB.slotIndex = action.slotA;
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'UNASSIGN_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        bee.hiveId = null;
        bee.slotIndex = null;
        bee.targetFlowerId = null;
        bee.tripProgress = 0;
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'EVOLVE_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        if (bee.elite >= 2) return fail('该蜜蜂已达最高精英阶段（精二）');

        const entry = GAME_CATALOG.bees[bee.type];
        const nextElite: EliteTier = bee.elite === 0 ? 1 : 2;
        const requiredTech: TechNodeId = nextElite === 1 ? 'unlock_e1' : 'unlock_e2';
        if (!unlockedTechSet.has(requiredTech)) {
          return fail(`需先在协议研发解锁「${TECH_NODE_MAP[requiredTech].name}」`);
        }

        const cost = nextElite === 1 ? entry.e1Cost : entry.e2Cost;
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }

        spendCost(this.state.currencies, cost);
        bee.elite = nextElite;

        const line = getEvolveLine(nextElite);
        events.push({ type: 'BEE_EVOLVED', beeId: bee.id, newElite: nextElite, line });
        this.pushLog('celebrate', `「${entry.name}」${line}`, now);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'TOGGLE_WARMER': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        if (!hive.hasWarmer) return fail('该蜂箱尚未安装源石暖炉');
        hive.warmerOn = !hive.warmerOn;
        this.pushLog(
          'info',
          `「${hive.name}」源石暖炉已${hive.warmerOn ? '开启（寒速 -65%）' : '关闭'}。`,
          now,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'TRIGGER_HEAT_PULSE': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        if (!hive.hasWarmer) return fail('该蜂箱尚未安装源石暖炉');
        if (hive.heatPulseCooldownSec > 0) {
          return fail(`热能脉冲冷却中（剩余 ${Math.ceil(hive.heatPulseCooldownSec)} 秒）`);
        }

        for (const bee of this.state.bees) {
          if (bee.hiveId !== hive.id) continue;
          const wasFrozen = bee.frost >= FREEZE_THRESHOLD;
          bee.frost = Math.max(0, bee.frost - HEAT_PULSE_FROST_REDUCTION);
          if (wasFrozen && bee.frost < FREEZE_THRESHOLD) {
            bee.frozenDurationSec = 0;
            this.state.stats.totalThaws += 1;
          }
        }
        hive.heatPulseCooldownSec = HEAT_PULSE_COOLDOWN_SEC;
        events.push({
          type: 'HEAT_PULSE',
          hiveId: hive.id,
          frostDelta: -HEAT_PULSE_FROST_REDUCTION,
        });
        this.pushLog(
          'info',
          `「${hive.name}」释放热能脉冲！全箱蜜蜂寒冷值 -${HEAT_PULSE_FROST_REDUCTION}！`,
          now,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'INTERACT_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        if (bee.frost > 0) {
          return this.performWarmBee(bee, now, events);
        }
        return this.performPetBee(bee, events);
      }

      case 'WARM_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        return this.performWarmBee(bee, now, events);
      }

      case 'PET_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        return this.performPetBee(bee, events);
      }

      case 'PAT_HIVE': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        if (hive.patCooldownSec > 0) {
          return fail(`轻拍冷却中（剩余 ${Math.ceil(hive.patCooldownSec)} 秒）`);
        }
        const hiveBees = this.state.bees.filter((b) => b.hiveId === hive.id);
        const hasColdBee = hiveBees.some((b) => b.frost > 0);
        if (hive.type !== 'ice' && !hasColdBee) {
          return fail('该蜂箱恒温正常，无需轻拍除霜');
        }

        for (const bee of hiveBees) {
          const wasFrozen = bee.frost >= FREEZE_THRESHOLD;
          bee.frost = Math.max(0, bee.frost - PAT_HIVE_FROST_REDUCTION);
          if (wasFrozen && bee.frost < FREEZE_THRESHOLD) {
            bee.frozenDurationSec = 0;
            this.state.stats.totalThaws += 1;
          }
        }
        hive.patCooldownSec = PAT_HIVE_COOLDOWN_SEC;
        events.push({
          type: 'HIVE_PATTED',
          hiveId: hive.id,
          frostDelta: -PAT_HIVE_FROST_REDUCTION,
        });
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'CLAIM_AIRDROP': {
        if (!this.airdrop) {
          return fail('当前没有可领取的补给空投');
        }
        const { rewardHoney, rewardPollen } = this.airdrop;
        this.state.currencies.honey += rewardHoney;
        this.state.currencies.pollen += rewardPollen;
        this.state.stats.totalHoneyEarned += rewardHoney;
        this.state.stats.totalPollenEarned += rewardPollen;
        this.airdrop = null;
        this.nextAirdropSec = this.rollAirdropInterval();

        events.push({
          type: 'AIRDROP_CLAIMED',
          honey: rewardHoney,
          pollen: rewardPollen,
          line: AIRDROP_CLAIM_LINE,
        });
        this.pushLog(
          'celebrate',
          `领取可露希尔蜜糖空投：蜂蜜 +${rewardHoney}，花粉 +${rewardPollen}！`,
          now,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'MOVE_HIVE_POS': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        hive.pos = clampPos(action.pos);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'MOVE_FLOWER_POS': {
        const flower = this.state.flowers.find((f) => f.id === action.flowerId);
        if (!flower) return fail('未找到指定花卉');
        flower.pos = clampPos(action.pos);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'UPDATE_SETTINGS': {
        const nextSettings: DesktopSettings = {
          ...this.state.settings,
          ...action.patch,
        };
        if (action.patch.petScale !== undefined) {
          nextSettings.petScale = clamp(
            Number.isFinite(action.patch.petScale) ? action.patch.petScale : 1.0,
            0.5,
            2.0,
          );
        }
        this.state.settings = nextSettings;
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'SET_PAUSED': {
        this.paused = Boolean(action.paused);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'DISMISS_OFFLINE_REPORT': {
        this.offlineReport = null;
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'RESET_SAVE': {
        this.state = createDefaultSave(now);
        this.paused = false;
        this.airdrop = null;
        this.offlineReport = null;
        this.hiveBloomTimers.clear();
        this.recentLogs = [];
        this.nextIdSeq = 10;
        this.nextAirdropSec = this.rollAirdropInterval();
        this.nextChatterSec = 45 + this.rng() * 30;
        this.pushLog('info', '档案已重置——欢迎重新开启罗德岛桌面养蜂计划！', now);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      default: {
        const _exhaustive: never = action;
        return fail(`未支持的动作类型: ${String((_exhaustive as { type?: string })?.type)}`);
      }
    }
  }

  applyOfflineProgress(elapsedSec: number, now = Date.now()): OfflineReport | null {
    this.lastNow = now;
    if (this.paused || !Number.isFinite(elapsedSec) || elapsedSec <= OFFLINE_MIN_SEC) {
      return null;
    }

    const cappedSec = Math.min(elapsedSec, OFFLINE_MAX_SEC);
    const unlockedTechSet = this.getUnlockedTechSet();
    const world = computeWorldStats(
      this.state.hives,
      this.state.bees,
      this.state.flowers,
      unlockedTechSet,
      this.hiveBloomTimers,
    );

    const honeyGained = world.rates.honeyPerSec * cappedSec * OFFLINE_EFFICIENCY;
    const pollenGained = world.rates.pollenPerSec * cappedSec * OFFLINE_EFFICIENCY;
    const iceHoneyGained = world.rates.iceHoneyPerSec * cappedSec * OFFLINE_EFFICIENCY;

    this.state.currencies.honey += honeyGained;
    this.state.currencies.pollen += pollenGained;
    this.state.currencies.iceHoney += iceHoneyGained;

    this.state.stats.totalHoneyEarned += honeyGained;
    this.state.stats.totalPollenEarned += pollenGained;
    this.state.stats.totalIceHoneyEarned += iceHoneyGained;

    // Advance hive cooldowns & decay temporary blooms
    for (const hive of this.state.hives) {
      hive.heatPulseCooldownSec = Math.max(0, hive.heatPulseCooldownSec - cappedSec);
      hive.patCooldownSec = Math.max(0, hive.patCooldownSec - cappedSec);
    }
    this.hiveBloomTimers.clear();

    const hiveById = new Map<string, HiveEntity>();
    for (const h of this.state.hives) hiveById.set(h.id, h);

    // Friendly Ice Hive frost protection during offline time: max frost buildup capped at 70!
    for (const bee of this.state.bees) {
      const prevImmunity = bee.warmImmunitySec;
      bee.warmImmunitySec = Math.max(0, bee.warmImmunitySec - cappedSec);
      const effectiveFrostSec = Math.max(0, cappedSec - prevImmunity);

      const hive = bee.hiveId ? hiveById.get(bee.hiveId) ?? null : null;
      if (hive && hive.type === 'ice') {
        const rawRate = world.rawIceFrostRateByBee[bee.id] ?? 0;
        if (rawRate > 0) {
          if (bee.frost < OFFLINE_FROST_CAP) {
            bee.frost = Math.min(OFFLINE_FROST_CAP, bee.frost + rawRate * effectiveFrostSec);
          }
        } else if (rawRate < 0) {
          bee.frost = Math.max(0, bee.frost + rawRate * cappedSec);
          if (bee.frost < FREEZE_THRESHOLD) bee.frozenDurationSec = 0;
        }
      } else {
        bee.frost = Math.max(0, bee.frost - NON_ICE_THAW_PER_SEC * cappedSec);
        bee.frozenDurationSec = 0;
      }
    }

    const report: OfflineReport = {
      elapsedSec,
      cappedSec,
      honeyGained,
      pollenGained,
      iceHoneyGained,
    };
    this.offlineReport = report;

    const mins = Math.round(cappedSec / 60);
    this.pushLog(
      'celebrate',
      `欢迎归队，博士！离岗 ${mins} 分钟共收获蜂蜜 +${Math.round(honeyGained)}、花粉 +${Math.round(pollenGained)}${iceHoneyGained > 0 ? `、冰蜂蜜 +${Math.round(iceHoneyGained)}` : ''}！`,
      now,
    );

    return { ...report };
  }
}

export function createGameEngine(saved?: GameSaveData, options?: EngineOptions): IGameEngine {
  return new GameEngine(saved, options);
}

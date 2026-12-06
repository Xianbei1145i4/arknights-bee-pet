/**
 * 罗德岛蜂群协议 v2.0 (Arknights Bee Pet) — Pure TypeScript Simulation Engine
 * Owned by `engine`. Zero Electron/DOM/window imports.
 */

import {
  HIVE_SLOTS,
  MAX_FLOWERS,
  MAX_HIVES,
  SAVE_VERSION,
  type ActionResult,
  type AirdropEntity,
  type AveMujicaMemberId,
  type AvatarId,
  type BeeEntity,
  type BeeType,
  type CoreCovenantId,
  type DesktopSettings,
  type DifficultyMode,
  type DraftOffer,
  type EliteTier,
  type EquipInstance,
  type FlowerEntity,
  type GameAction,
  type GameCatalog,
  type GameEvent,
  type GameSaveData,
  type GameSnapshot,
  type GameStats,
  type HiveEntity,
  type IGameEngine,
  type InvaderEntity,
  type LostSoulsOrb,
  type MissionId,
  type NectarTreatEntity,
  type NormalizedPos,
  type OfflineReport,
  type PrtsLogEntry,
  type SoulsState,
  type SubCovenantId,
  type TechNodeId,
} from '../shared/types';
import {
  AEGIR_WAVE_INTERVAL_SEC,
  AEGIR_WAVE_YIELD_MULT,
  AIRDROP_LIFETIME_SEC,
  AIRDROP_MAX_INTERVAL_SEC,
  AIRDROP_MIN_INTERVAL_SEC,
  AUTO_DEFROST_IMMUNITY_SEC,
  AUTO_DEFROST_INTERVAL_SEC,
  AUTO_DEFROST_MAX_BEES,
  AUTO_DEFROST_REDUCTION,
  AVATAR_CHEER_COOLDOWN_SEC,
  AVATAR_DEFAULT_POS,
  AVATAR_IDS,
  AVATAR_SHU_BONUS_POLLEN,
  AVE_MUJICA_MEMBER_IDS,
  BASE_DRAFT_SLOTS,
  BASE_EQUIP_IDS,
  BEE_TYPES,
  BONFIRE_DECAY_PER_SEC,
  BONFIRE_DEFAULT_POS,
  BONFIRE_KINDLE_FUEL,
  BONFIRE_LIT_DURATION_SEC,
  BONFIRE_WARM_THRESHOLD,
  CARLTON_REVIVE_HIVE_THAW,
  CARLTON_REVIVE_YIELD_MULT,
  DEFAULT_FLOWER_POSITIONS,
  DEFAULT_HIVE_POSITIONS,
  DIFFICULTY_MODES,
  DRAFTABLE_SUB_TRAITS,
  EQUIP_DROP_HIVE_COOLDOWN_SEC,
  ESTUS_COOLDOWN_SEC,
  ESTUS_HASTE_DURATION_SEC,
  ESTUS_MAX_CHARGES,
  EXPANDED_DRAFT_SLOTS,
  FEVER_MANUAL_MIN,
  FEVER_MAX,
  FEVER_TIER1_DURATION_SEC,
  FEVER_TIER2_DURATION_SEC,
  FLOWER_TYPES,
  FREEZE_THRESHOLD,
  FREE_REFRESH_INTERVAL_SEC,
  GAME_CATALOG,
  HEAT_PULSE_COOLDOWN_SEC,
  HEAT_PULSE_FROST_REDUCTION,
  INVADER_BASE_HP,
  INVADER_HP_PER_NG,
  INVADER_LIFETIME_SEC,
  INVADER_MAX_INTERVAL_SEC,
  INVADER_MIN_INTERVAL_SEC,
  INVESTOR_INTERVAL_SEC,
  LATERANO_RAIN_COOLDOWN_SEC,
  LOST_SOULS_LIFETIME_SEC,
  LOST_SOULS_MIN_KEEP_HONEY,
  LOST_SOULS_STEAL_RATIO,
  LOST_SOULS_VENGEANCE_BONUS,
  MANUAL_DEFROST_5_COOLDOWN_SEC,
  MANUAL_DEFROST_5_IMMUNITY_SEC,
  MANUAL_DEFROST_5_MAX_BEES,
  MANUAL_DEFROST_5_REDUCTION,
  MANUAL_THAW_BASE,
  MANUAL_THAW_COATING,
  MANUAL_THAW_IMMUNITY_SEC,
  MAX_COVENANT_STACKS,
  MAX_EQUIP_INVENTORY,
  MAX_RECENT_LOGS,
  MAX_STORED_FREE_REFRESHES,
  NECTAR_TREAT_COOLDOWN_SEC,
  NECTAR_TREAT_DURATION_SEC,
  NECTAR_TREAT_MAX_NIBBLES,
  NECTAR_TREAT_NIBBLE_INTERVAL_SEC,
  NECTAR_TREAT_NIBBLE_POLLEN,
  NON_ICE_THAW_PER_SEC,
  OFFLINE_EFFICIENCY,
  OFFLINE_FROST_CAP,
  OFFLINE_MAX_SEC,
  OFFLINE_MIN_SEC,
  OSMANTHUS_ASSIST_BLOOM_SEC,
  PAT_HIVE_COOLDOWN_SEC,
  PAT_HIVE_FROST_REDUCTION,
  SWIFT_STACK_HARVEST_INTERVAL,
  TECH_NODE_MAP,
  TERRA_CORE_FACTIONS,
  THERMOSTAT_FREEZE_SEC,
  THERMOSTAT_RESET_FROST,
  WORKER_E2_HARVEST_INTERVAL,
  WORKER_E2_THAW_AMOUNT,
} from './catalog';
import {
  AEGIR_WAVE_LINE,
  AIRDROP_CLAIM_LINE,
  AIRDROP_SPAWN_LINE,
  AMBIENT_CHATTER_LINES,
  AVE_MUJICA_CHATTER,
  BONFIRE_LIT_LINE,
  BONFIRE_LOW_LINE,
  BONFIRE_OUT_LINE,
  BOOT_LOG_LINE,
  CARLTON_REVIVE_LINE,
  CHILLED_LINES,
  CUCUMBER_MORTIS_LINE,
  DEFROST_5_AUTO_LINE,
  DEFROST_5_MANUAL_LINE,
  ENEMY_FELLED_LINE,
  ESTUS_DRINK_LINE,
  FEVER_TIER1_START_LINE,
  FEVER_TIER2_START_LINE,
  FIRST_SKILL_POINT_LINE,
  FROZEN_LINES,
  HONEY_LOST_LINE,
  INDOMITABLE_ICE_BREAK_LINE,
  INVADER_PARRY_LINE,
  INVADER_TITLES,
  KJERAG_ICE_BREAK_LINE,
  MIRACLE_EQUIP_LINE,
  MIRACLE_HONEY_LINE,
  MIRACLE_SKILL_POINT_LINE,
  NECTAR_TREAT_DROP_LINE,
  NG_PLUS_ASCEND_LINE,
  PET_LINES_BY_TYPE,
  SOULS_GROUND_MESSAGES,
  SOULS_RETRIEVED_LINE,
  SWIFT_TIER3_LINE,
  THAWED_SUCCESS_LINE,
  THERMOSTAT_THAW_LINE,
  VICTORIA_EQUIP_DROP_LINE,
  WARMED_PARTIAL_LINE,
  WORKER_E2_THAW_LINE,
  getDefaultHiveName,
  getEvolveLine,
  getHiveBuiltLine,
  pickLine,
} from './copy';
import {
  createRandomBaseEquip,
  getDismantleHoney,
  getMaxEquipSlots,
  resolveMergeResult,
  rollEquipCrateChoices,
} from './equipment';
import {
  MISSION_DEF_MAP,
  computeMissions,
} from './missions';
import {
  canAfford,
  canUnlockTech,
  computeShopPricing,
  getBeeDismissRefund,
  getDifficultyMultipliers,
  getDraftOfferCost,
  getEarlyBeePriceMult,
  getEffectiveStacks,
  getHiveCap,
  getMissingResourceError,
  scaleResourceCostRounded,
  spendCost,
} from './pricing';
import {
  computeTripYield,
  computeWorldStats,
  getCardinalNeighbors,
  getEightNeighbors,
  getFloralAbundanceBonus,
  isValidSlot,
  pickWeightedFlower,
} from './synergy';

export * from './catalog';
export * from './equipment';
export * from './missions';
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
  avatarId: 'doctor',
  customAvatarDataUrl: null,
  customAvatarName: '自定义博士',
  avatarPos: { ...AVATAR_DEFAULT_POS },
  showAvatar: true,
  soundEnabled: true,
  soundVolume: 0.45,
  cozyFloatingText: true,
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
  totalDraftPurchases: 0,
  totalEquipMerges: 0,
  totalFeverTriggers: 0,
  totalCratesOpened: 0,
  totalTreatsDropped: 0,
  totalDefrostPulses: 0,
  hasSwitchedAvatar: false,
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

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  const idx = Math.min(arr.length - 1, Math.floor(rng() * arr.length));
  return arr[idx];
}

export function createDefaultSoulsState(
  now = Date.now(),
  rng: () => number = Math.random,
): SoulsState {
  const intervalMs =
    (INVADER_MIN_INTERVAL_SEC + rng() * (INVADER_MAX_INTERVAL_SEC - INVADER_MIN_INTERVAL_SEC)) *
    1000;
  return {
    difficulty: 'standard',
    ngPlusLevel: 0,
    bonfireFuel: 100,
    bonfirePos: { ...BONFIRE_DEFAULT_POS },
    bonfireLitUntil: 0,
    estusCharges: ESTUS_MAX_CHARGES,
    estusMaxCharges: ESTUS_MAX_CHARGES,
    estusCooldownUntil: 0,
    estusHasteUntil: 0,
    invader: null,
    nextInvaderAt: now + intervalMs,
    lostSouls: null,
    totalInvadersFelled: 0,
    totalSoulsLost: 0,
    totalBonfiresLit: 0,
  };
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
        covenantStacks: {},
        fever: 0,
        feverActiveUntil: 0,
        aegirWaveTimer: 0,
        autoDefrostTimer: 0,
        defrost5CooldownUntil: 0,
      },
    ],
    bees: [
      {
        id: 'bee-1',
        type: 'worker',
        elite: 0,
        faction: 'rhodes',
        subTrait: null,
        equipIds: [],
        masteryCharge: 0,
        assaultStacks: 0,
        ammoCharge: 0,
        hammerMomentum: 0,
        carltonCharge: 0,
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
        faction: 'rhodes',
        subTrait: null,
        equipIds: [],
        masteryCharge: 0,
        assaultStacks: 0,
        ammoCharge: 0,
        hammerMomentum: 0,
        carltonCharge: 0,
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
    settings: { ...DEFAULT_SETTINGS, avatarPos: { ...AVATAR_DEFAULT_POS } },
    stats: { ...DEFAULT_STATS },
    selectedHiveId: 'hive-1',
    draftOffers: [],
    draftLocked: false,
    draftRefreshCount: 0,
    freeRefreshes: 2,
    equipInventory: [],
    pendingEquipChoices: null,
    cratePullCount: 0,
    souls: createDefaultSoulsState(now, () => 0.5),
    claimedMissions: [],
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
  private nectarTreat: NectarTreatEntity | null = null;
  private nectarTreatCooldownUntil = 0;
  private nextTreatNibbleSec = 0;
  private avatarInteracted = false;
  private offlineReport: OfflineReport | null = null;
  private recentLogs: PrtsLogEntry[] = [];
  private hiveBloomTimers = new Map<string, number>();
  private hiveFeverTiers = new Map<string, 1 | 2>();
  private hiveEquipDropCooldowns = new Map<string, number>();
  private hiveLateranoRainCooldowns = new Map<string, number>();
  private arcanePollenAccByBee = new Map<string, number>();
  private nextIdSeq = 1;
  private nextLogSeq = 1;
  private nextAirdropSec: number;
  private nextChatterSec: number;
  private freeRefreshTimerSec = FREE_REFRESH_INTERVAL_SEC;
  private investorTimerSec = INVESTOR_INTERVAL_SEC;
  private avatarCheerCooldownSec = 0;
  private currentNow: number;

  constructor(saved?: GameSaveData, options?: EngineOptions) {
    this.rng = options?.rng ?? Math.random;
    this.currentNow = options?.now ?? Date.now();
    this.state = saved ? this.normalizeSave(saved) : createDefaultSave(this.currentNow);
    this.nextIdSeq =
      extractMaxIdNumber([
        ...this.state.hives.map((h) => h.id),
        ...this.state.bees.map((b) => b.id),
        ...this.state.flowers.map((f) => f.id),
        ...(this.state.equipInventory ?? []).map((e) => e.id),
        ...(this.state.draftOffers ?? []).map((d) => d.id),
      ]) + 1;

    // Ensure draft offers exist right away
    if (!this.state.draftOffers || this.state.draftOffers.length === 0) {
      this.state.draftOffers = this.generateDraftBatch();
    }

    this.nextAirdropSec = this.rollAirdropInterval();
    this.nextChatterSec = 45 + this.rng() * 30;
    this.pushLog('info', BOOT_LOG_LINE, this.currentNow);
  }

  private normalizeSave(raw: GameSaveData): GameSaveData {
    const cloned = structuredClone(raw);
    const defaults = createDefaultSave(this.currentNow);
    const isV1Migration = (cloned.version ?? 1) < SAVE_VERSION;

    const hives: HiveEntity[] =
      Array.isArray(cloned.hives) && cloned.hives.length > 0
        ? cloned.hives.slice(0, MAX_HIVES).map((h, i) => {
            const rawStacks =
              h.covenantStacks && typeof h.covenantStacks === 'object' ? h.covenantStacks : {};
            const cleanStacks: Partial<Record<CoreCovenantId, number>> = {};
            for (const [k, v] of Object.entries(rawStacks)) {
              if (k in GAME_CATALOG.factions && typeof v === 'number' && Number.isFinite(v) && v > 0) {
                cleanStacks[k as CoreCovenantId] = Math.min(MAX_COVENANT_STACKS, Math.floor(v));
              }
            }
            return {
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
              covenantStacks: cleanStacks,
              fever: clamp(safeNonNegative(h.fever), 0, FEVER_MAX),
              feverActiveUntil: safeNonNegative(h.feverActiveUntil),
              aegirWaveTimer: safeNonNegative(h.aegirWaveTimer),
              autoDefrostTimer: clamp(safeNonNegative(h.autoDefrostTimer), 0, AUTO_DEFROST_INTERVAL_SEC),
              defrost5CooldownUntil: safeNonNegative(h.defrost5CooldownUntil),
            };
          })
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

    // Normalize equip inventory (master list)
    const equipInventory: EquipInstance[] = [];
    const seenEquipIds = new Set<string>();
    if (Array.isArray(cloned.equipInventory)) {
      for (let i = 0; i < cloned.equipInventory.length; i++) {
        const e = cloned.equipInventory[i];
        if (!e || !(e.itemId in GAME_CATALOG.equips)) continue;
        const id = typeof e.id === 'string' && e.id && !seenEquipIds.has(e.id) ? e.id : `equip-${i + 1}`;
        seenEquipIds.add(id);
        equipInventory.push({
          id,
          itemId: e.itemId,
          tier:
            e.tier === 'base' || e.tier === 'advanced' || e.tier === 'combo' || e.tier === 'consumable'
              ? e.tier
              : GAME_CATALOG.equips[e.itemId].tier,
          targetFaction:
            e.targetFaction && e.targetFaction in GAME_CATALOG.factions
              ? e.targetFaction
              : undefined,
          acquiredAt: safeNonNegative(e.acquiredAt, this.currentNow),
        });
      }
    }
    const assignedEquipIds = new Set<string>();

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
      const maxSlots = getMaxEquipSlots(elite);
      const validEquipIds: string[] = [];
      if (Array.isArray(b.equipIds)) {
        for (const eid of b.equipIds) {
          if (
            typeof eid === 'string' &&
            seenEquipIds.has(eid) &&
            !assignedEquipIds.has(eid) &&
            validEquipIds.length < maxSlots
          ) {
            assignedEquipIds.add(eid);
            validEquipIds.push(eid);
          }
        }
      }

      const faction: CoreCovenantId =
        b.faction && b.faction in GAME_CATALOG.factions ? b.faction : 'rhodes';
      const subTrait: SubCovenantId | null =
        b.subTrait && b.subTrait in GAME_CATALOG.subCovenants ? b.subTrait : null;
      const aveMujicaMember: AveMujicaMemberId | undefined =
        b.aveMujicaMember && b.aveMujicaMember in GAME_CATALOG.aveMujicaMembers
          ? b.aveMujicaMember
          : undefined;

      const bee: BeeEntity = {
        id: typeof b.id === 'string' && b.id ? b.id : `bee-${i + 1}`,
        type: b.type in GAME_CATALOG.bees ? b.type : 'worker',
        elite,
        faction,
        subTrait,
        aveMujicaMember,
        equipIds: validEquipIds,
        masteryCharge: clamp(safeNonNegative(b.masteryCharge), 0, 100),
        assaultStacks: clamp(Math.floor(safeNonNegative(b.assaultStacks)), 0, 20),
        ammoCharge: clamp(safeNonNegative(b.ammoCharge), 0, 4),
        hammerMomentum: clamp(Math.floor(safeNonNegative(b.hammerMomentum)), 0, 10),
        carltonCharge: clamp(safeNonNegative(b.carltonCharge), 0, 100),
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

    const rawSettings = (cloned.settings ?? {}) as Partial<DesktopSettings>;
    const avatarId: AvatarId =
      rawSettings.avatarId && AVATAR_IDS.includes(rawSettings.avatarId)
        ? rawSettings.avatarId
        : DEFAULT_SETTINGS.avatarId;

    const mergedSettings: DesktopSettings = {
      ...DEFAULT_SETTINGS,
      ...rawSettings,
      avatarId,
      customAvatarDataUrl:
        typeof rawSettings.customAvatarDataUrl === 'string' &&
        rawSettings.customAvatarDataUrl.startsWith('data:image/')
          ? rawSettings.customAvatarDataUrl
          : null,
      customAvatarName:
        typeof rawSettings.customAvatarName === 'string' && rawSettings.customAvatarName.trim()
          ? rawSettings.customAvatarName.trim().slice(0, 20)
          : DEFAULT_SETTINGS.customAvatarName,
      avatarPos: clampPos(rawSettings.avatarPos ?? AVATAR_DEFAULT_POS),
      showAvatar:
        typeof rawSettings.showAvatar === 'boolean'
          ? rawSettings.showAvatar
          : DEFAULT_SETTINGS.showAvatar,
      soundEnabled:
        typeof rawSettings.soundEnabled === 'boolean'
          ? rawSettings.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      soundVolume: clamp(
        typeof rawSettings.soundVolume === 'number' && Number.isFinite(rawSettings.soundVolume)
          ? rawSettings.soundVolume
          : DEFAULT_SETTINGS.soundVolume,
        0,
        1,
      ),
      cozyFloatingText:
        typeof rawSettings.cozyFloatingText === 'boolean'
          ? rawSettings.cozyFloatingText
          : DEFAULT_SETTINGS.cozyFloatingText,
      petScale: clamp(
        typeof rawSettings.petScale === 'number' && Number.isFinite(rawSettings.petScale)
          ? rawSettings.petScale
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

    const draftOffers: DraftOffer[] = Array.isArray(cloned.draftOffers)
      ? cloned.draftOffers.filter(
          (o) =>
            o &&
            typeof o.id === 'string' &&
            o.beeType in GAME_CATALOG.bees &&
            o.faction in GAME_CATALOG.factions,
        )
      : [];

    const pendingEquipChoices: EquipInstance[] | null =
      Array.isArray(cloned.pendingEquipChoices) && cloned.pendingEquipChoices.length > 0
        ? cloned.pendingEquipChoices.filter((e) => e && e.itemId in GAME_CATALOG.equips)
        : null;

    const defaultSouls = createDefaultSoulsState(this.currentNow, this.rng);
    const rawSouls = cloned.souls as Partial<SoulsState> | undefined;
    const difficulty: DifficultyMode =
      rawSouls?.difficulty && DIFFICULTY_MODES.includes(rawSouls.difficulty)
        ? rawSouls.difficulty
        : defaultSouls.difficulty;
    const estusMax = Math.max(
      1,
      Math.floor(safeNonNegative(rawSouls?.estusMaxCharges, ESTUS_MAX_CHARGES)),
    );
    const souls: SoulsState = {
      difficulty,
      ngPlusLevel: Math.floor(safeNonNegative(rawSouls?.ngPlusLevel, 0)),
      bonfireFuel: clamp(safeNonNegative(rawSouls?.bonfireFuel, 100), 0, 100),
      bonfirePos: clampPos(rawSouls?.bonfirePos ?? BONFIRE_DEFAULT_POS),
      bonfireLitUntil: safeNonNegative(rawSouls?.bonfireLitUntil, 0),
      estusMaxCharges: estusMax,
      estusCharges: clamp(
        Math.floor(safeNonNegative(rawSouls?.estusCharges, estusMax)),
        0,
        estusMax,
      ),
      estusCooldownUntil: safeNonNegative(rawSouls?.estusCooldownUntil, 0),
      estusHasteUntil: safeNonNegative(rawSouls?.estusHasteUntil, 0),
      invader:
        difficulty === 'souls' && rawSouls?.invader && typeof rawSouls.invader.id === 'string'
          ? {
              ...rawSouls.invader,
              pos: clampPos(rawSouls.invader.pos),
              hp: Math.max(1, Math.floor(safeNonNegative(rawSouls.invader.hp, 1))),
              maxHp: Math.max(
                1,
                Math.floor(safeNonNegative(rawSouls.invader.maxHp, INVADER_BASE_HP)),
              ),
            }
          : null,
      nextInvaderAt: safeNonNegative(rawSouls?.nextInvaderAt, defaultSouls.nextInvaderAt),
      lostSouls:
        rawSouls?.lostSouls && typeof rawSouls.lostSouls.id === 'string'
          ? {
              ...rawSouls.lostSouls,
              pos: clampPos(rawSouls.lostSouls.pos),
              honeyAmount: safeNonNegative(rawSouls.lostSouls.honeyAmount, 0),
            }
          : null,
      totalInvadersFelled: Math.floor(safeNonNegative(rawSouls?.totalInvadersFelled, 0)),
      totalSoulsLost: Math.floor(safeNonNegative(rawSouls?.totalSoulsLost, 0)),
      totalBonfiresLit: Math.floor(safeNonNegative(rawSouls?.totalBonfiresLit, 0)),
    };

    return {
      version: SAVE_VERSION,
      savedAt: typeof cloned.savedAt === 'number' ? cloned.savedAt : this.currentNow,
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
      draftOffers,
      draftLocked: Boolean(cloned.draftLocked),
      draftRefreshCount: Math.floor(safeNonNegative(cloned.draftRefreshCount)),
      freeRefreshes: isV1Migration
        ? Math.max(2, Math.floor(safeNonNegative(cloned.freeRefreshes)))
        : Math.floor(safeNonNegative(cloned.freeRefreshes)),
      equipInventory,
      pendingEquipChoices,
      cratePullCount: Math.floor(safeNonNegative(cloned.cratePullCount)),
      souls,
      claimedMissions: Array.isArray(cloned.claimedMissions)
        ? Array.from(
            new Set(cloned.claimedMissions.filter((id): id is MissionId => id in MISSION_DEF_MAP)),
          )
        : [],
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
    timestamp = this.currentNow,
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

  private getUnlockedBeeTypes(unlocked: ReadonlySet<TechNodeId>): BeeType[] {
    const list: BeeType[] = ['worker'];
    if (unlocked.has('unlock_swift')) list.push('swift');
    if (unlocked.has('unlock_steadfast')) list.push('steadfast');
    if (unlocked.has('unlock_assist')) list.push('assist');
    if (unlocked.has('unlock_precision')) list.push('precision');
    return list;
  }

  private getSoulsState(): SoulsState {
    if (!this.state.souls) {
      this.state.souls = createDefaultSoulsState(this.currentNow, this.rng);
    }
    return this.state.souls;
  }

  private getCurrentPriceMult(): number {
    const souls = this.getSoulsState();
    return getDifficultyMultipliers(souls.difficulty, souls.ngPlusLevel).priceMult;
  }

  private rollNextInvaderAt(now: number): number {
    const sec =
      INVADER_MIN_INTERVAL_SEC +
      this.rng() * (INVADER_MAX_INTERVAL_SEC - INVADER_MIN_INTERVAL_SEC);
    return now + sec * 1000;
  }

  private repriceUnpurchasedDraftOffers(): void {
    const priceMult = getEarlyBeePriceMult(this.state.bees.length, this.getCurrentPriceMult());
    for (const offer of this.state.draftOffers ?? []) {
      if (offer.purchased) continue;
      const ownedOfType = this.state.bees.filter((b) => b.type === offer.beeType).length;
      offer.costHoney = getDraftOfferCost(offer.beeType, offer.faction, ownedOfType, priceMult);
    }
  }

  private buildScaledCatalog(priceMult: number): GameCatalog {
    const scaledBees = {} as GameCatalog['bees'];
    for (const bt of BEE_TYPES) {
      const base = GAME_CATALOG.bees[bt];
      scaledBees[bt] = {
        ...base,
        e1Cost: scaleResourceCostRounded(base.e1Cost, priceMult),
        e2Cost: scaleResourceCostRounded(base.e2Cost, priceMult),
      };
    }
    const scaledFlowers = {} as GameCatalog['flowers'];
    for (const ft of FLOWER_TYPES) {
      const base = GAME_CATALOG.flowers[ft];
      scaledFlowers[ft] = {
        ...base,
        cost: scaleResourceCostRounded(base.cost, priceMult),
      };
    }
    return {
      ...GAME_CATALOG,
      bees: scaledBees,
      flowers: scaledFlowers,
    };
  }

  private generateSingleDraftOffer(
    unlocked: ReadonlySet<TechNodeId>,
    usedAveMembersInBatch: Set<AveMujicaMemberId>,
  ): DraftOffer {
    const unlockedBees = this.getUnlockedBeeTypes(unlocked);
    const aveUnlocked = unlocked.has('avemujica_protocol');
    const priceMult = getEarlyBeePriceMult(this.state.bees.length, this.getCurrentPriceMult());

    const ownedMembers = new Set<AveMujicaMemberId>();
    for (const b of this.state.bees) {
      if (b.aveMujicaMember) ownedMembers.add(b.aveMujicaMember);
    }

    const rollAve = aveUnlocked && this.rng() < 0.28;
    if (rollAve) {
      const missingPool = AVE_MUJICA_MEMBER_IDS.filter(
        (m) => !ownedMembers.has(m) && !usedAveMembersInBatch.has(m),
      );
      const fallbackPool = AVE_MUJICA_MEMBER_IDS.filter((m) => !usedAveMembersInBatch.has(m));
      const pool =
        missingPool.length > 0
          ? missingPool
          : fallbackPool.length > 0
            ? fallbackPool
            : AVE_MUJICA_MEMBER_IDS;
      const memberId = pickFrom(pool, this.rng);
      usedAveMembersInBatch.add(memberId);
      const member = GAME_CATALOG.aveMujicaMembers[memberId];
      const beeType: BeeType = unlockedBees.includes(member.defaultBeeType)
        ? member.defaultBeeType
        : pickFrom(unlockedBees, this.rng);
      const ownedOfType = this.state.bees.filter((b) => b.type === beeType).length;
      return {
        id: this.nextId('draft'),
        beeType,
        faction: 'avemujica',
        subTrait: member.defaultSubTrait,
        aveMujicaMember: memberId,
        title: `${member.name} · ${member.stageName}`,
        costHoney: getDraftOfferCost(beeType, 'avemujica', ownedOfType, priceMult),
        purchased: false,
      };
    }

    const specialistBees = unlockedBees.filter((bt) => bt !== 'worker');
    const beeType: BeeType =
      specialistBees.length > 0 && this.rng() < 0.78
        ? pickFrom(specialistBees, this.rng)
        : pickFrom(unlockedBees, this.rng);
    const faction = pickFrom(TERRA_CORE_FACTIONS, this.rng);
    const subTrait = pickFrom(DRAFTABLE_SUB_TRAITS, this.rng);
    const ownedOfType = this.state.bees.filter((b) => b.type === beeType).length;
    return {
      id: this.nextId('draft'),
      beeType,
      faction,
      subTrait,
      title: `${GAME_CATALOG.factions[faction].name} · ${GAME_CATALOG.bees[beeType].name}`,
      costHoney: getDraftOfferCost(beeType, faction, ownedOfType, priceMult),
      purchased: false,
    };
  }

  private generateDraftBatch(count?: number): DraftOffer[] {
    const unlocked = this.getUnlockedTechSet();
    const targetCount =
      count ?? (unlocked.has('draft_expansion') ? EXPANDED_DRAFT_SLOTS : BASE_DRAFT_SLOTS);
    const usedAve = new Set<AveMujicaMemberId>();
    const offers: DraftOffer[] = [];
    for (let i = 0; i < targetCount; i++) {
      offers.push(this.generateSingleDraftOffer(unlocked, usedAve));
    }
    return offers;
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

  private addCovenantStack(
    hive: HiveEntity,
    faction: CoreCovenantId,
    amount: number,
    events: GameEvent[],
    beeId?: string,
  ): number {
    if (amount <= 0) return 0;
    if (!hive.covenantStacks) hive.covenantStacks = {};
    const prev = hive.covenantStacks[faction] ?? 0;
    const next = Math.min(MAX_COVENANT_STACKS, prev + amount);
    const actual = next - prev;
    if (actual > 0) {
      hive.covenantStacks[faction] = next;
      events.push({
        type: 'covenant_stack',
        hiveId: hive.id,
        faction,
        delta: actual,
        totalStacks: next,
        beeId,
      });
    }
    return actual;
  }

  private triggerHiveFeverInternal(
    hive: HiveEntity,
    aveTier: 1 | 2,
    now: number,
    events: GameEvent[],
  ): void {
    const durationSec = aveTier >= 2 ? FEVER_TIER2_DURATION_SEC : FEVER_TIER1_DURATION_SEC;
    hive.fever = 0;
    hive.feverActiveUntil = now + durationSec * 1000;
    this.hiveFeverTiers.set(hive.id, aveTier);
    this.state.stats.totalFeverTriggers += 1;

    for (const bee of this.state.bees) {
      if (bee.hiveId !== hive.id) continue;
      const wasFrozen = bee.frost >= FREEZE_THRESHOLD;
      if (aveTier >= 2) {
        bee.frost = 0;
        bee.frozenDurationSec = 0;
        if (wasFrozen) this.state.stats.totalThaws += 1;
      } else {
        bee.frost = Math.max(0, bee.frost - 40);
        if (wasFrozen && bee.frost < FREEZE_THRESHOLD) {
          bee.frozenDurationSec = 0;
          this.state.stats.totalThaws += 1;
        }
      }
    }

    const line = aveTier >= 2 ? FEVER_TIER2_START_LINE : FEVER_TIER1_START_LINE;
    events.push({ type: 'fever_start', hiveId: hive.id, durationSec, line });
    this.pushLog('celebrate', line, now);
  }

  private getEquipInventory(): EquipInstance[] {
    if (!this.state.equipInventory) this.state.equipInventory = [];
    return this.state.equipInventory;
  }

  private computeCurrentWorld() {
    const unlockedTechSet = this.getUnlockedTechSet();
    const treatActive =
      this.nectarTreat !== null && this.nectarTreat.expiresAt > this.currentNow;
    return computeWorldStats(
      this.state.hives,
      this.state.bees,
      this.state.flowers,
      unlockedTechSet,
      this.getEquipInventory(),
      this.currentNow,
      this.hiveBloomTimers,
      this.hiveFeverTiers,
      this.getSoulsState(),
      treatActive,
    );
  }

  private getClaimedMissionsSet(): Set<MissionId> {
    if (!this.state.claimedMissions) this.state.claimedMissions = [];
    return new Set(this.state.claimedMissions);
  }

  private computeCurrentMissions(world: ReturnType<GameEngine['computeCurrentWorld']>) {
    return computeMissions({
      hives: this.state.hives,
      bees: this.state.bees,
      flowers: this.state.flowers,
      unlockedTech: this.state.unlockedTech,
      settings: this.state.settings,
      stats: this.state.stats,
      souls: this.getSoulsState(),
      computedHives: world.computedHives,
      claimedMissions: this.getClaimedMissionsSet(),
      avatarInteracted: this.avatarInteracted,
    });
  }

  private applyDefrost5ToHive(
    hive: HiveEntity,
    maxBees: number,
    reduction: number,
    immunitySec: number,
    auto: boolean,
    now: number,
    events: GameEvent[],
  ): number {
    const coldBees = this.state.bees
      .filter((b) => b.hiveId === hive.id && b.frost > 0)
      .sort((a, b) => b.frost - a.frost)
      .slice(0, maxBees);

    if (auto && coldBees.length === 0) {
      return 0;
    }

    const beeIds: string[] = [];
    let thawedCount = 0;
    for (const bee of coldBees) {
      const wasFrozen = bee.frost >= FREEZE_THRESHOLD;
      bee.frost = Math.max(0, bee.frost - reduction);
      bee.warmImmunitySec = Math.max(bee.warmImmunitySec, immunitySec);
      if (wasFrozen && bee.frost < FREEZE_THRESHOLD) {
        bee.frozenDurationSec = 0;
        this.state.stats.totalThaws += 1;
        thawedCount += 1;
      }
      beeIds.push(bee.id);
    }

    const line = auto ? DEFROST_5_AUTO_LINE : DEFROST_5_MANUAL_LINE;
    events.push({
      type: 'DEFROST_5_BURST',
      hiveId: hive.id,
      beeIds,
      thawedCount,
      auto,
      line,
    });
    if (!auto || thawedCount > 0) {
      this.pushLog('info', line, now);
    }
    return beeIds.length;
  }

  getSnapshot(): GameSnapshot {
    const unlockedTechSet = this.getUnlockedTechSet();
    const world = this.computeCurrentWorld();
    const souls = this.getSoulsState();
    const pricing = computeShopPricing(
      this.state.bees,
      this.state.hives.length,
      this.state.stats.skillPointsBoughtHoney,
      this.state.stats.skillPointsBoughtIce,
      unlockedTechSet,
      {
        cratePullCount: this.state.cratePullCount ?? 0,
        maxFarsightTier: world.maxFarsightTier,
        maxInvestorTier: world.maxInvestorTier,
        difficulty: souls.difficulty,
        ngPlusLevel: souls.ngPlusLevel,
        totalHoneyPerSec: world.rates.honeyPerSec,
      },
    );

    return {
      version: this.state.version,
      now: this.currentNow,
      paused: this.paused,
      currencies: { ...this.state.currencies },
      hiveCap: getHiveCap(unlockedTechSet),
      maxHives: MAX_HIVES,
      maxFlowers: MAX_FLOWERS,
      floralAbundanceBonus: getFloralAbundanceBonus(this.state.flowers.length),
      hives: this.state.hives.map((h) => ({
        ...h,
        pos: { ...h.pos },
        covenantStacks: { ...(h.covenantStacks ?? {}) },
      })),
      bees: this.state.bees.map((b) => ({ ...b, equipIds: [...b.equipIds] })),
      flowers: this.state.flowers.map((f) => ({ ...f, pos: { ...f.pos } })),
      airdrop: this.airdrop
        ? { ...this.airdrop, pos: { ...this.airdrop.pos } }
        : null,
      unlockedTech: [...this.state.unlockedTech],
      selectedHiveId: this.state.selectedHiveId,
      settings: {
        ...this.state.settings,
        avatarPos: { ...this.state.settings.avatarPos },
      },
      stats: { ...this.state.stats },
      draftOffers: (this.state.draftOffers ?? []).map((o) => ({ ...o })),
      draftLocked: Boolean(this.state.draftLocked),
      draftRefreshCount: this.state.draftRefreshCount ?? 0,
      freeRefreshes: this.state.freeRefreshes ?? 0,
      equipInventory: this.getEquipInventory().map((e) => ({ ...e })),
      pendingEquipChoices: this.state.pendingEquipChoices
        ? this.state.pendingEquipChoices.map((e) => ({ ...e }))
        : null,
      cratePullCount: this.state.cratePullCount ?? 0,
      souls: {
        ...souls,
        bonfirePos: { ...souls.bonfirePos },
        invader: souls.invader ? { ...souls.invader, pos: { ...souls.invader.pos } } : null,
        lostSouls: souls.lostSouls
          ? { ...souls.lostSouls, pos: { ...souls.lostSouls.pos } }
          : null,
      },
      missions: this.computeCurrentMissions(world),
      nectarTreat: this.nectarTreat
        ? { ...this.nectarTreat, pos: { ...this.nectarTreat.pos } }
        : null,
      rates: { ...world.rates },
      computedHives: world.computedHives,
      computedBees: world.computedBees,
      pricing,
      catalog: this.buildScaledCatalog(pricing.difficultyPriceMult),
      recentLogs: this.recentLogs.map((l) => ({ ...l })),
      offlineReport: this.offlineReport ? { ...this.offlineReport } : null,
    };
  }

  exportSave(): GameSaveData {
    return {
      ...structuredClone(this.state),
      version: SAVE_VERSION,
      savedAt: Date.now(),
    };
  }

  tick(dtSec: number, now?: number): GameEvent[] {
    if (this.paused || !Number.isFinite(dtSec) || dtSec <= 0) {
      if (now !== undefined) this.currentNow = now;
      return [];
    }

    const startNow = now !== undefined ? now - dtSec * 1000 : this.currentNow;
    let simNow = startNow;

    const events: GameEvent[] = [];
    let remaining = dtSec;

    while (remaining > 1e-9) {
      const step = Math.min(MAX_SUBSTEP_SEC, remaining);
      remaining -= step;
      simNow += step * 1000;
      this.currentNow = simNow;
      this.stepSimulation(step, simNow, events);
    }

    if (now !== undefined) {
      this.currentNow = now;
    }

    return events;
  }

  private stepSimulation(dtSec: number, now: number, events: GameEvent[]): void {
    this.state.stats.playTimeSec += dtSec;

    // Cooldowns & timers
    if (this.avatarCheerCooldownSec > 0) {
      this.avatarCheerCooldownSec = Math.max(0, this.avatarCheerCooldownSec - dtSec);
    }

    for (const hive of this.state.hives) {
      if (hive.heatPulseCooldownSec > 0) {
        hive.heatPulseCooldownSec = Math.max(0, hive.heatPulseCooldownSec - dtSec);
      }
      if (hive.patCooldownSec > 0) {
        hive.patCooldownSec = Math.max(0, hive.patCooldownSec - dtSec);
      }
      if (hive.feverActiveUntil > 0 && hive.feverActiveUntil <= now) {
        hive.feverActiveUntil = 0;
        this.hiveFeverTiers.delete(hive.id);
      }
      if (hive.defrost5CooldownUntil && hive.defrost5CooldownUntil <= now) {
        hive.defrost5CooldownUntil = 0;
      }
    }
    if (this.nectarTreatCooldownUntil > 0 && this.nectarTreatCooldownUntil <= now) {
      this.nectarTreatCooldownUntil = 0;
    }
    for (const [id, t] of this.hiveBloomTimers.entries()) {
      if (t - dtSec <= 0) this.hiveBloomTimers.delete(id);
      else this.hiveBloomTimers.set(id, t - dtSec);
    }
    for (const [id, t] of this.hiveEquipDropCooldowns.entries()) {
      if (t - dtSec <= 0) this.hiveEquipDropCooldowns.delete(id);
      else this.hiveEquipDropCooldowns.set(id, t - dtSec);
    }
    for (const [id, t] of this.hiveLateranoRainCooldowns.entries()) {
      if (t - dtSec <= 0) this.hiveLateranoRainCooldowns.delete(id);
      else this.hiveLateranoRainCooldowns.set(id, t - dtSec);
    }

    // Periodic auto free draft refresh (every 60s up to 3 stored)
    this.freeRefreshTimerSec -= dtSec;
    if (this.freeRefreshTimerSec <= 0) {
      this.freeRefreshTimerSec += FREE_REFRESH_INTERVAL_SEC;
      const curFree = this.state.freeRefreshes ?? 0;
      if (curFree < MAX_STORED_FREE_REFRESHES) {
        this.state.freeRefreshes = curFree + 1;
      }
    }

    const unlockedTechSet = this.getUnlockedTechSet();
    const world = this.computeCurrentWorld();

    // Investor sub-covenant 30s interest tick
    if (world.maxInvestorTier >= 1) {
      this.investorTimerSec -= dtSec;
      if (this.investorTimerSec <= 0) {
        this.investorTimerSec += INVESTOR_INTERVAL_SEC;
        const rate =
          world.maxInvestorTier >= 3 ? 0.04 : world.maxInvestorTier === 2 ? 0.025 : 0.015;
        const cap =
          world.maxInvestorTier >= 3 ? 1200 : world.maxInvestorTier === 2 ? 450 : 150;
        const interest = Math.min(cap, Math.floor(this.state.currencies.honey * rate));
        if (interest > 0) {
          this.state.currencies.honey += interest;
          this.state.stats.totalHoneyEarned += interest;
          const line = `【投资人利息】资产复利结算：蜂蜜 +${interest}！`;
          this.pushLog('info', line, now);
          events.push({ type: 'PRTS_MESSAGE', severity: 'info', text: line });
        }
      }
    }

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
      const hiveMeta = hive ? world.hiveMeta[hive.id] : undefined;

      // 1. Frost physics & Ice Break
      const prevFrost = bee.frost;
      const netFrost = beeStats ? beeStats.netFrostPerSec : 0;

      if (bee.warmImmunitySec > 0) {
        bee.warmImmunitySec = Math.max(0, bee.warmImmunitySec - dtSec);
      }

      if (netFrost !== 0) {
        bee.frost = clamp(bee.frost + netFrost * dtSec, 0, FREEZE_THRESHOLD);
      }

      // v2.1 Morpheus Carlton Doll 90% frost transfer & 100-charge shatter-revive burst!
      const carltonRate = world.carltonFrostTransferByBee[bee.id] ?? 0;
      if (hive && carltonRate > 0) {
        bee.carltonCharge = (bee.carltonCharge ?? 0) + carltonRate * dtSec;
        if (bee.carltonCharge >= 100) {
          bee.carltonCharge = 0;
          const flower = bee.targetFlowerId ? flowerById.get(bee.targetFlowerId) ?? null : null;
          const baseY = computeTripYield({
            bee,
            hive,
            hiveBeeCount: world.computedHives[hive.id]?.beeCount ?? 1,
            beeStats,
            flower,
            flowerCount: this.state.flowers.length,
            unlockedTech: unlockedTechSet,
            hiveBloomActive: (this.hiveBloomTimers.get(hive.id) ?? 0) > 0,
            hiveMeta,
            mode: { kind: 'roll', rng: this.rng },
          });
          const honeyBonus = Math.max(50, Math.round(baseY.honey * CARLTON_REVIVE_YIELD_MULT));
          const iceBonus = baseY.iceHoney * CARLTON_REVIVE_YIELD_MULT;
          this.state.currencies.honey += honeyBonus;
          this.state.currencies.iceHoney += iceBonus;
          this.state.stats.totalHoneyEarned += honeyBonus;
          this.state.stats.totalIceHoneyEarned += iceBonus;

          for (const mate of this.state.bees) {
            if (mate.hiveId !== hive.id || mate.frost <= 0) continue;
            const wasFrozen = mate.frost >= FREEZE_THRESHOLD;
            mate.frost = Math.max(0, mate.frost - CARLTON_REVIVE_HIVE_THAW);
            if (wasFrozen && mate.frost < FREEZE_THRESHOLD) {
              mate.frozenDurationSec = 0;
              this.state.stats.totalThaws += 1;
            }
          }

          events.push({
            type: 'CARLTON_REVIVE',
            beeId: bee.id,
            hiveId: hive.id,
            honeyBonus,
            frostCleared: CARLTON_REVIVE_HIVE_THAW,
            line: CARLTON_REVIVE_LINE,
          });
          this.pushLog('celebrate', CARLTON_REVIVE_LINE, now);
        }
      }

      if (hive && hive.type === 'ice' && hiveMeta) {
        const isIndomitable = beeStats.effectiveSubTraits.includes('indomitable');

        // Kjerag (6) or Indomitable (3) Ice Break when hitting 100 frost!
        if (bee.frost >= FREEZE_THRESHOLD && (hiveMeta.coreTiers.kjerag >= 2 || (isIndomitable && hiveMeta.subTiers.indomitable >= 3))) {
          const isKjeragBreak = hiveMeta.coreTiers.kjerag >= 2;
          const flower = bee.targetFlowerId ? flowerById.get(bee.targetFlowerId) ?? null : null;
          const baseY = computeTripYield({
            bee,
            hive,
            hiveBeeCount: world.computedHives[hive.id]?.beeCount ?? 1,
            beeStats,
            flower,
            flowerCount: this.state.flowers.length,
            unlockedTech: unlockedTechSet,
            hiveBloomActive: (this.hiveBloomTimers.get(hive.id) ?? 0) > 0,
            hiveMeta,
            mode: { kind: 'roll', rng: this.rng },
          });
          const honeyGain = isKjeragBreak ? baseY.honey : baseY.honey * 2.0;
          const pollenGain = isKjeragBreak ? baseY.pollen : baseY.pollen * 2.0;
          const iceGain = isKjeragBreak ? baseY.iceHoney * 2.5 : baseY.iceHoney * 2.0;

          this.state.currencies.honey += honeyGain;
          this.state.currencies.pollen += pollenGain;
          this.state.currencies.iceHoney += iceGain;
          this.state.stats.totalHoneyEarned += honeyGain;
          this.state.stats.totalPollenEarned += pollenGain;
          this.state.stats.totalIceHoneyEarned += iceGain;
          this.state.stats.totalThaws += 1;

          const delta = -bee.frost;
          bee.frost = 0;
          bee.frozenDurationSec = 0;
          bee.warmImmunitySec = isKjeragBreak ? 6 : 4;

          const breakLine = isKjeragBreak ? KJERAG_ICE_BREAK_LINE : INDOMITABLE_ICE_BREAK_LINE;
          events.push({
            type: 'HARVEST',
            beeId: bee.id,
            hiveId: hive.id,
            flowerId: flower?.id ?? null,
            honey: honeyGain,
            pollen: pollenGain,
            iceHoney: iceGain,
            isCrit: baseY.isCrit,
          });
          events.push({
            type: 'BEE_WARMED',
            beeId: bee.id,
            frostDelta: delta,
            thawed: true,
            line: breakLine,
          });
          this.pushLog('celebrate', breakLine, now);
        } else if (prevFrost < 50 && bee.frost >= 50 && bee.frost < FREEZE_THRESHOLD) {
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
      if (!hive || !beeStats || !hiveMeta) continue;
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
      const hasteChargeMult =
        hiveMeta.subTiers.haste >= 3
          ? 1.75
          : hiveMeta.subTiers.haste === 2
            ? 1.4
            : hiveMeta.subTiers.haste === 1
              ? 1.2
              : 1.0;
      const stackGainMult = hiveMeta.feverActive && hiveMeta.feverTier >= 2 ? 2 : 1;

      let safetyGuard = 0;
      while (bee.tripProgress >= 1 && safetyGuard < 16) {
        safetyGuard += 1;
        bee.tripProgress -= 1;

        const targetFlower = bee.targetFlowerId ? flowerById.get(bee.targetFlowerId) ?? null : null;
        const hiveBloomActive = (this.hiveBloomTimers.get(hive.id) ?? 0) > 0;
        const agg = hiveMeta.beeEquipAgg[bee.id];

        const result = computeTripYield({
          bee,
          hive,
          hiveBeeCount,
          beeStats,
          flower: targetFlower,
          flowerCount: this.state.flowers.length,
          unlockedTech: unlockedTechSet,
          hiveBloomActive,
          hiveMeta,
          mode: { kind: 'roll', rng: this.rng },
        });

        let honey = result.honey;
        let pollen = result.pollen;
        let iceHoney = result.iceHoney;
        let rainbow = false;
        let radiantLaser = false;
        let ammoVolley = false;

        // Mastery sub-covenant overload
        if (beeStats.effectiveSubTraits.includes('mastery') && hiveMeta.subTiers.mastery >= 1) {
          const mTier = hiveMeta.subTiers.mastery;
          const gain = (mTier >= 3 ? 50 : mTier === 2 ? 35 : 25) * hasteChargeMult;
          bee.masteryCharge = (bee.masteryCharge ?? 0) + gain;
          if (bee.masteryCharge >= 100) {
            bee.masteryCharge -= 100;
            const mult = mTier >= 3 ? 3.2 : mTier === 2 ? 2.6 : 2.0;
            honey *= mult;
            pollen *= mult;
            iceHoney *= mult;
            if (mTier >= 3 && bee.slotIndex !== null) {
              const adjSlots = new Set(getCardinalNeighbors(bee.slotIndex));
              for (const other of this.state.bees) {
                if (
                  other.hiveId === hive.id &&
                  other.slotIndex !== null &&
                  adjSlots.has(other.slotIndex) &&
                  other.frost > 0
                ) {
                  other.frost = Math.max(0, other.frost - 15);
                }
              }
            }
          }
        }

        // Laterano (3/6) ammo volley & pollen rain
        if (beeStats.effectiveFactions.includes('laterano') && hiveMeta.coreTiers.laterano >= 1) {
          bee.ammoCharge = Math.min(4, (bee.ammoCharge ?? 0) + 1);
          if (hiveMeta.coreTiers.laterano >= 2) {
            for (const mate of this.state.bees) {
              if (
                mate.id !== bee.id &&
                mate.hiveId === hive.id &&
                world.computedBees[mate.id]?.effectiveFactions.includes('laterano')
              ) {
                mate.ammoCharge = Math.min(4, (mate.ammoCharge ?? 0) + 0.5);
              }
            }
          }
          if (bee.ammoCharge >= 3) {
            bee.ammoCharge -= 3;
            ammoVolley = true;
            pollen += result.pollen * 1.2;
            honey += result.honey * 0.4;
          }
          if (
            hiveMeta.coreTiers.laterano >= 2 &&
            (result.isCrit || ammoVolley) &&
            (this.hiveLateranoRainCooldowns.get(hive.id) ?? 0) <= 0
          ) {
            this.hiveLateranoRainCooldowns.set(hive.id, LATERANO_RAIN_COOLDOWN_SEC);
            ammoVolley = true;
            for (const mate of this.state.bees) {
              if (mate.hiveId !== hive.id || mate.frost >= FREEZE_THRESHOLD) continue;
              const ms = world.computedBees[mate.id];
              if (!ms || !Number.isFinite(ms.effectiveCycleSec)) continue;
              const rainPollen = ms.estPollenPerSec * ms.effectiveCycleSec * 0.5;
              const rainHoney = ms.estHoneyPerSec * ms.effectiveCycleSec * 0.2;
              this.state.currencies.pollen += rainPollen;
              this.state.currencies.honey += rainHoney;
              this.state.stats.totalPollenEarned += rainPollen;
              this.state.stats.totalHoneyEarned += rainHoney;
            }
          }
        }

        // Advanced Drink 5% double rainbow proc
        if (agg?.hasAdvancedDrink && this.rng() < 0.05) {
          honey *= 2;
          pollen *= 2;
          iceHoney *= 2;
          rainbow = true;
        }

        // Gravity Piano during FEVER TIME -> Rainbow Honey (+equal pollen & iceHoney!)
        if (agg?.hasGravityPiano && hiveMeta.feverActive) {
          rainbow = true;
          pollen += honey;
          iceHoney += honey;
        }

        // Kazimierz (6) Radiant Pursuit on crit (+35% next trip progress & +18% pollen)
        if (
          result.isCrit &&
          hiveMeta.coreTiers.kazimierz >= 2 &&
          beeStats.effectiveFactions.includes('kazimierz')
        ) {
          pollen += result.pollen * 0.18;
          bee.tripProgress = Math.min(0.95, bee.tripProgress + 0.35);
        }

        // Radiant Scope 50% laser double-strike on crit
        if (result.isCrit && agg?.hasRadiantScope && this.rng() < 0.5) {
          radiantLaser = true;
          honey += result.honey;
          pollen += result.pollen;
          iceHoney += result.iceHoney;
        }

        // Miracle sub-covenant proc
        if (beeStats.effectiveSubTraits.includes('miracle') && hiveMeta.subTiers.miracle >= 1) {
          const mTier = hiveMeta.subTiers.miracle;
          const mChance = mTier >= 3 ? 0.05 : mTier === 2 ? 0.03 : 0.015;
          if (this.rng() < mChance) {
            const subRoll = this.rng();
            if (mTier >= 3 && subRoll < 0.1) {
              this.state.currencies.skillPoints += 1;
              events.push({
                type: 'miracle_proc',
                beeId: bee.id,
                hiveId: hive.id,
                kind: 'skill_point',
                amount: 1,
                line: MIRACLE_SKILL_POINT_LINE,
              });
              this.pushLog('celebrate', MIRACLE_SKILL_POINT_LINE, now);
            } else if (mTier >= 2 && subRoll < 0.35 && this.getEquipInventory().length < MAX_EQUIP_INVENTORY) {
              const drop = createRandomBaseEquip(this.nextId('equip'), now, this.rng);
              this.getEquipInventory().push(drop);
              events.push({
                type: 'equip_drop',
                hiveId: hive.id,
                beeId: bee.id,
                instance: { ...drop },
                source: 'miracle',
                line: MIRACLE_EQUIP_LINE,
              });
              events.push({
                type: 'miracle_proc',
                beeId: bee.id,
                hiveId: hive.id,
                kind: 'equip_drop',
                amount: 1,
                line: MIRACLE_EQUIP_LINE,
              });
              this.pushLog('celebrate', MIRACLE_EQUIP_LINE, now);
            } else {
              const bonusHoney = Math.max(25, Math.round(result.honey * 10));
              honey += bonusHoney;
              rainbow = true;
              events.push({
                type: 'miracle_proc',
                beeId: bee.id,
                hiveId: hive.id,
                kind: 'rainbow_honey',
                amount: bonusHoney,
                line: MIRACLE_HONEY_LINE,
              });
              this.pushLog('celebrate', MIRACLE_HONEY_LINE, now);
            }
          }
        }

        // Arcane sub-covenant pollen alchemy
        if (beeStats.effectiveSubTraits.includes('arcane') && hiveMeta.subTiers.arcane >= 1) {
          const aTier = hiveMeta.subTiers.arcane;
          const threshold = aTier >= 3 ? 12 : aTier === 2 ? 16 : 20;
          const acc = (this.arcanePollenAccByBee.get(bee.id) ?? 0) + pollen;
          const procs = Math.floor(acc / threshold);
          this.arcanePollenAccByBee.set(bee.id, acc - procs * threshold);
          if (procs > 0) {
            honey += procs * (aTier >= 3 ? 85 : aTier === 2 ? 55 : 35);
            if (aTier >= 3 && hive.type === 'ice') {
              iceHoney += procs * 3;
            }
          }
        }

        // Commit currencies & stats
        this.state.currencies.honey += honey;
        this.state.currencies.pollen += pollen;
        this.state.currencies.iceHoney += iceHoney;

        this.state.stats.totalHoneyEarned += honey;
        this.state.stats.totalPollenEarned += pollen;
        this.state.stats.totalIceHoneyEarned += iceHoney;
        this.state.stats.totalHarvests += 1;
        if (result.isCrit) {
          this.state.stats.totalCrits += 1;
        }
        bee.harvestCount += 1;

        // Assault stacks & Accel Hammer momentum
        if (beeStats.effectiveSubTraits.includes('assault') && hiveMeta.subTiers.assault >= 1) {
          const maxA =
            hiveMeta.subTiers.assault >= 3 ? 20 : hiveMeta.subTiers.assault === 2 ? 15 : 10;
          bee.assaultStacks = Math.min(maxA, (bee.assaultStacks ?? 0) + 1);
        }
        if (agg?.hasAccelHammer) {
          bee.hammerMomentum = Math.min(10, (bee.hammerMomentum ?? 0) + 1);
        }

        events.push({
          type: 'HARVEST',
          beeId: bee.id,
          hiveId: hive.id,
          flowerId: targetFlower ? targetFlower.id : null,
          honey,
          pollen,
          iceHoney,
          isCrit: result.isCrit,
          ...(rainbow ? { rainbow: true } : {}),
          ...(radiantLaser ? { radiantLaser: true } : {}),
          ...(ammoVolley ? { ammoVolley: true } : {}),
        });

        // Assist bee + Osmanthus flower: triggers whole-hive +10% fragrant harvest bloom!
        if (bee.type === 'assist' && targetFlower?.type === 'osmanthus') {
          this.hiveBloomTimers.set(hive.id, OSMANTHUS_ASSIST_BLOOM_SEC);
        }

        // Yan (3/6) covenant stacks on harvest
        if (beeStats.effectiveFactions.includes('yan') && hiveMeta.coreTiers.yan >= 1) {
          const baseStack = hiveMeta.coreTiers.yan >= 2 ? 2 : 1;
          this.addCovenantStack(hive, 'yan', baseStack * stackGainMult, events, bee.id);
        }

        // Swift v2.0 upgrade: every 3 completed harvests adds +1 Covenant Stack to random neighbor's primary faction!
        if (
          bee.type === 'swift' &&
          bee.slotIndex !== null &&
          bee.harvestCount % SWIFT_STACK_HARVEST_INTERVAL === 0
        ) {
          const neighborSlots = hiveStats?.swiftTier3Active
            ? getEightNeighbors(bee.slotIndex)
            : getCardinalNeighbors(bee.slotIndex);
          const adjBees = this.state.bees.filter(
            (other) =>
              other.hiveId === hive.id &&
              other.slotIndex !== null &&
              neighborSlots.includes(other.slotIndex),
          );
          if (adjBees.length > 0) {
            const target = pickFrom(adjBees, this.rng);
            this.addCovenantStack(hive, target.faction, 1 * stackGainMult, events, bee.id);
          }
        }

        // Advanced Emblem 25% chance to add +1 stack to targetFaction
        if (agg && agg.advancedEmblemFactions.length > 0) {
          for (const tf of agg.advancedEmblemFactions) {
            if (this.rng() < 0.25) {
              this.addCovenantStack(hive, tf, 1 * stackGainMult, events, bee.id);
            }
          }
        }

        // Victoria (6) & Farsight Sub-Covenant Equipment Drops
        const canDropEquip =
          this.getEquipInventory().length < MAX_EQUIP_INVENTORY &&
          (this.hiveEquipDropCooldowns.get(hive.id) ?? 0) <= 0;
        if (canDropEquip) {
          let dropChance = 0;
          if (hiveMeta.coreTiers.victoria >= 2 && beeStats.effectiveFactions.includes('victoria')) {
            dropChance += Math.min(0.1, 0.04 + hiveMeta.e2VictoriaCount * 0.01);
          }
          if (hiveMeta.subTiers.farsight >= 1) {
            dropChance +=
              hiveMeta.subTiers.farsight >= 3
                ? 0.032
                : hiveMeta.subTiers.farsight === 2
                  ? 0.018
                  : 0.008;
          }
          if (dropChance > 0 && this.rng() < dropChance) {
            const drop = createRandomBaseEquip(this.nextId('equip'), now, this.rng);
            this.getEquipInventory().push(drop);
            this.hiveEquipDropCooldowns.set(hive.id, EQUIP_DROP_HIVE_COOLDOWN_SEC);
            events.push({
              type: 'equip_drop',
              hiveId: hive.id,
              beeId: bee.id,
              instance: { ...drop },
              source: 'harvest',
              line: VICTORIA_EQUIP_DROP_LINE,
            });
            this.pushLog('celebrate', VICTORIA_EQUIP_DROP_LINE, now);
          }
        }

        // Ave Mujica FEVER charging & automatic explosion at 100
        if (!hiveMeta.feverActive && hive.feverActiveUntil <= now) {
          const isAveBee = beeStats.effectiveFactions.includes('avemujica');
          const aveTier = hiveMeta.coreTiers.avemujica;
          let feverGain = 0;
          if (isAveBee && aveTier >= 1) {
            feverGain += 6 + getEffectiveStacks(hive.covenantStacks?.avemujica) * 0.15;
          }
          feverGain += beeStats.equipBonuses.feverChargeBonus;
          if (bee.aveMujicaMember === 'amoris' && result.isCrit) {
            feverGain += 4;
          }
          if (feverGain > 0) {
            const oblivMult = hiveMeta.hasOblivionis ? 1.2 : 1.0;
            hive.fever = Math.min(FEVER_MAX, (hive.fever ?? 0) + feverGain * oblivMult * hasteChargeMult);
            if (hive.fever >= FEVER_MAX && aveTier >= 1) {
              this.triggerHiveFeverInternal(hive, aveTier as 1 | 2, now, events);
              hiveMeta.feverActive = true;
              hiveMeta.feverTier = aveTier as 1 | 2;
            }
          }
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
            const target = pickFrom(coldMates, this.rng);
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

    // 3. v2.1 Ice Hive 10s Auto Thermal Defrost-5 Valve & Desktop Nectar Treat Nibbles
    for (const hive of this.state.hives) {
      if (hive.type !== 'ice') {
        hive.autoDefrostTimer = 0;
        continue;
      }
      hive.autoDefrostTimer = (hive.autoDefrostTimer ?? 0) + dtSec;
      if (hive.autoDefrostTimer >= AUTO_DEFROST_INTERVAL_SEC) {
        hive.autoDefrostTimer -= AUTO_DEFROST_INTERVAL_SEC;
        this.applyDefrost5ToHive(
          hive,
          AUTO_DEFROST_MAX_BEES,
          AUTO_DEFROST_REDUCTION,
          AUTO_DEFROST_IMMUNITY_SEC,
          true,
          now,
          events,
        );
      }
    }

    if (this.nectarTreat !== null) {
      if (now >= this.nectarTreat.expiresAt) {
        this.nectarTreat = null;
      } else if (this.nectarTreat.nibbles < NECTAR_TREAT_MAX_NIBBLES) {
        this.nextTreatNibbleSec -= dtSec;
        if (this.nextTreatNibbleSec <= 0) {
          this.nextTreatNibbleSec += NECTAR_TREAT_NIBBLE_INTERVAL_SEC;
          const hasActiveBee = this.state.bees.some(
            (b) => b.hiveId !== null && b.frost < FREEZE_THRESHOLD,
          );
          if (hasActiveBee) {
            this.nectarTreat.nibbles += 1;
            const nibbleHoney = Math.max(4, Math.round(world.rates.honeyPerSec * 0.55));
            this.state.currencies.honey += nibbleHoney;
            this.state.currencies.pollen += NECTAR_TREAT_NIBBLE_POLLEN;
            this.state.stats.totalHoneyEarned += nibbleHoney;
            this.state.stats.totalPollenEarned += NECTAR_TREAT_NIBBLE_POLLEN;
          }
        }
      }
    }

    // 4. Aegir (6) 12s Synchronized Tidal Wave Harvest
    for (const hive of this.state.hives) {
      const hiveMeta = world.hiveMeta[hive.id];
      if (!hiveMeta || hiveMeta.coreTiers.aegir < 2) {
        hive.aegirWaveTimer = 0;
        continue;
      }
      if (!hive.aegirWaveTimer || hive.aegirWaveTimer <= 0) {
        hive.aegirWaveTimer = AEGIR_WAVE_INTERVAL_SEC;
      }
      hive.aegirWaveTimer -= dtSec;
      if (hive.aegirWaveTimer <= 0) {
        hive.aegirWaveTimer = AEGIR_WAVE_INTERVAL_SEC;
        const aegirBees = this.state.bees.filter(
          (b) =>
            b.hiveId === hive.id &&
            b.frost < FREEZE_THRESHOLD &&
            world.computedBees[b.id]?.effectiveFactions.includes('aegir'),
        );
        if (aegirBees.length > 0) {
          let totalH = 0;
          let totalP = 0;
          let totalI = 0;
          const beeIds: string[] = [];
          const hiveBeeCount = world.computedHives[hive.id]?.beeCount ?? aegirBees.length;
          for (const ab of aegirBees) {
            const bs = world.computedBees[ab.id];
            const fl = ab.targetFlowerId ? flowerById.get(ab.targetFlowerId) ?? null : null;
            const y = computeTripYield({
              bee: ab,
              hive,
              hiveBeeCount,
              beeStats: bs,
              flower: fl,
              flowerCount: this.state.flowers.length,
              unlockedTech: unlockedTechSet,
              hiveBloomActive: (this.hiveBloomTimers.get(hive.id) ?? 0) > 0,
              hiveMeta,
              mode: { kind: 'roll', rng: this.rng },
            });
            totalH += y.honey * AEGIR_WAVE_YIELD_MULT;
            totalP += y.pollen * AEGIR_WAVE_YIELD_MULT;
            totalI += y.iceHoney * AEGIR_WAVE_YIELD_MULT;
            beeIds.push(ab.id);
          }
          this.state.currencies.honey += totalH;
          this.state.currencies.pollen += totalP;
          this.state.currencies.iceHoney += totalI;
          this.state.stats.totalHoneyEarned += totalH;
          this.state.stats.totalPollenEarned += totalP;
          this.state.stats.totalIceHoneyEarned += totalI;
          events.push({
            type: 'aegir_wave',
            hiveId: hive.id,
            beeIds,
            totalHoney: totalH,
            totalPollen: totalP,
            totalIceHoney: totalI,
          });
          this.pushLog('celebrate', AEGIR_WAVE_LINE, now);
        }
      }
    }

    // 4. Closure's Honey Airdrop lifecycle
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

    // 5. Soulsborne Crisis Lifecycle (Bonfire decay, Dark Spirit Invader, Lost Souls Orb)
    const souls = this.getSoulsState();
    if (souls.bonfireLitUntil > 0 && souls.bonfireLitUntil <= now) {
      souls.bonfireLitUntil = 0;
    }
    if (souls.estusHasteUntil > 0 && souls.estusHasteUntil <= now) {
      souls.estusHasteUntil = 0;
    }
    if (souls.estusCooldownUntil > 0 && souls.estusCooldownUntil <= now) {
      souls.estusCooldownUntil = 0;
    }

    if (souls.difficulty === 'souls') {
      const prevFuel = souls.bonfireFuel;
      if (souls.bonfireFuel > 0) {
        souls.bonfireFuel = Math.max(0, souls.bonfireFuel - BONFIRE_DECAY_PER_SEC * dtSec);
        if (
          prevFuel >= BONFIRE_WARM_THRESHOLD &&
          souls.bonfireFuel < BONFIRE_WARM_THRESHOLD &&
          souls.bonfireFuel > 0
        ) {
          this.pushLog('warn', BONFIRE_LOW_LINE, now);
          events.push({ type: 'PRTS_MESSAGE', severity: 'warn', text: BONFIRE_LOW_LINE });
        } else if (prevFuel > 0 && souls.bonfireFuel <= 0) {
          this.pushLog('alert', BONFIRE_OUT_LINE, now);
          events.push({ type: 'PRTS_MESSAGE', severity: 'alert', text: BONFIRE_OUT_LINE });
        }
      }

      if (souls.invader === null) {
        if (now >= souls.nextInvaderAt && this.state.hives.length > 0) {
          const targetHive = pickFrom(this.state.hives, this.rng);
          const maxHp = INVADER_BASE_HP + souls.ngPlusLevel * INVADER_HP_PER_NG;
          const title = pickFrom(INVADER_TITLES, this.rng);
          const invader: InvaderEntity = {
            id: this.nextId('invader'),
            title,
            hp: maxHp,
            maxHp,
            pos: clampPos({
              x: targetHive.pos.x + (this.rng() * 0.14 - 0.07),
              y: Math.max(0.14, targetHive.pos.y - 0.12),
            }),
            targetHiveId: targetHive.id,
            spawnedAt: now,
            expiresAt: now + INVADER_LIFETIME_SEC * 1000,
            lastParryAt: 0,
          };
          souls.invader = invader;
          const line = `${title}已入侵！25 秒内速点桌面弹反！`;
          events.push({
            type: 'INVADER_SPAWN',
            invader: { ...invader, pos: { ...invader.pos } },
            line,
          });
          this.pushLog('alert', line, now);
        }
      } else if (now >= souls.invader.expiresAt) {
        const stealable = Math.max(0, this.state.currencies.honey - LOST_SOULS_MIN_KEEP_HONEY);
        const honeyLost = Math.min(
          stealable,
          Math.round(this.state.currencies.honey * LOST_SOULS_STEAL_RATIO),
        );
        if (souls.lostSouls !== null) {
          souls.totalSoulsLost += souls.lostSouls.honeyAmount;
        }
        this.state.currencies.honey = Math.max(0, this.state.currencies.honey - honeyLost);
        const orb: LostSoulsOrb = {
          id: this.nextId('souls'),
          honeyAmount: honeyLost,
          pos: clampPos(souls.invader.pos),
          createdAt: now,
          expiresAt: now + LOST_SOULS_LIFETIME_SEC * 1000,
        };
        souls.lostSouls = orb;
        souls.invader = null;
        souls.nextInvaderAt = this.rollNextInvaderAt(now);
        events.push({
          type: 'HONEY_LOST',
          honeyLost,
          orb: { ...orb, pos: { ...orb.pos } },
          line: HONEY_LOST_LINE,
        });
        this.pushLog('alert', `${HONEY_LOST_LINE}（失落 ${honeyLost} 蜂蜜）`, now);
      }
    }

    if (souls.lostSouls !== null && now >= souls.lostSouls.expiresAt) {
      souls.totalSoulsLost += souls.lostSouls.honeyAmount;
      const lostAmt = souls.lostSouls.honeyAmount;
      souls.lostSouls = null;
      this.pushLog('warn', `失落蜜魂（${lostAmt} 蜂蜜）未能及时拾回，已消散于传火之风中……`, now);
    }

    // 6. Ambient PRTS, Ave Mujica & Soulsborne ground message bubbles
    this.nextChatterSec -= dtSec;
    if (this.nextChatterSec <= 0) {
      this.nextChatterSec = 50 + this.rng() * 30;
      if (this.state.settings.showSpeechBubbles) {
        const deployed = this.state.bees.filter((b) => b.hiveId !== null && b.frost < 50);
        const speaker = deployed.length > 0 ? pickFrom(deployed, this.rng) : undefined;
        let line: string;
        if (souls.difficulty === 'souls' && this.rng() < 0.5) {
          line = pickLine(SOULS_GROUND_MESSAGES, this.rng);
        } else if (speaker?.aveMujicaMember) {
          line = pickLine(AVE_MUJICA_CHATTER[speaker.aveMujicaMember], this.rng);
        } else {
          line = pickLine(AMBIENT_CHATTER_LINES, this.rng);
        }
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
    const world = this.computeCurrentWorld();
    const hiveRate =
      bee.hiveId && world.computedHives[bee.hiveId]
        ? world.computedHives[bee.hiveId].estHoneyPerSec
        : world.rates.honeyPerSec;
    const honeyBonus = Math.max(3, Math.round(hiveRate * 1.5));

    this.state.currencies.honey += honeyBonus;
    this.state.stats.totalHoneyEarned += honeyBonus;
    bee.petCount += 1;
    this.state.stats.totalPets += 1;

    let line = bee.aveMujicaMember
      ? pickLine(AVE_MUJICA_CHATTER[bee.aveMujicaMember], this.rng)
      : pickLine(PET_LINES_BY_TYPE[bee.type], this.rng);
    if (
      !bee.aveMujicaMember &&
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

  private placeNewBeeInPreferredHive(
    bee: BeeEntity,
    targetHiveId: string | undefined,
    targetSlot: number | undefined,
    now: number,
    events: GameEvent[],
  ): void {
    const preferredHiveId = targetHiveId ?? this.state.selectedHiveId;
    if (!preferredHiveId || !this.state.hives.some((h) => h.id === preferredHiveId)) {
      return;
    }

    let slot: number | null = null;
    if (
      targetSlot !== undefined &&
      isValidSlot(targetSlot) &&
      !this.findBeeAtSlot(preferredHiveId, targetSlot)
    ) {
      slot = targetSlot;
    } else {
      slot = this.findFirstEmptySlot(preferredHiveId);
    }

    if (slot === null) return;

    const wasSwiftTier3 = this.countSwiftInHive(preferredHiveId) >= 3;
    bee.hiveId = preferredHiveId;
    bee.slotIndex = slot;
    bee.tripProgress = this.rng() * 0.15;
    if (this.state.flowers.length > 0) {
      const hive = this.state.hives.find((h) => h.id === preferredHiveId)!;
      bee.targetFlowerId = pickWeightedFlower(bee, hive, this.state.flowers, this.rng)?.id ?? null;
    }
    if (bee.type === 'swift') {
      this.maybeAnnounceSwiftTier3(preferredHiveId, wasSwiftTier3, now, events);
    }
  }

  dispatch(action: GameAction, now?: number): ActionResult {
    if (now !== undefined) {
      this.currentNow = now;
    }
    const ts = this.currentNow;
    const events: GameEvent[] = [];
    const fail = (error: string): ActionResult => ({
      ok: false,
      error,
      snapshot: this.getSnapshot(),
      events,
    });

    const unlockedTechSet = this.getUnlockedTechSet();
    const world = this.computeCurrentWorld();
    const souls = this.getSoulsState();
    const pricing = computeShopPricing(
      this.state.bees,
      this.state.hives.length,
      this.state.stats.skillPointsBoughtHoney,
      this.state.stats.skillPointsBoughtIce,
      unlockedTechSet,
      {
        cratePullCount: this.state.cratePullCount ?? 0,
        maxFarsightTier: world.maxFarsightTier,
        maxInvestorTier: world.maxInvestorTier,
        difficulty: souls.difficulty,
        ngPlusLevel: souls.ngPlusLevel,
        totalHoneyPerSec: world.rates.honeyPerSec,
      },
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
            this.pushLog('celebrate', FIRST_SKILL_POINT_LINE, ts);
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
          this.pushLog('celebrate', line, ts);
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

        spendCost(this.state.currencies, cost);

        const newBee: BeeEntity = {
          id: this.nextId('bee'),
          type: action.beeType,
          elite: 0,
          faction: 'rhodes',
          subTrait: null,
          equipIds: [],
          masteryCharge: 0,
          assaultStacks: 0,
          ammoCharge: 0,
          hammerMomentum: 0,
          carltonCharge: 0,
          hiveId: null,
          slotIndex: null,
          frost: 0,
          warmImmunitySec: 0,
          frozenDurationSec: 0,
          tripProgress: 0,
          targetFlowerId: null,
          harvestCount: 0,
          petCount: 0,
        };
        this.state.bees.push(newBee);
        this.placeNewBeeInPreferredHive(newBee, action.targetHiveId, action.targetSlot, ts, events);

        const msg =
          newBee.hiveId !== null
            ? `已招募「${entry.name}」并部署至蜂箱格位 #${newBee.slotIndex! + 1}！`
            : `已招募「${entry.name}」，当前蜂箱已满，已转入待命蜂仓。`;
        this.pushLog('info', msg, ts);

        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      // ============================================================
      // v2.0 Shop Draft Recruitment
      // ============================================================
      case 'REFRESH_DRAFT': {
        const free = this.state.freeRefreshes ?? 0;
        if (free > 0) {
          this.state.freeRefreshes = free - 1;
        } else {
          const cost = { honey: pricing.draftRefreshCostHoney };
          if (!canAfford(this.state.currencies, cost)) {
            return fail(getMissingResourceError(this.state.currencies, cost));
          }
          spendCost(this.state.currencies, cost);
        }
        this.state.draftLocked = false;
        this.state.draftRefreshCount = (this.state.draftRefreshCount ?? 0) + 1;
        this.state.draftOffers = this.generateDraftBatch();
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'TOGGLE_LOCK_DRAFT': {
        this.state.draftLocked = !this.state.draftLocked;
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'BUY_DRAFT_BEE': {
        const offers = this.state.draftOffers ?? [];
        const offer = offers.find((o) => o.id === action.offerId);
        if (!offer) return fail('未找到指定卫戍招募干员');
        if (offer.purchased) return fail('该招募名额已被购入');

        const cost = { honey: offer.costHoney };
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }

        spendCost(this.state.currencies, cost);
        offer.purchased = true;
        this.state.stats.totalDraftPurchases += 1;

        const newBee: BeeEntity = {
          id: this.nextId('bee'),
          type: offer.beeType,
          elite: 0,
          faction: offer.faction,
          subTrait: offer.subTrait,
          aveMujicaMember: offer.aveMujicaMember,
          equipIds: [],
          masteryCharge: 0,
          assaultStacks: 0,
          ammoCharge: 0,
          hammerMomentum: 0,
          carltonCharge: 0,
          hiveId: null,
          slotIndex: null,
          frost: 0,
          warmImmunitySec: 0,
          frozenDurationSec: 0,
          tripProgress: 0,
          targetFlowerId: null,
          harvestCount: 0,
          petCount: 0,
        };
        this.state.bees.push(newBee);
        this.placeNewBeeInPreferredHive(newBee, action.targetHiveId, undefined, ts, events);

        const msg = offer.aveMujicaMember
          ? `【联动招募】「${offer.title}」加入蜂群！${GAME_CATALOG.aveMujicaMembers[offer.aveMujicaMember].quote}`
          : `已征召「${offer.title}」${newBee.hiveId ? `并部署至格位 #${newBee.slotIndex! + 1}` : '（已转入待命蜂仓）'}！`;
        this.pushLog(offer.aveMujicaMember ? 'celebrate' : 'info', msg, ts);

        // If all offers bought and pool not locked, auto-deal next batch for smooth UX
        if (!this.state.draftLocked && offers.every((o) => o.purchased)) {
          this.state.draftOffers = this.generateDraftBatch();
        }

        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      // ============================================================
      // v2.0 Equipment Crates, Equip/Unequip, Merge & Dismantle
      // ============================================================
      case 'OPEN_EQUIP_CRATE': {
        if (!unlockedTechSet.has('equip_workshop')) {
          return fail('需先在协议研发解锁「维多利亚锻造工坊」');
        }
        if (this.state.pendingEquipChoices && this.state.pendingEquipChoices.length > 0) {
          return fail('请先从当前三选一补给箱中选取一件装备');
        }
        if (this.getEquipInventory().length >= MAX_EQUIP_INVENTORY) {
          return fail(`装备仓库已满（上限 ${MAX_EQUIP_INVENTORY} 件），请先合成或拆解多余装备`);
        }
        const cost = pricing.equipCrateCosts[action.tier];
        if (!cost) return fail('未知补给箱档位');
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }

        spendCost(this.state.currencies, cost);
        this.state.cratePullCount = (this.state.cratePullCount ?? 0) + 1;
        this.state.stats.totalCratesOpened += 1;
        this.state.pendingEquipChoices = rollEquipCrateChoices(
          action.tier,
          (p) => this.nextId(p),
          ts,
          this.rng,
        );
        this.pushLog(
          'info',
          `已开启「${action.tier === 'premium' ? '精工泰拉特供箱' : '标准维多利亚补给箱'}」，请三选一挑选装备！`,
          ts,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'PICK_EQUIP_CHOICE': {
        const choices = this.state.pendingEquipChoices;
        if (!choices || choices.length === 0) {
          return fail('当前没有待选取的装备补给箱');
        }
        if (
          !Number.isInteger(action.choiceIndex) ||
          action.choiceIndex < 0 ||
          action.choiceIndex >= choices.length
        ) {
          return fail('无效的装备选择索引');
        }
        const picked = choices[action.choiceIndex];
        this.getEquipInventory().push(picked);
        this.state.pendingEquipChoices = null;

        const name = GAME_CATALOG.equips[picked.itemId].name;
        events.push({
          type: 'equip_drop',
          instance: { ...picked },
          source: 'crate',
          line: `已签收装备「${name}」！`,
        });
        this.pushLog('celebrate', `补给箱三选一完成：获得「${name}」！`, ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'EQUIP_ITEM': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        const inv = this.getEquipInventory();
        const instIdx = inv.findIndex((e) => e.id === action.itemId);
        if (instIdx === -1) return fail('装备仓库中未找到该装备实例');
        const inst = inv[instIdx];

        const owner = this.state.bees.find((b) => b.equipIds.includes(inst.id));
        if (owner) {
          return fail(
            owner.id === bee.id
              ? '该装备已穿戴在此蜜蜂身上'
              : '该装备已由其他蜜蜂穿戴，请先卸下',
          );
        }

        const cat = GAME_CATALOG.equips[inst.itemId];
        if (cat.isConsumable) {
          // Consume immediately and apply effect!
          inv.splice(instIdx, 1);

          const targetHive =
            (bee.hiveId ? this.state.hives.find((h) => h.id === bee.hiveId) : null) ??
            (this.state.selectedHiveId
              ? this.state.hives.find((h) => h.id === this.state.selectedHiveId)
              : null) ??
            this.state.hives[0] ??
            null;

          if (inst.itemId === 'covenant_coin') {
            const honeyGain = Math.max(120, Math.round(world.rates.honeyPerSec * 45));
            this.state.currencies.honey += honeyGain;
            this.state.stats.totalHoneyEarned += honeyGain;
            this.state.freeRefreshes = (this.state.freeRefreshes ?? 0) + 2;
            const line = `使用「盟约之币」：获得蜂蜜 +${honeyGain} 与 +2 次免费刷牌！`;
            this.pushLog('celebrate', line, ts);
            events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line, beeId: bee.id });
          } else if (inst.itemId === 'dog_tag') {
            const stackDelta = inst.tier === 'advanced' ? 6 : 3;
            const targetFaction: CoreCovenantId = inst.targetFaction ?? bee.faction;
            if (targetHive) {
              this.addCovenantStack(targetHive, targetFaction, stackDelta, events, bee.id);
              const line = `使用「随身身份牌」：为「${GAME_CATALOG.factions[targetFaction].name}」增加 +${stackDelta} 盟约叠层！`;
              this.pushLog('celebrate', line, ts);
              events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line, beeId: bee.id });
            }
          } else if (inst.itemId === 'cucumber_mortis') {
            if (targetHive) {
              // Melt all bees' frost in hive to 0
              for (const b of this.state.bees) {
                if (b.hiveId !== targetHive.id) continue;
                const wasFrozen = b.frost >= FREEZE_THRESHOLD;
                b.frost = 0;
                b.frozenDurationSec = 0;
                if (wasFrozen) this.state.stats.totalThaws += 1;
              }
              // +60 FEVER
              targetHive.fever = Math.min(FEVER_MAX, (targetHive.fever ?? 0) + 60);
              const aveTier = world.hiveMeta[targetHive.id]?.coreTiers.avemujica ?? 0;
              if (targetHive.fever >= FEVER_MAX && aveTier >= 1 && targetHive.feverActiveUntil <= ts) {
                this.triggerHiveFeverInternal(targetHive, aveTier as 1 | 2, ts, events);
              }
            }
            // Drop 1 random base equip
            const drop = createRandomBaseEquip(this.nextId('equip'), ts, this.rng);
            inv.push(drop);
            events.push({
              type: 'equip_drop',
              hiveId: targetHive?.id,
              beeId: bee.id,
              instance: { ...drop },
              source: 'consumable',
              line: CUCUMBER_MORTIS_LINE,
            });
            this.pushLog('celebrate', CUCUMBER_MORTIS_LINE, ts);
          }

          return { ok: true, snapshot: this.getSnapshot(), events };
        }

        // Standard wearable equip -> check elite slot capacity
        const maxSlots = getMaxEquipSlots(bee.elite);
        if (bee.equipIds.length >= maxSlots) {
          return fail(
            `该蜜蜂装备槽位已满（当前 E${bee.elite} 上限 ${maxSlots} 格，精英化可解锁更多槽位）`,
          );
        }
        bee.equipIds.push(inst.id);
        this.pushLog(
          'info',
          `已为「${GAME_CATALOG.bees[bee.type].name}」装备「${cat.name}」。`,
          ts,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'UNEQUIP_ITEM': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        const idx = bee.equipIds.indexOf(action.itemId);
        if (idx === -1) return fail('该蜜蜂未穿戴此装备');
        bee.equipIds.splice(idx, 1);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'MERGE_EQUIP': {
        if (action.itemIdA === action.itemIdB) {
          return fail('不能将同一件装备与自身合成');
        }
        const inv = this.getEquipInventory();
        const instA = inv.find((e) => e.id === action.itemIdA);
        const instB = inv.find((e) => e.id === action.itemIdB);
        if (!instA || !instB) return fail('合成所需的装备实例不存在');

        const spec = resolveMergeResult(instA, instB);
        if (!spec) {
          return fail('这两件装备无法合成（需 2 件相同基础装，或符合 5 大神话配方）');
        }

        // Auto-unequip from any bees carrying ingredients
        for (const bee of this.state.bees) {
          bee.equipIds = bee.equipIds.filter((id) => id !== instA.id && id !== instB.id);
        }

        // Remove both inputs & add forged result
        this.state.equipInventory = inv.filter((e) => e.id !== instA.id && e.id !== instB.id);
        const result: EquipInstance = {
          id: this.nextId('equip'),
          itemId: spec.itemId,
          tier: spec.tier,
          ...(spec.targetFaction ? { targetFaction: spec.targetFaction } : {}),
          acquiredAt: ts,
        };
        this.state.equipInventory.push(result);
        this.state.stats.totalEquipMerges += 1;

        const name = GAME_CATALOG.equips[result.itemId].name;
        const line =
          result.tier === 'combo'
            ? `神话锻造成功！「${name}」已就绪，准备在桌面上演狂潮！`
            : `装备升阶成功！获得进阶「${name}」！`;
        events.push({ type: 'equip_merge', result: { ...result }, line });
        this.pushLog('celebrate', line, ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'DISMANTLE_EQUIP': {
        const inv = this.getEquipInventory();
        const idx = inv.findIndex((e) => e.id === action.itemId);
        if (idx === -1) return fail('未找到指定装备实例');
        const [removed] = inv.splice(idx, 1);

        for (const bee of this.state.bees) {
          const eIdx = bee.equipIds.indexOf(removed.id);
          if (eIdx !== -1) bee.equipIds.splice(eIdx, 1);
        }

        const honeyRefund = getDismantleHoney(removed);
        this.state.currencies.honey += honeyRefund;
        this.pushLog(
          'info',
          `已拆解「${GAME_CATALOG.equips[removed.itemId].name}」，回收 ${honeyRefund} 蜂蜜。`,
          ts,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'TRIGGER_FEVER': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        const hiveMeta = world.hiveMeta[hive.id];
        if (!hiveMeta || hiveMeta.coreTiers.avemujica < 1) {
          return fail('需至少激活 (2) 颂乐人偶盟约方可开启 FEVER 演出');
        }
        if (hiveMeta.feverActive) {
          return fail('该蜂箱正处于 FEVER TIME 演出中');
        }
        if ((hive.fever ?? 0) < FEVER_MANUAL_MIN) {
          return fail(`FEVER 充能不足（需达到 ${FEVER_MANUAL_MIN} 方可提前引爆）`);
        }
        this.triggerHiveFeverInternal(hive, hiveMeta.coreTiers.avemujica as 1 | 2, ts, events);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      // ============================================================
      // v1.0 Actions (updated for v2.0 entities & tech gifts)
      // ============================================================
      case 'DISMISS_BEE': {
        const idx = this.state.bees.findIndex((b) => b.id === action.beeId);
        if (idx === -1) return fail('未找到指定蜜蜂干员');
        if (this.state.bees.length <= 1) {
          return fail('至少需要保留 1 只蜜蜂干员维持蜂群运转');
        }
        const bee = this.state.bees[idx];
        const countOfType = this.state.bees.filter((b) => b.type === bee.type).length;
        const refundMult = getEarlyBeePriceMult(this.state.bees.length, pricing.difficultyPriceMult);
        const refund = getBeeDismissRefund(bee.type, countOfType, refundMult);
        // Equipped items remain safely in master equipInventory!
        this.state.bees.splice(idx, 1);
        this.state.currencies.honey += refund;
        this.pushLog(
          'info',
          `「${GAME_CATALOG.bees[bee.type].name}」已退役遣返（穿戴装备已自动退回仓库），返还 ${refund} 蜂蜜。`,
          ts,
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
          covenantStacks: {},
          fever: 0,
          feverActiveUntil: 0,
          aegirWaveTimer: 0,
          autoDefrostTimer: 0,
          defrost5CooldownUntil: 0,
        };
        this.state.hives.push(newHive);
        this.state.selectedHiveId = newHive.id;

        const line = getHiveBuiltLine(action.hiveType, this.state.hives.length);
        this.pushLog('celebrate', line, ts);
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
        this.pushLog('celebrate', line, ts);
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
        if (!canAfford(this.state.currencies, pricing.warmerCost)) {
          return fail(getMissingResourceError(this.state.currencies, pricing.warmerCost));
        }

        spendCost(this.state.currencies, pricing.warmerCost);
        hive.hasWarmer = true;
        hive.warmerOn = true;
        const line = `「${hive.name}」已加装源石暖炉并启动！寒速 -65%，热能脉冲就绪！`;
        this.pushLog('celebrate', line, ts);
        events.push({ type: 'PRTS_MESSAGE', severity: 'celebrate', text: line });
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'PLANT_FLOWER': {
        if (this.state.flowers.length >= MAX_FLOWERS) {
          return fail(`桌面花卉已达上限（${MAX_FLOWERS} 株），可先移除旧花再换种`);
        }
        const entry = GAME_CATALOG.flowers[action.flowerType];
        if (!entry) return fail('未知花卉种类');
        const flowerCost = pricing.flowerCosts[action.flowerType];
        if (!canAfford(this.state.currencies, flowerCost)) {
          return fail(getMissingResourceError(this.state.currencies, flowerCost));
        }

        spendCost(this.state.currencies, flowerCost);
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

        for (const bee of this.state.bees) {
          if (bee.hiveId !== null && bee.targetFlowerId === null) {
            bee.targetFlowerId = newFlower.id;
          }
        }

        this.pushLog(
          'info',
          `已在桌面种下「${entry.name}」（当前 ${this.state.flowers.length}/${MAX_FLOWERS} 株）。`,
          ts,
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
        this.pushLog('info', `已移除「${GAME_CATALOG.flowers[removed.type].name}」。`, ts);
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

        // v2.0 Unlock Rewards (§4.3)
        if (action.techId === 'draft_expansion') {
          this.state.freeRefreshes = (this.state.freeRefreshes ?? 0) + 3;
          const offers = this.state.draftOffers ?? [];
          if (offers.length < EXPANDED_DRAFT_SLOTS) {
            const newUnlocked = this.getUnlockedTechSet();
            const usedAve = new Set<AveMujicaMemberId>(
              offers.map((o) => o.aveMujicaMember).filter((m): m is AveMujicaMemberId => Boolean(m)),
            );
            while (offers.length < EXPANDED_DRAFT_SLOTS) {
              offers.push(this.generateSingleDraftOffer(newUnlocked, usedAve));
            }
            this.state.draftOffers = offers;
          }
        } else if (action.techId === 'avemujica_protocol') {
          const inv = this.getEquipInventory();
          const mask: EquipInstance = {
            id: this.nextId('equip'),
            itemId: 'mask_avemujica',
            tier: 'base',
            acquiredAt: ts,
          };
          const cucumber: EquipInstance = {
            id: this.nextId('equip'),
            itemId: 'cucumber_mortis',
            tier: 'consumable',
            acquiredAt: ts,
          };
          inv.push(mask, cucumber);
          events.push({
            type: 'equip_drop',
            instance: { ...mask },
            source: 'crate',
            line: '颂乐协议赠礼：获得「假面舞会面具」！',
          });
          events.push({
            type: 'equip_drop',
            instance: { ...cucumber },
            source: 'crate',
            line: '颂乐协议赠礼：获得「睦头人的黄瓜」！',
          });
        } else if (action.techId === 'equip_workshop') {
          if (!this.state.pendingEquipChoices) {
            this.state.pendingEquipChoices = rollEquipCrateChoices(
              'standard',
              (p) => this.nextId(p),
              ts,
              this.rng,
            );
          }
        }

        const line = `协议研发完成：已解锁「${node.name}」！`;
        this.pushLog('celebrate', line, ts);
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
              this.maybeAnnounceSwiftTier3(oldHiveId, wasOldSwift3, ts, events);
              this.maybeAnnounceSwiftTier3(targetHive.id, wasTargetSwift3, ts, events);
            }
          } else {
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
            this.maybeAnnounceSwiftTier3(targetHive.id, wasTargetSwift3, ts, events);
          }
        } else {
          bee.hiveId = targetHive.id;
          bee.slotIndex = action.slotIndex;
          if ((oldHiveId !== targetHive.id || bee.targetFlowerId === null) && this.state.flowers.length > 0) {
            bee.targetFlowerId =
              pickWeightedFlower(bee, targetHive, this.state.flowers, this.rng)?.id ?? null;
          }
          if (oldHiveId !== targetHive.id) {
            this.maybeAnnounceSwiftTier3(targetHive.id, wasTargetSwift3, ts, events);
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

        const basePromoCost = nextElite === 1 ? entry.e1Cost : entry.e2Cost;
        const cost = scaleResourceCostRounded(basePromoCost, pricing.difficultyPriceMult);
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }

        spendCost(this.state.currencies, cost);
        bee.elite = nextElite;

        const line = getEvolveLine(nextElite);
        events.push({ type: 'BEE_EVOLVED', beeId: bee.id, newElite: nextElite, line });
        this.pushLog('celebrate', `「${entry.name}」${line}`, ts);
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
          ts,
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
          ts,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'INTERACT_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        if (bee.frost > 0) {
          return this.performWarmBee(bee, ts, events);
        }
        return this.performPetBee(bee, events);
      }

      case 'WARM_BEE': {
        const bee = this.state.bees.find((b) => b.id === action.beeId);
        if (!bee) return fail('未找到指定蜜蜂干员');
        return this.performWarmBee(bee, ts, events);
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
          ts,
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

      // ============================================================
      // v2.0 Keeper Avatar Actions
      // ============================================================
      case 'MOVE_AVATAR_POS': {
        this.state.settings.avatarPos = clampPos(action.pos);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'INTERACT_AVATAR': {
        this.avatarInteracted = true;
        const avatarId = this.state.settings.avatarId;
        const avatarEntry = GAME_CATALOG.avatars[avatarId] ?? GAME_CATALOG.avatars.doctor;
        const text = pickLine(avatarEntry.chatter, this.rng);
        let honeyBonus = 0;

        if (this.avatarCheerCooldownSec <= 0) {
          this.avatarCheerCooldownSec = AVATAR_CHEER_COOLDOWN_SEC;
          honeyBonus = Math.max(12, Math.round(world.rates.honeyPerSec * 4));
          this.state.currencies.honey += honeyBonus;
          this.state.stats.totalHoneyEarned += honeyBonus;

          if (avatarId === 'shu') {
            this.state.currencies.pollen += AVATAR_SHU_BONUS_POLLEN;
            this.state.stats.totalPollenEarned += AVATAR_SHU_BONUS_POLLEN;
          }
        }

        events.push({
          type: 'AVATAR_CHEER',
          avatarId,
          text,
          honeyBonus,
          pos: { ...this.state.settings.avatarPos },
        });
        if (honeyBonus > 0) {
          const displayName =
            avatarId === 'custom' ? this.state.settings.customAvatarName : avatarEntry.name;
          this.pushLog(
            'info',
            `「${displayName}」为蜂群打气：蜂蜜 +${honeyBonus}${avatarId === 'shu' ? `、花粉 +${AVATAR_SHU_BONUS_POLLEN}（岁兽丰稔祝福）` : ''}！`,
            ts,
          );
        }

        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      // ============================================================
      // v2.0 Difficulty & Soulsborne Crisis Protocol Actions
      // ============================================================
      case 'SET_DIFFICULTY': {
        if (!DIFFICULTY_MODES.includes(action.difficulty)) {
          return fail('无效的难度模式');
        }
        const prev = souls.difficulty;
        souls.difficulty = action.difficulty;
        if (action.difficulty !== 'souls') {
          souls.invader = null;
        } else if (prev !== 'souls') {
          souls.nextInvaderAt = this.rollNextInvaderAt(ts);
        }
        this.repriceUnpurchasedDraftOffers();
        const diffEntry = GAME_CATALOG.difficulties[action.difficulty];
        const line = `协议难度已切换为「${diffEntry.name}」（物价 ${diffEntry.priceMult.toFixed(2)}× / 寒速 ${diffEntry.frostMult.toFixed(2)}× / 收益 ${diffEntry.yieldMult.toFixed(2)}×）！`;
        this.pushLog(action.difficulty === 'souls' ? 'warn' : 'info', line, ts);
        events.push({
          type: 'PRTS_MESSAGE',
          severity: action.difficulty === 'souls' ? 'warn' : 'info',
          text: line,
        });
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'KINDLE_BONFIRE': {
        const diffEntry = GAME_CATALOG.difficulties[souls.difficulty];
        if (!diffEntry.bonfireEnabled) {
          return fail('摸鱼休闲模式下无需添薪传火');
        }
        const cost = pricing.kindleBonfireCost;
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }
        spendCost(this.state.currencies, cost);
        souls.bonfireFuel = Math.min(100, souls.bonfireFuel + BONFIRE_KINDLE_FUEL);
        souls.bonfireLitUntil = ts + BONFIRE_LIT_DURATION_SEC * 1000;
        const estusRefilled = Math.max(0, souls.estusMaxCharges - souls.estusCharges);
        souls.estusCharges = souls.estusMaxCharges;
        souls.totalBonfiresLit += 1;

        for (const bee of this.state.bees) {
          if (bee.frost <= 0) continue;
          const wasFrozen = bee.frost >= FREEZE_THRESHOLD;
          bee.frost = Math.max(0, bee.frost - 20);
          if (wasFrozen && bee.frost < FREEZE_THRESHOLD) {
            bee.frozenDurationSec = 0;
            this.state.stats.totalThaws += 1;
          }
        }

        events.push({
          type: 'BONFIRE_LIT',
          fuel: souls.bonfireFuel,
          costHoney: cost.honey ?? 0,
          estusRefilled,
          line: BONFIRE_LIT_LINE,
        });
        this.pushLog('celebrate', BONFIRE_LIT_LINE, ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'MOVE_BONFIRE_POS': {
        souls.bonfirePos = clampPos(action.pos);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'DRINK_ESTUS': {
        if (souls.estusCharges <= 0) {
          return fail('原素蜜瓶已空，请点击桌面篝火添薪补充！');
        }
        if (souls.estusCooldownUntil > ts) {
          const rem = Math.ceil((souls.estusCooldownUntil - ts) / 1000);
          return fail(`原素蜜瓶冷却中（剩余 ${rem} 秒）`);
        }

        souls.estusCharges -= 1;
        souls.estusCooldownUntil = ts + ESTUS_COOLDOWN_SEC * 1000;
        souls.estusHasteUntil = ts + ESTUS_HASTE_DURATION_SEC * 1000;

        for (const bee of this.state.bees) {
          const wasFrozen = bee.frost >= FREEZE_THRESHOLD;
          bee.frost = 0;
          bee.frozenDurationSec = 0;
          if (wasFrozen) this.state.stats.totalThaws += 1;
        }

        events.push({
          type: 'ESTUS_DRINK',
          chargesLeft: souls.estusCharges,
          hasteDurationSec: ESTUS_HASTE_DURATION_SEC,
          line: ESTUS_DRINK_LINE,
        });
        this.pushLog('celebrate', ESTUS_DRINK_LINE, ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'STRIKE_INVADER': {
        if (!souls.invader) {
          return fail('当前桌面没有暗灵入侵');
        }
        const inv = souls.invader;
        inv.hp = Math.max(0, inv.hp - 1);
        inv.lastParryAt = ts;

        events.push({
          type: 'INVADER_PARRY',
          invaderId: inv.id,
          hp: inv.hp,
          maxHp: inv.maxHp,
          pos: { ...inv.pos },
          line: INVADER_PARRY_LINE,
        });

        if (inv.hp <= 0) {
          const honeyReward = Math.max(240, Math.round(world.rates.honeyPerSec * 40));
          this.state.currencies.honey += honeyReward;
          this.state.stats.totalHoneyEarned += honeyReward;
          souls.estusCharges = Math.min(souls.estusMaxCharges, souls.estusCharges + 1);
          souls.bonfireFuel = Math.min(100, souls.bonfireFuel + 25);
          souls.totalInvadersFelled += 1;
          const invaderTitle = inv.title;
          const invaderPos = { ...inv.pos };
          souls.invader = null;
          souls.nextInvaderAt = this.rollNextInvaderAt(ts);

          const invList = this.getEquipInventory();
          if (invList.length < MAX_EQUIP_INVENTORY) {
            let drop: EquipInstance;
            if (souls.ngPlusLevel >= 1 && this.rng() < 0.35) {
              drop = {
                id: this.nextId('equip'),
                itemId: pickFrom(BASE_EQUIP_IDS, this.rng),
                tier: 'advanced',
                acquiredAt: ts,
              };
            } else if (souls.ngPlusLevel >= 1 && this.rng() < 0.25) {
              drop = {
                id: this.nextId('equip'),
                itemId: 'cucumber_mortis',
                tier: 'consumable',
                acquiredAt: ts,
              };
            } else {
              drop = createRandomBaseEquip(this.nextId('equip'), ts, this.rng);
            }
            invList.push(drop);
            events.push({
              type: 'equip_drop',
              instance: { ...drop },
              source: 'harvest',
              line: `暗灵掉落战利品「${GAME_CATALOG.equips[drop.itemId].name}」！`,
            });
          }

          events.push({
            type: 'ENEMY_FELLED',
            invaderTitle,
            honeyReward,
            pos: invaderPos,
            line: ENEMY_FELLED_LINE,
          });
          this.pushLog('celebrate', `${ENEMY_FELLED_LINE}（蜂蜜 +${honeyReward}）`, ts);
        }

        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'RETRIEVE_SOULS': {
        if (!souls.lostSouls) {
          return fail('当前桌面没有待拾回的失落蜜魂');
        }
        const orb = souls.lostSouls;
        const honeyRecovered = orb.honeyAmount;
        const bonusHoney = Math.round(honeyRecovered * LOST_SOULS_VENGEANCE_BONUS);
        this.state.currencies.honey += honeyRecovered + bonusHoney;
        this.state.stats.totalHoneyEarned += bonusHoney;
        const pos = { ...orb.pos };
        souls.lostSouls = null;

        events.push({
          type: 'SOULS_RETRIEVED',
          honeyRecovered,
          bonusHoney,
          pos,
          line: SOULS_RETRIEVED_LINE,
        });
        this.pushLog(
          'celebrate',
          `${SOULS_RETRIEVED_LINE}（夺回 ${honeyRecovered} + 复仇利息 ${bonusHoney} 蜂蜜）`,
          ts,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'ASCEND_NG_PLUS': {
        const cost = pricing.ngPlusCost;
        if (!canAfford(this.state.currencies, cost)) {
          return fail(getMissingResourceError(this.state.currencies, cost));
        }
        spendCost(this.state.currencies, cost);
        souls.ngPlusLevel += 1;
        souls.bonfireFuel = 100;
        souls.bonfireLitUntil = ts + BONFIRE_LIT_DURATION_SEC * 1000;
        souls.estusCharges = souls.estusMaxCharges;
        souls.estusCooldownUntil = 0;
        souls.invader = null;
        souls.nextInvaderAt = this.rollNextInvaderAt(ts);
        this.repriceUnpurchasedDraftOffers();

        const line = `${NG_PLUS_ASCEND_LINE}（当前 NG+${souls.ngPlusLevel}）`;
        events.push({
          type: 'NG_PLUS_ASCEND',
          ngPlusLevel: souls.ngPlusLevel,
          line,
        });
        this.pushLog('celebrate', line, ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      // ============================================================
      // v2.1 PRTS Guided Missions, Ice Hive Defrost-5 & Desktop Nectar Treat
      // ============================================================
      case 'CLAIM_MISSION': {
        const def = MISSION_DEF_MAP[action.missionId];
        if (!def) return fail('未知 PRTS 任务编号');
        const missions = this.computeCurrentMissions(world);
        const state = missions.find((m) => m.id === action.missionId);
        if (!state || !state.completed) {
          return fail('该见习作战指令尚未达成完成条件');
        }
        if (state.claimed) {
          return fail('该任务奖励已领取');
        }

        if (!this.state.claimedMissions) this.state.claimedMissions = [];
        this.state.claimedMissions.push(action.missionId);

        const rw = def.reward;
        if (rw.honey) {
          this.state.currencies.honey += rw.honey;
          this.state.stats.totalHoneyEarned += rw.honey;
        }
        if (rw.pollen) {
          this.state.currencies.pollen += rw.pollen;
          this.state.stats.totalPollenEarned += rw.pollen;
        }
        if (rw.iceHoney) {
          this.state.currencies.iceHoney += rw.iceHoney;
          this.state.stats.totalIceHoneyEarned += rw.iceHoney;
        }
        if (rw.skillPoints) {
          this.state.currencies.skillPoints += rw.skillPoints;
        }
        if (rw.freeRefreshes) {
          this.state.freeRefreshes = (this.state.freeRefreshes ?? 0) + rw.freeRefreshes;
        }
        if (rw.grantBaseEquip && this.getEquipInventory().length < MAX_EQUIP_INVENTORY) {
          const drop = createRandomBaseEquip(this.nextId('equip'), ts, this.rng);
          this.getEquipInventory().push(drop);
          events.push({
            type: 'equip_drop',
            instance: { ...drop },
            source: 'crate',
            line: `任务奖励：获得「${GAME_CATALOG.equips[drop.itemId].name}」！`,
          });
        }
        if (rw.grantCucumber && this.getEquipInventory().length < MAX_EQUIP_INVENTORY) {
          const cuc: EquipInstance = {
            id: this.nextId('equip'),
            itemId: 'cucumber_mortis',
            tier: 'consumable',
            acquiredAt: ts,
          };
          this.getEquipInventory().push(cuc);
          events.push({
            type: 'equip_drop',
            instance: { ...cuc },
            source: 'crate',
            line: '任务奖励：获得「睦头人的黄瓜」！',
          });
        }

        const line = `PRTS 任务完成：「${def.title}」奖励已发放（${def.rewardText}）！`;
        events.push({
          type: 'MISSION_CLAIMED',
          missionId: def.id,
          title: def.title,
          rewardText: def.rewardText,
          line,
        });
        this.pushLog('celebrate', line, ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'TRIGGER_DEFROST_5': {
        const hive = this.state.hives.find((h) => h.id === action.hiveId);
        if (!hive) return fail('未找到指定蜂箱');
        if (hive.type !== 'ice') {
          return fail('仅谢拉格冰蜂巢配备 10 秒脉冲解冻热阀');
        }
        const cdUntil = hive.defrost5CooldownUntil ?? 0;
        if (cdUntil > ts) {
          const rem = Math.ceil((cdUntil - ts) / 1000);
          return fail(`脉冲解冻冷却中（剩余 ${rem} 秒）`);
        }

        hive.defrost5CooldownUntil = ts + MANUAL_DEFROST_5_COOLDOWN_SEC * 1000;
        this.state.stats.totalDefrostPulses = (this.state.stats.totalDefrostPulses ?? 0) + 1;

        this.applyDefrost5ToHive(
          hive,
          MANUAL_DEFROST_5_MAX_BEES,
          MANUAL_DEFROST_5_REDUCTION,
          MANUAL_DEFROST_5_IMMUNITY_SEC,
          false,
          ts,
          events,
        );
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'DROP_NECTAR_TREAT': {
        if (this.nectarTreatCooldownUntil > ts) {
          const rem = Math.ceil((this.nectarTreatCooldownUntil - ts) / 1000);
          return fail(`源石蜜糖冷却中（剩余 ${rem} 秒）`);
        }
        const treat: NectarTreatEntity = {
          id: this.nextId('treat'),
          pos: clampPos(action.pos),
          createdAt: ts,
          expiresAt: ts + NECTAR_TREAT_DURATION_SEC * 1000,
          nibbles: 0,
        };
        this.nectarTreat = treat;
        this.nectarTreatCooldownUntil = ts + NECTAR_TREAT_COOLDOWN_SEC * 1000;
        this.nextTreatNibbleSec = NECTAR_TREAT_NIBBLE_INTERVAL_SEC;
        this.state.stats.totalTreatsDropped = (this.state.stats.totalTreatsDropped ?? 0) + 1;

        events.push({
          type: 'NECTAR_TREAT_DROP',
          treat: { ...treat, pos: { ...treat.pos } },
          line: NECTAR_TREAT_DROP_LINE,
        });
        this.pushLog('info', NECTAR_TREAT_DROP_LINE, ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      case 'UPDATE_SETTINGS': {
        const patch = action.patch;
        const prevAvatarId = this.state.settings.avatarId;
        const nextSettings: DesktopSettings = {
          ...this.state.settings,
          ...patch,
        };
        if (patch.petScale !== undefined) {
          nextSettings.petScale = clamp(
            Number.isFinite(patch.petScale) ? patch.petScale : 1.0,
            0.5,
            2.0,
          );
        }
        if (patch.soundVolume !== undefined) {
          nextSettings.soundVolume = clamp(
            Number.isFinite(patch.soundVolume) ? patch.soundVolume : 0.45,
            0,
            1,
          );
        }
        if (patch.avatarId !== undefined) {
          if (!AVATAR_IDS.includes(patch.avatarId)) {
            nextSettings.avatarId = this.state.settings.avatarId;
          } else if (patch.avatarId !== prevAvatarId) {
            this.state.stats.hasSwitchedAvatar = true;
          }
        }
        if (patch.customAvatarDataUrl !== undefined) {
          nextSettings.customAvatarDataUrl =
            typeof patch.customAvatarDataUrl === 'string' &&
            patch.customAvatarDataUrl.startsWith('data:image/')
              ? patch.customAvatarDataUrl
              : null;
        }
        if (patch.customAvatarName !== undefined) {
          const trimmed = patch.customAvatarName.trim();
          nextSettings.customAvatarName = trimmed ? trimmed.slice(0, 20) : '自定义博士';
        }
        if (patch.avatarPos !== undefined) {
          nextSettings.avatarPos = clampPos(patch.avatarPos);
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
        this.state = createDefaultSave(ts);
        this.state.draftOffers = this.generateDraftBatch();
        this.paused = false;
        this.airdrop = null;
        this.nectarTreat = null;
        this.nectarTreatCooldownUntil = 0;
        this.nextTreatNibbleSec = 0;
        this.avatarInteracted = false;
        this.offlineReport = null;
        this.hiveBloomTimers.clear();
        this.hiveFeverTiers.clear();
        this.hiveEquipDropCooldowns.clear();
        this.hiveLateranoRainCooldowns.clear();
        this.arcanePollenAccByBee.clear();
        this.avatarCheerCooldownSec = 0;
        this.recentLogs = [];
        this.nextIdSeq = 20;
        this.nextAirdropSec = this.rollAirdropInterval();
        this.nextChatterSec = 45 + this.rng() * 30;
        this.pushLog('info', '档案已重置——欢迎重新开启罗德岛桌面养蜂计划 v2.1！', ts);
        return { ok: true, snapshot: this.getSnapshot(), events };
      }

      default: {
        const _exhaustive: never = action;
        return fail(`未支持的动作类型: ${String((_exhaustive as { type?: string })?.type)}`);
      }
    }
  }

  applyOfflineProgress(elapsedSec: number, now?: number): OfflineReport | null {
    if (now !== undefined) {
      this.currentNow = now;
    }
    if (this.paused || !Number.isFinite(elapsedSec) || elapsedSec <= OFFLINE_MIN_SEC) {
      return null;
    }

    const cappedSec = Math.min(elapsedSec, OFFLINE_MAX_SEC);
    const world = this.computeCurrentWorld();

    const honeyGained = world.rates.honeyPerSec * cappedSec * OFFLINE_EFFICIENCY;
    const pollenGained = world.rates.pollenPerSec * cappedSec * OFFLINE_EFFICIENCY;
    const iceHoneyGained = world.rates.iceHoneyPerSec * cappedSec * OFFLINE_EFFICIENCY;

    this.state.currencies.honey += honeyGained;
    this.state.currencies.pollen += pollenGained;
    this.state.currencies.iceHoney += iceHoneyGained;

    this.state.stats.totalHoneyEarned += honeyGained;
    this.state.stats.totalPollenEarned += pollenGained;
    this.state.stats.totalIceHoneyEarned += iceHoneyGained;

    // Advance cooldowns & clear transient timers
    this.avatarCheerCooldownSec = Math.max(0, this.avatarCheerCooldownSec - cappedSec);
    const souls = this.getSoulsState();
    if (souls.bonfireLitUntil > 0 && souls.bonfireLitUntil <= this.currentNow) {
      souls.bonfireLitUntil = 0;
    }
    if (souls.estusCooldownUntil > 0 && souls.estusCooldownUntil <= this.currentNow) {
      souls.estusCooldownUntil = 0;
    }
    if (souls.estusHasteUntil > 0 && souls.estusHasteUntil <= this.currentNow) {
      souls.estusHasteUntil = 0;
    }
    if (souls.difficulty === 'souls') {
      souls.bonfireFuel = Math.max(
        25,
        souls.bonfireFuel - BONFIRE_DECAY_PER_SEC * Math.min(60, cappedSec),
      );
      souls.nextInvaderAt = this.rollNextInvaderAt(this.currentNow);
    }
    if (souls.lostSouls && souls.lostSouls.expiresAt <= this.currentNow) {
      souls.totalSoulsLost += souls.lostSouls.honeyAmount;
      souls.lostSouls = null;
    }
    if (this.nectarTreat && this.nectarTreat.expiresAt <= this.currentNow) {
      this.nectarTreat = null;
    }
    if (this.nectarTreatCooldownUntil > 0 && this.nectarTreatCooldownUntil <= this.currentNow) {
      this.nectarTreatCooldownUntil = 0;
    }
    for (const hive of this.state.hives) {
      hive.heatPulseCooldownSec = Math.max(0, hive.heatPulseCooldownSec - cappedSec);
      hive.patCooldownSec = Math.max(0, hive.patCooldownSec - cappedSec);
      if (hive.defrost5CooldownUntil && hive.defrost5CooldownUntil <= this.currentNow) {
        hive.defrost5CooldownUntil = 0;
      }
      if (hive.feverActiveUntil > 0 && hive.feverActiveUntil <= this.currentNow) {
        hive.feverActiveUntil = 0;
        this.hiveFeverTiers.delete(hive.id);
      }
    }
    this.hiveBloomTimers.clear();
    this.hiveEquipDropCooldowns.clear();
    this.hiveLateranoRainCooldowns.clear();

    // Grant offline free refreshes up to cap 3
    const offlineFree = Math.floor(cappedSec / FREE_REFRESH_INTERVAL_SEC);
    if (offlineFree > 0) {
      this.state.freeRefreshes = Math.min(
        MAX_STORED_FREE_REFRESHES,
        (this.state.freeRefreshes ?? 0) + offlineFree,
      );
    }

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
      this.currentNow,
    );

    return { ...report };
  }
}

export function createGameEngine(saved?: GameSaveData, options?: EngineOptions): IGameEngine {
  return new GameEngine(saved, options);
}

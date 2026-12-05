/**
 * Shared Domain Types & Contracts for 罗德岛蜂群协议 (Arknights Bee Pet)
 * Owned by `architect`. Imported by `main`, `engine`, `desktop`, and `ui`.
 * Keep this file pure TypeScript (zero Electron/DOM imports).
 */

export const HIVE_COLS = 4;
export const HIVE_ROWS = 3;
export const HIVE_SLOTS = HIVE_COLS * HIVE_ROWS; // 12 bees per hive
export const MAX_HIVES = 9; // 3x3 overview
export const MAX_FLOWERS = 12;

export type BeeType = 'worker' | 'swift' | 'steadfast' | 'assist' | 'precision';
export type EliteTier = 0 | 1 | 2;
export type HiveType = 'standard' | 'farsight' | 'ice';
export type FlowerType = 'gold' | 'sun' | 'clover' | 'frost' | 'osmanthus';

export type TechNodeId =
  // Branch A: Bee Roster (卫戍蜂群编制)
  | 'unlock_swift'
  | 'unlock_steadfast'
  | 'unlock_assist'
  | 'unlock_precision'
  // Branch B: Elite Promotion & Synergy (干员精英化协议)
  | 'unlock_e1'
  | 'synergy_boost'
  | 'unlock_e2'
  // Branch C: Hives & Kjerag Thermal Control (基建蜂箱与谢拉格温控)
  | 'unlock_farsight_hive'
  | 'unlock_ice_hive'
  | 'unlock_warmer'
  | 'frost_coating'
  | 'kjerag_thermostat'
  // Branch D: Hive Cap Expansion (蜂箱编制扩充)
  | 'hive_cap_4'
  | 'hive_cap_6'
  | 'hive_cap_9';

export type TechBranch = 'bees' | 'elite' | 'hives' | 'logistics';

export type FrostState = 'normal' | 'chilled' | 'frozen';
export type SynergyKind = 'swift' | 'assist' | 'steadfast' | 'precision';

/**
 * Normalized desktop work-area position in [0, 1].
 * Automatically adapts to screen resolution and DPI scaling.
 */
export interface NormalizedPos {
  x: number;
  y: number;
}

export interface Currencies {
  honey: number;
  pollen: number;
  iceHoney: number;
  skillPoints: number;
}

export interface ResourceCost {
  honey?: number;
  pollen?: number;
  iceHoney?: number;
  skillPoints?: number;
}

export interface BeeEntity {
  id: string;
  type: BeeType;
  elite: EliteTier;
  /** Assigned hive ID, or null if waiting in the Reserve Bench (待命蜂仓). */
  hiveId: string | null;
  /** Slot index 0..11 in the 4x3 grid, or null if in Reserve Bench. */
  slotIndex: number | null;
  /** Frost meter 0..100 (Ice Hive mechanic). >=50 chilled, >=100 frozen solid. */
  frost: number;
  /** Remaining seconds of post-thaw warmth immunity (10s after manual thaw). */
  warmImmunitySec: number;
  /** How many seconds this bee has been continuously frozen (for thermostat auto-thaw). */
  frozenDurationSec: number;
  /** Current harvest trip progress [0, 1). Desktop uses this to animate hive <-> flower flight! */
  tripProgress: number;
  /** ID of the flower currently targeted by this bee (if any). */
  targetFlowerId: string | null;
  /** Completed harvest count (used by Worker E2 every-5-harvests thaw perk & stats). */
  harvestCount: number;
  /** Affection / pet counter. */
  petCount: number;
}

export interface HiveEntity {
  id: string;
  name: string;
  type: HiveType;
  /** Normalized desktop position. */
  pos: NormalizedPos;
  /** Whether an Originium Warmer (源石暖炉) is installed (Ice Hive). */
  hasWarmer: boolean;
  /** Whether the installed Warmer is currently switched on. */
  warmerOn: boolean;
  /** Remaining cooldown in seconds for the Warmer Heat Pulse (热能脉冲, 30s). */
  heatPulseCooldownSec: number;
  /** Remaining cooldown in seconds for patting the Ice Hive on desktop (5s). */
  patCooldownSec: number;
}

export interface FlowerEntity {
  id: string;
  type: FlowerType;
  /** Normalized desktop position. */
  pos: NormalizedPos;
}

export interface AirdropEntity {
  id: string;
  pos: NormalizedPos;
  remainingSec: number;
  rewardHoney: number;
  rewardPollen: number;
}

export interface SynergyLink {
  fromSlot: number;
  toSlot: number;
  kind: SynergyKind;
  /** Effective magnitude (e.g. +0.40 speed, +0.45 honey, -0.50 frost). */
  value: number;
}

export interface BeeComputedStats {
  beeId: string;
  frostState: FrostState;
  effectiveSpeedMult: number;
  effectiveCycleSec: number;
  swiftAura: number;
  assistHoneyBuff: number;
  assistPollenBuff: number;
  critChance: number;
  critMult: number;
  netFrostPerSec: number;
  estHoneyPerSec: number;
  estPollenPerSec: number;
  estIceHoneyPerSec: number;
}

export interface HiveComputedStats {
  hiveId: string;
  beeCount: number;
  swiftCount: number;
  /** True when >= 3 Swift bees are deployed in this hive (expands aura from 4 -> 8 neighbors!). */
  swiftTier3Active: boolean;
  frozenCount: number;
  chilledCount: number;
  estHoneyPerSec: number;
  estPollenPerSec: number;
  estIceHoneyPerSec: number;
  synergyLinks: SynergyLink[];
}

export interface DesktopSettings {
  alwaysOnTop: boolean;
  clickThroughLock: boolean;
  layoutLocked: boolean;
  petHidden: boolean;
  muted: boolean;
  showSpeechBubbles: boolean;
  showFrostAlerts: boolean;
  petScale: number;
}

export interface OfflineReport {
  elapsedSec: number;
  cappedSec: number;
  honeyGained: number;
  pollenGained: number;
  iceHoneyGained: number;
}

export interface PrtsLogEntry {
  id: string;
  timestamp: number;
  severity: 'info' | 'warn' | 'alert' | 'celebrate';
  text: string;
}

export interface GameStats {
  totalHoneyEarned: number;
  totalPollenEarned: number;
  totalIceHoneyEarned: number;
  totalHarvests: number;
  totalCrits: number;
  totalPets: number;
  totalThaws: number;
  skillPointsBoughtHoney: number;
  skillPointsBoughtIce: number;
  playTimeSec: number;
}

// ============================================================
// Static Catalog Metadata (exposed in Snapshot so UI/Desktop stay data-driven)
// ============================================================

export interface BeeCatalogEntry {
  type: BeeType;
  name: string;
  codename: string;
  pact: string;
  description: string;
  unlockTech: TechNodeId | null;
  baseCostHoney: number;
  baseCycleSec: number;
  baseNectar: number;
  basePollen: number;
  baseCritChance: number;
  baseCritMult: number;
  e1Cost: ResourceCost;
  e2Cost: ResourceCost;
  traitSummary: [string, string, string]; // E0, E1, E2 summaries
  spriteId: string;
  flapSpriteId: string;
  accentColor: string;
}

export interface HiveCatalogEntry {
  type: HiveType;
  name: string;
  description: string;
  unlockTech: TechNodeId | null;
  baseCost: ResourceCost;
  honeyMult: number;
  pollenMult: number;
  iceHoneyRatio: number;
  spriteId: string;
  accentColor: string;
}

export interface FlowerCatalogEntry {
  type: FlowerType;
  name: string;
  region: string;
  description: string;
  cost: ResourceCost;
  nectarMult: number;
  pollenMult: number;
  critBonus: number;
  iceHoneyBonus: number;
  spriteId: string;
  accentColor: string;
}

export interface TechNodeDefinition {
  id: TechNodeId;
  branch: TechBranch;
  name: string;
  description: string;
  costPoints: number;
  /** All prerequisites in `requiresAll` must be unlocked. */
  requiresAll: TechNodeId[];
  /** If non-empty, at least one prerequisite in `requiresAny` must be unlocked. */
  requiresAny: TechNodeId[];
  /** Grid column/row hint for rendering the tech tree cleanly. */
  tier: number;
}

export interface GameCatalog {
  bees: Record<BeeType, BeeCatalogEntry>;
  hives: Record<HiveType, HiveCatalogEntry>;
  flowers: Record<FlowerType, FlowerCatalogEntry>;
  techNodes: TechNodeDefinition[];
}

export interface ShopPricing {
  skillPointHoneyCost: number;
  skillPointIceCost: number;
  skillPointIceUnlocked: boolean;
  beeCosts: Record<BeeType, number>;
  hiveCosts: Record<HiveType, ResourceCost>;
  convertHiveCosts: Record<HiveType, ResourceCost>;
  warmerCost: ResourceCost;
  flowerCosts: Record<FlowerType, ResourceCost>;
}

// ============================================================
// Serializable Save State vs Broadcast Snapshot
// ============================================================

export interface GameSaveData {
  version: number;
  savedAt: number;
  currencies: Currencies;
  hives: HiveEntity[];
  bees: BeeEntity[];
  flowers: FlowerEntity[];
  unlockedTech: TechNodeId[];
  settings: DesktopSettings;
  stats: GameStats;
  selectedHiveId: string | null;
}

/**
 * Full read-only snapshot pushed from Electron Main (Engine) to Overlay (`desktop`) & Panel (`ui`).
 */
export interface GameSnapshot {
  version: number;
  now: number;
  paused: boolean;
  currencies: Currencies;
  hiveCap: number;
  maxHives: number;
  maxFlowers: number;
  floralAbundanceBonus: number; // e.g. 0.05 for 2 flowers, up to 0.55 for 12 flowers
  hives: HiveEntity[];
  bees: BeeEntity[];
  flowers: FlowerEntity[];
  airdrop: AirdropEntity | null;
  unlockedTech: TechNodeId[];
  selectedHiveId: string | null;
  settings: DesktopSettings;
  stats: GameStats;
  rates: {
    honeyPerSec: number;
    pollenPerSec: number;
    iceHoneyPerSec: number;
  };
  computedHives: Record<string, HiveComputedStats>;
  computedBees: Record<string, BeeComputedStats>;
  pricing: ShopPricing;
  catalog: GameCatalog;
  recentLogs: PrtsLogEntry[];
  offlineReport: OfflineReport | null;
}

// ============================================================
// Discrete Events (emitted per tick/action for VFX, floating numbers, speech bubbles)
// ============================================================

export type GameEvent =
  | {
      type: 'HARVEST';
      beeId: string;
      hiveId: string;
      flowerId: string | null;
      honey: number;
      pollen: number;
      iceHoney: number;
      isCrit: boolean;
    }
  | {
      type: 'BEE_PETTED';
      beeId: string;
      honeyBonus: number;
      line: string;
    }
  | {
      type: 'BEE_WARMED';
      beeId: string;
      frostDelta: number;
      thawed: boolean;
      line: string;
    }
  | {
      type: 'BEE_CHILLED';
      beeId: string;
      hiveId: string;
      line: string;
    }
  | {
      type: 'BEE_FROZEN';
      beeId: string;
      hiveId: string;
      line: string;
    }
  | {
      type: 'HIVE_PATTED';
      hiveId: string;
      frostDelta: number;
    }
  | {
      type: 'HEAT_PULSE';
      hiveId: string;
      frostDelta: number;
    }
  | {
      type: 'BEE_EVOLVED';
      beeId: string;
      newElite: EliteTier;
      line: string;
    }
  | {
      type: 'AIRDROP_SPAWNED';
      airdrop: AirdropEntity;
    }
  | {
      type: 'AIRDROP_CLAIMED';
      honey: number;
      pollen: number;
      line: string;
    }
  | {
      type: 'PRTS_MESSAGE';
      severity: 'info' | 'warn' | 'alert' | 'celebrate';
      text: string;
      beeId?: string;
    };

// ============================================================
// Actions (dispatched by `desktop` or `ui` to Main -> Engine)
// ============================================================

export type GameAction =
  // Shop (采购中心)
  | { type: 'BUY_SKILL_POINT'; currency: 'honey' | 'iceHoney' }
  | { type: 'RECRUIT_BEE'; beeType: BeeType; targetHiveId?: string; targetSlot?: number }
  | { type: 'DISMISS_BEE'; beeId: string }
  | { type: 'BUILD_HIVE'; hiveType: HiveType; pos?: NormalizedPos }
  | { type: 'CONVERT_HIVE'; hiveId: string; targetType: HiveType }
  | { type: 'BUY_WARMER'; hiveId: string }
  | { type: 'PLANT_FLOWER'; flowerType: FlowerType; pos?: NormalizedPos }
  | { type: 'REMOVE_FLOWER'; flowerId: string }
  // Tech Tree (协议研发加点)
  | { type: 'UNLOCK_TECH'; techId: TechNodeId }
  // Hive 4x3 Grid & Evolution (编队与精英化)
  | { type: 'SELECT_HIVE'; hiveId: string }
  | { type: 'RENAME_HIVE'; hiveId: string; name: string }
  | { type: 'PLACE_BEE'; beeId: string; hiveId: string; slotIndex: number }
  | { type: 'SWAP_SLOTS'; hiveId: string; slotA: number; slotB: number }
  | { type: 'UNASSIGN_BEE'; beeId: string }
  | { type: 'EVOLVE_BEE'; beeId: string }
  // Ice Hive Thermal Controls & Desktop Interactions (冰蜂巢温控与桌宠互动)
  | { type: 'TOGGLE_WARMER'; hiveId: string }
  | { type: 'TRIGGER_HEAT_PULSE'; hiveId: string }
  | { type: 'INTERACT_BEE'; beeId: string } // Smart click: warms/thaws if frost > 0, else pets for bonus honey!
  | { type: 'WARM_BEE'; beeId: string }
  | { type: 'PET_BEE'; beeId: string }
  | { type: 'PAT_HIVE'; hiveId: string }
  | { type: 'CLAIM_AIRDROP' }
  // Desktop Spatial Layout
  | { type: 'MOVE_HIVE_POS'; hiveId: string; pos: NormalizedPos }
  | { type: 'MOVE_FLOWER_POS'; flowerId: string; pos: NormalizedPos }
  // System / Settings / Lifecycle
  | { type: 'UPDATE_SETTINGS'; patch: Partial<DesktopSettings> }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'DISMISS_OFFLINE_REPORT' }
  | { type: 'RESET_SAVE' };

export interface ActionResult {
  ok: boolean;
  error?: string;
  snapshot: GameSnapshot;
  events: GameEvent[];
}

export interface GameStateBroadcast {
  snapshot: GameSnapshot;
  events: GameEvent[];
}

/**
 * Pure Engine interface owned & implemented by `engine` worker in `src/engine/`.
 */
export interface IGameEngine {
  getSnapshot(): GameSnapshot;
  exportSave(): GameSaveData;
  tick(dtSec: number, now?: number): GameEvent[];
  dispatch(action: GameAction, now?: number): ActionResult;
  applyOfflineProgress(elapsedSec: number, now?: number): OfflineReport | null;
}

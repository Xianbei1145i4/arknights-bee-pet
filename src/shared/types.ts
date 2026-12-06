/**
 * Shared Domain Types & Contracts for 罗德岛蜂群协议 (Arknights Bee Pet) — v2.0
 * Includes Stronghold Protocol (卫戍协议：盟约) 7 Core Covenants (+ Rhodes starter & Ave Mujica collab),
 * 13 Sub-Covenants, Equipment Synthesis (Base -> Advanced, Combo Mythics, Consumables),
 * Shop Draft Recruitment (3 -> 4 pick 1), and 3-pick-1 Equipment Supply Crates.
 *
 * Owned by `architect`. Imported by `main`, `engine`, `desktop`, and `ui`.
 * Keep this file pure TypeScript (zero Electron/DOM imports).
 */

export const SAVE_VERSION = 2;

export const HIVE_COLS = 4;
export const HIVE_ROWS = 3;
export const HIVE_SLOTS = HIVE_COLS * HIVE_ROWS; // 12 bees per hive
export const MAX_HIVES = 9; // 3x3 overview
export const MAX_FLOWERS = 12;

export type BeeType = 'worker' | 'swift' | 'steadfast' | 'assist' | 'precision';
export type EliteTier = 0 | 1 | 2;
export type HiveType = 'standard' | 'farsight' | 'ice';
export type FlowerType = 'gold' | 'sun' | 'clover' | 'frost' | 'osmanthus';

// ============================================================
// v2.0 Stronghold Protocol: Core Covenants, Sub-Covenants, Ave Mujica & Equipment
// ============================================================

export type CoreCovenantId =
  | 'rhodes'
  | 'kjerag'
  | 'victoria'
  | 'kazimierz'
  | 'yan'
  | 'aegir'
  | 'laterano'
  | 'avemujica';

export type SubCovenantId =
  | 'swift'
  | 'steadfast'
  | 'assist'
  | 'precision'
  | 'farsight'
  | 'investor'
  | 'assault'
  | 'miracle'
  | 'solitary'
  | 'mastery'
  | 'arcane'
  | 'haste'
  | 'indomitable';

export type AveMujicaMemberId = 'oblivionis' | 'doloris' | 'mortis' | 'timoris' | 'amoris';

export type AvatarId = 'doctor' | 'shu' | 'sakiko' | 'amiya' | 'morpheus' | 'custom';

export type DifficultyMode = 'casual' | 'standard' | 'souls';

export type EquipItemId =
  // 6 mergeable Base -> Advanced items
  | 'hammer'
  | 'shield'
  | 'wing'
  | 'scope'
  | 'solvent'
  | 'drink'
  // 2 Faction / Collab tag equips
  | 'mask_avemujica'
  | 'emblem_faction'
  // 4 Combo Mythics
  | 'accel_hammer'
  | 'molten_shield'
  | 'radiant_scope'
  | 'gravity_piano'
  // 1 Morpheus Dream Cameo Rare/Mythic equip
  | 'carlton_doll'
  // 3 Consumables (consumed on equip)
  | 'covenant_coin'
  | 'dog_tag'
  | 'cucumber_mortis';

// ============================================================
// v2.1 PRTS Guided Missions & Interactive Desktop Nectar Treat
// ============================================================

export type MissionId =
  | 'm_pet_bee'
  | 'm_buy_point_tech'
  | 'm_swift_8way'
  | 'm_garden_squad'
  | 'm_evolve_e1'
  | 'm_equip_forge'
  | 'm_ice_hive'
  | 'm_defrost_5'
  | 'm_nectar_treat'
  | 'm_avemujica_fever'
  | 'm_switch_avatar'
  | 'm_souls_trial';

export type MissionTargetTab =
  | 'hives'
  | 'shop'
  | 'tech'
  | 'armory'
  | 'flowers'
  | 'archive'
  | 'desktop';

export interface MissionState {
  id: MissionId;
  title: string;
  description: string;
  targetTab: MissionTargetTab;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  rewardText: string;
}

export interface NectarTreatEntity {
  id: string;
  pos: NormalizedPos;
  createdAt: number;
  expiresAt: number;
  nibbles: number;
}

export type EquipTier = 'base' | 'advanced' | 'combo' | 'consumable';

export type EquipCrateTier = 'standard' | 'premium';

export interface EquipInstance {
  /** Unique instance ID stored in `equipInventory` and referenced by `bee.equipIds`. */
  id: string;
  itemId: EquipItemId;
  tier: EquipTier;
  /** Target faction for `emblem_faction` (and optionally `dog_tag`). */
  targetFaction?: CoreCovenantId;
  acquiredAt: number;
}

export interface DraftOffer {
  id: string;
  beeType: BeeType;
  faction: CoreCovenantId;
  subTrait: SubCovenantId | null;
  aveMujicaMember?: AveMujicaMemberId;
  /** Display title (e.g. "丰川祥子蜂 · Oblivionis" or "谢拉格·坚守蜜蜂"). */
  title: string;
  costHoney: number;
  purchased: boolean;
}

export type TechNodeId =
  // Branch A: Bee Roster & Draft (卫戍蜂群编制)
  | 'unlock_swift'
  | 'unlock_steadfast'
  | 'unlock_assist'
  | 'unlock_precision'
  | 'draft_expansion'
  // Branch B: Elite Promotion, Synergy & Collab (干员精英化与联动协议)
  | 'unlock_e1'
  | 'synergy_boost'
  | 'unlock_e2'
  | 'avemujica_protocol'
  // Branch C: Hives, Workshop & Kjerag Thermal Control (基建蜂箱与锻造温控)
  | 'unlock_farsight_hive'
  | 'unlock_ice_hive'
  | 'unlock_warmer'
  | 'frost_coating'
  | 'kjerag_thermostat'
  | 'equip_workshop'
  // Branch D: Hive Cap Expansion (蜂箱编制扩充)
  | 'hive_cap_4'
  | 'hive_cap_6'
  | 'hive_cap_9';

export type TechBranch = 'bees' | 'elite' | 'hives' | 'logistics';

export type FrostState = 'normal' | 'chilled' | 'frozen';
export type SynergyKind = 'swift' | 'assist' | 'steadfast' | 'precision';
export type BeeVisualAura = 'none' | 'gold' | 'molten' | 'radiant' | 'gothic' | 'tidal';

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
  /** Primary Core Covenant faction tag (v1 saves migrate to 'rhodes'). */
  faction: CoreCovenantId;
  /** Optional extra Sub-Covenant trait rolled via Draft recruitment. */
  subTrait: SubCovenantId | null;
  /** Present on Ave Mujica collab member bees. */
  aveMujicaMember?: AveMujicaMemberId;
  /** IDs of EquipInstance items in `equipInventory` currently equipped (max slots: E0=1, E1=2, E2=3). */
  equipIds: string[];
  /** Mastery (专精) sub-covenant charge gauge (0..100). */
  masteryCharge?: number;
  /** Assault (突击) sub-covenant consecutive trip stacks. */
  assaultStacks?: number;
  /** Laterano (拉特兰) Sankta ammo charge stacks. */
  ammoCharge?: number;
  /** Accel Hammer (加速重锤) momentum stacks (0..10). */
  hammerMomentum?: number;
  /** Morpheus Carlton Doll (`carlton_doll`) absorbed frost gauge (0..100). */
  carltonCharge?: number;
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
  /** Accumulated covenant stacks per Core Covenant (e.g. Yan 炎 stacks, Swift periodic stacks, Dog Tag). */
  covenantStacks: Partial<Record<CoreCovenantId, number>>;
  /** Ave Mujica FEVER gauge (0..100). Unleashes 15s FEVER TIME at 100. */
  fever: number;
  /** Epoch timestamp (ms) until which FEVER TIME is active (0 when inactive). */
  feverActiveUntil: number;
  /** Aegir (阿戈尔) 6-piece Deep-Sea Tide synchronized harvest countdown (seconds). */
  aegirWaveTimer?: number;
  /** v2.1 Ice Hive 10s automatic Thermal Defrost Valve countdown (0..10s). */
  autoDefrostTimer?: number;
  /** v2.1 Epoch timestamp (ms) when manual 10s-CD `TRIGGER_DEFROST_5` cooldown ends. */
  defrost5CooldownUntil?: number;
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

// ============================================================
// v2.0 Difficulty & Soulsborne Crisis Protocol (传火受苦模式)
// ============================================================

export interface InvaderEntity {
  id: string;
  title: string;
  hp: number;
  maxHp: number;
  pos: NormalizedPos;
  targetHiveId: string;
  spawnedAt: number;
  expiresAt: number;
  lastParryAt: number;
}

export interface LostSoulsOrb {
  id: string;
  honeyAmount: number;
  pos: NormalizedPos;
  createdAt: number;
  expiresAt: number;
}

export interface SoulsState {
  difficulty: DifficultyMode;
  ngPlusLevel: number;
  /** Bonfire fuel meter 0..100. Decays in 'souls' mode; >=35 warm aura; 0 triggers Ash Frost penalty. */
  bonfireFuel: number;
  bonfirePos: NormalizedPos;
  /** Epoch timestamp (ms) until which recent kindling warm flash/buff is active. */
  bonfireLitUntil: number;
  estusCharges: number;
  estusMaxCharges: number;
  /** Epoch timestamp (ms) when Estus cooldown finishes (15s CD). */
  estusCooldownUntil: number;
  /** Epoch timestamp (ms) until which Estus Surge (+50% speed + frost immunity, 10s) is active. */
  estusHasteUntil: number;
  invader: InvaderEntity | null;
  /** Epoch timestamp (ms) when the next Dark Spirit Hornet may invade ('souls' mode). */
  nextInvaderAt: number;
  lostSouls: LostSoulsOrb | null;
  totalInvadersFelled: number;
  totalSoulsLost: number;
  totalBonfiresLit: number;
}

export interface SynergyLink {
  fromSlot: number;
  toSlot: number;
  kind: SynergyKind;
  /** Effective magnitude (e.g. +0.40 speed, +0.45 honey, -0.50 frost). */
  value: number;
}

export interface BeeEquipBonuses {
  speedAdd: number;
  nectarFlatAdd: number;
  nectarMult: number;
  pollenMult: number;
  iceHoneyMult: number;
  critChanceAdd: number;
  critMultAdd: number;
  frostResistAdd: number;
  hiveWarmPerSec: number;
  feverChargeBonus: number;
  grantedFactions: CoreCovenantId[];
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
  // v2.0 Stronghold Protocol & Equipment telemetry
  /** Own faction + any faction tags granted by equipped items (e.g. mask_avemujica, emblem_faction). */
  effectiveFactions: CoreCovenantId[];
  /** Own archetype sub-covenant (if swift/steadfast/assist/precision) + subTrait, deduplicated. */
  effectiveSubTraits: SubCovenantId[];
  /** Max equipment slots by Elite tier: E0 = 1, E1 = 2, E2 = 3. */
  maxEquipSlots: number;
  equipBonuses: BeeEquipBonuses;
  hasAdvancedOrComboEquip: boolean;
  visualAura: BeeVisualAura;
  /** v2.1 Morpheus Carlton Doll (`carlton_doll`) absorbed frost charge (0..100). */
  carltonCharge?: number;
}

export type ComputedBee = BeeComputedStats;

export interface ActiveCoreCovenantStatus {
  id: CoreCovenantId;
  count: number;
  /** 0 = inactive, 1 = tier-1 active (3, or 2 for avemujica), 2 = max tier active (6, or 5 for avemujica). */
  tier: 0 | 1 | 2;
  thresholds: [number, number];
  stacks: number;
  summary: string;
}

export interface ActiveSubCovenantStatus {
  id: SubCovenantId;
  count: number;
  /** 0 = inactive, 1..3 = active tier. */
  tier: 0 | 1 | 2 | 3;
  thresholds: number[];
  summary: string;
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
  // v2.0 Stronghold Protocol & Ave Mujica FEVER telemetry
  activeCoreCovenants: ActiveCoreCovenantStatus[];
  activeSubCovenants: ActiveSubCovenantStatus[];
  fever: number;
  feverActive: boolean;
  feverRemainingSec: number;
  covenantStacks: Partial<Record<CoreCovenantId, number>>;
  /** v2.1 Ice Hive 10s automatic defrost countdown (0..10s). */
  autoDefrostTimer?: number;
  /** v2.1 Epoch timestamp (ms) when manual 10s-CD `TRIGGER_DEFROST_5` cooldown ends. */
  defrost5CooldownUntil?: number;
}

export type ComputedHive = HiveComputedStats;

export interface DesktopSettings {
  alwaysOnTop: boolean;
  clickThroughLock: boolean;
  layoutLocked: boolean;
  petHidden: boolean;
  muted: boolean;
  showSpeechBubbles: boolean;
  showFrostAlerts: boolean;
  petScale: number;
  // v2.0 customizable Doctor / Keeper Avatar settings
  avatarId: AvatarId;
  /** Resized client-side PNG/WebP data URL (~128x128 max) when avatarId === 'custom'. */
  customAvatarDataUrl: string | null;
  customAvatarName: string;
  /** Normalized desktop position for the standing/draggable Keeper Avatar. */
  avatarPos: NormalizedPos;
  showAvatar: boolean;
  // v2.1 Audio & Cozy Game-Feel settings
  soundEnabled: boolean;
  soundVolume: number;
  cozyFloatingText: boolean;
}

export type GameSettings = DesktopSettings;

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
  // v2.0 telemetry (default 0 on v1 save migration)
  totalDraftPurchases: number;
  totalEquipMerges: number;
  totalFeverTriggers: number;
  totalCratesOpened: number;
  // v2.1 mission & game-feel telemetry (optional for v1/v2 save compatibility)
  totalTreatsDropped?: number;
  totalDefrostPulses?: number;
  hasSwitchedAvatar?: boolean;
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

export interface CoreCovenantCatalogEntry {
  id: CoreCovenantId;
  name: string;
  englishName: string;
  description: string;
  thresholds: [number, number];
  tierDescriptions: [string, string];
  spriteId: string;
  accentColor: string;
}

export interface SubCovenantCatalogEntry {
  id: SubCovenantId;
  name: string;
  description: string;
  thresholds: number[];
  tierDescriptions: string[];
  accentColor: string;
}

export interface AveMujicaMemberCatalogEntry {
  id: AveMujicaMemberId;
  stageName: string;
  name: string;
  role: string;
  defaultBeeType: BeeType;
  defaultSubTrait: SubCovenantId;
  quote: string;
  accentColor: string;
}

export interface EquipCatalogEntry {
  id: EquipItemId;
  name: string;
  tier: EquipTier;
  /** True for consumables (`covenant_coin`, `dog_tag` including advanced 2x merged, `cucumber_mortis`). */
  isConsumable: boolean;
  description: string;
  advancedDescription?: string;
  spriteId: string;
  accentColor: string;
  mergeableToAdvanced: boolean;
  dismantleHoney: number;
}

export interface EquipRecipeEntry {
  id: string;
  inputA: EquipItemId;
  inputB: EquipItemId;
  resultItemId: EquipItemId;
  resultTier: 'advanced' | 'combo';
  description: string;
}

export interface AvatarCatalogEntry {
  id: AvatarId;
  name: string;
  title: string;
  factionTag: string;
  quote: string;
  chatter: string[];
  accentColor: string;
  spriteId: string | null;
}

export interface DifficultyCatalogEntry {
  id: DifficultyMode;
  name: string;
  subtitle: string;
  description: string;
  priceMult: number;
  frostMult: number;
  yieldMult: number;
  bonfireEnabled: boolean;
  bonfireDecays: boolean;
  invasionsEnabled: boolean;
  accentColor: string;
}

export interface GameCatalog {
  bees: Record<BeeType, BeeCatalogEntry>;
  hives: Record<HiveType, HiveCatalogEntry>;
  flowers: Record<FlowerType, FlowerCatalogEntry>;
  techNodes: TechNodeDefinition[];
  // v2.0 catalogs
  factions: Record<CoreCovenantId, CoreCovenantCatalogEntry>;
  subCovenants: Record<SubCovenantId, SubCovenantCatalogEntry>;
  aveMujicaMembers: Record<AveMujicaMemberId, AveMujicaMemberCatalogEntry>;
  equips: Record<EquipItemId, EquipCatalogEntry>;
  equipRecipes: EquipRecipeEntry[];
  avatars: Record<AvatarId, AvatarCatalogEntry>;
  difficulties: Record<DifficultyMode, DifficultyCatalogEntry>;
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
  // v2.0 Draft & Equipment Supply Crate pricing
  draftRefreshCostHoney: number;
  draftSlotCount: number;
  equipCrateCosts: Record<EquipCrateTier, ResourceCost>;
  equipWorkshopUnlocked: boolean;
  aveMujicaUnlocked: boolean;
  // v2.0 Difficulty & Soulsborne pricing/multipliers
  difficultyPriceMult: number;
  difficultyFrostMult: number;
  difficultyYieldMult: number;
  kindleBonfireCost: ResourceCost;
  ngPlusCost: ResourceCost;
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
  // v2.0 persisted state (optional in v1 saves; engine migrates seamlessly on load)
  draftOffers?: DraftOffer[];
  draftLocked?: boolean;
  draftRefreshCount?: number;
  freeRefreshes?: number;
  /** Master list of ALL owned EquipInstances (both warehouse and equipped; bee.equipIds reference IDs here). */
  equipInventory?: EquipInstance[];
  pendingEquipChoices?: EquipInstance[] | null;
  cratePullCount?: number;
  /** Optional in v1/early-v2 saves; engine populates default SoulsState ('standard' difficulty) on load. */
  souls?: SoulsState;
  /** v2.1 claimed PRTS guided mission IDs (optional for v1/v2 save compatibility). */
  claimedMissions?: MissionId[];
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
  // v2.0 Draft & Equipment Armory state
  draftOffers: DraftOffer[];
  draftLocked: boolean;
  draftRefreshCount: number;
  freeRefreshes: number;
  /** Master list of ALL owned EquipInstances (equipped items have their id in some bee.equipIds). */
  equipInventory: EquipInstance[];
  pendingEquipChoices: EquipInstance[] | null;
  cratePullCount: number;
  /** Active difficulty, Bonfire, Estus Honey Flask, Dark Spirit Invader, Lost Souls Orb & NG+ state. */
  souls: SoulsState;
  /** v2.1 12-Step PRTS Guided Missions & Milestones. */
  missions: MissionState[];
  /** v2.1 Active interactive Desktop Nectar Treat (15s lifespan when dropped). */
  nectarTreat: NectarTreatEntity | null;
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
      rainbow?: boolean;
      radiantLaser?: boolean;
      ammoVolley?: boolean;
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
    }
  // v2.0 Stronghold Protocol, Equipment & Ave Mujica Events
  | {
      type: 'fever_start';
      hiveId: string;
      durationSec: number;
      line: string;
    }
  | {
      type: 'equip_drop';
      hiveId?: string;
      beeId?: string;
      instance: EquipInstance;
      source: 'harvest' | 'miracle' | 'consumable' | 'crate';
      line?: string;
    }
  | {
      type: 'equip_merge';
      result: EquipInstance;
      line: string;
    }
  | {
      type: 'miracle_proc';
      beeId: string;
      hiveId: string;
      kind: 'rainbow_honey' | 'equip_drop' | 'skill_point';
      amount: number;
      line: string;
    }
  | {
      type: 'aegir_wave';
      hiveId: string;
      beeIds: string[];
      totalHoney: number;
      totalPollen: number;
      totalIceHoney: number;
    }
  | {
      type: 'covenant_stack';
      hiveId: string;
      faction: CoreCovenantId;
      delta: number;
      totalStacks: number;
      beeId?: string;
    }
  | {
      type: 'AVATAR_CHEER';
      avatarId: AvatarId;
      text: string;
      honeyBonus: number;
      pos: NormalizedPos;
    }
  // v2.0 Soulsborne Crisis Events
  | {
      type: 'BONFIRE_LIT';
      fuel: number;
      costHoney: number;
      estusRefilled: number;
      line: string;
    }
  | {
      type: 'ESTUS_DRINK';
      chargesLeft: number;
      hasteDurationSec: number;
      line: string;
    }
  | {
      type: 'INVADER_SPAWN';
      invader: InvaderEntity;
      line: string;
    }
  | {
      type: 'INVADER_PARRY';
      invaderId: string;
      hp: number;
      maxHp: number;
      pos: NormalizedPos;
      line: string;
    }
  | {
      type: 'ENEMY_FELLED';
      invaderTitle: string;
      honeyReward: number;
      pos: NormalizedPos;
      line: string;
    }
  | {
      type: 'HONEY_LOST';
      honeyLost: number;
      orb: LostSoulsOrb;
      line: string;
    }
  | {
      type: 'SOULS_RETRIEVED';
      honeyRecovered: number;
      bonusHoney: number;
      pos: NormalizedPos;
      line: string;
    }
  | {
      type: 'NG_PLUS_ASCEND';
      ngPlusLevel: number;
      line: string;
    }
  // v2.1 Missions, Ice Hive 10s-Defrost-5, Desktop Nectar Treat & Morpheus Carlton Events
  | {
      type: 'MISSION_CLAIMED';
      missionId: MissionId;
      title: string;
      rewardText: string;
      line: string;
    }
  | {
      type: 'DEFROST_5_BURST';
      hiveId: string;
      beeIds: string[];
      thawedCount: number;
      auto: boolean;
      line: string;
    }
  | {
      type: 'NECTAR_TREAT_DROP';
      treat: NectarTreatEntity;
      line: string;
    }
  | {
      type: 'CARLTON_REVIVE';
      beeId: string;
      hiveId: string;
      honeyBonus: number;
      frostCleared: number;
      line: string;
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
  // v2.0 Shop Draft Recruitment (卫戍刷牌征召)
  | { type: 'REFRESH_DRAFT' }
  | { type: 'TOGGLE_LOCK_DRAFT' }
  | { type: 'BUY_DRAFT_BEE'; offerId: string; targetHiveId?: string }
  // v2.0 Equipment Supply Crates & Synthesis Workshop (装备补给箱与合成工坊)
  | { type: 'OPEN_EQUIP_CRATE'; tier: EquipCrateTier }
  | { type: 'PICK_EQUIP_CHOICE'; choiceIndex: number }
  /** `itemId` is the unique `EquipInstance.id` in `equipInventory`. */
  | { type: 'EQUIP_ITEM'; beeId: string; itemId: string }
  /** `itemId` is the unique `EquipInstance.id` currently in `bee.equipIds`. */
  | { type: 'UNEQUIP_ITEM'; beeId: string; itemId: string }
  /** `itemIdA` and `itemIdB` are unique `EquipInstance.id` values in `equipInventory`. */
  | { type: 'MERGE_EQUIP'; itemIdA: string; itemIdB: string }
  /** `itemId` is the unique `EquipInstance.id` to dismantle for honey. */
  | { type: 'DISMANTLE_EQUIP'; itemId: string }
  // v2.0 Ave Mujica FEVER Manual Trigger (颂乐人偶 FEVER 狂潮)
  | { type: 'TRIGGER_FEVER'; hiveId: string }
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
  // Desktop Spatial Layout & Keeper Avatar
  | { type: 'MOVE_HIVE_POS'; hiveId: string; pos: NormalizedPos }
  | { type: 'MOVE_FLOWER_POS'; flowerId: string; pos: NormalizedPos }
  | { type: 'MOVE_AVATAR_POS'; pos: NormalizedPos }
  | { type: 'INTERACT_AVATAR' }
  // v2.0 Difficulty & Soulsborne Crisis Protocol (难度与传火受苦模式)
  | { type: 'SET_DIFFICULTY'; difficulty: DifficultyMode }
  | { type: 'KINDLE_BONFIRE' }
  | { type: 'MOVE_BONFIRE_POS'; pos: NormalizedPos }
  | { type: 'DRINK_ESTUS' }
  | { type: 'STRIKE_INVADER' }
  | { type: 'RETRIEVE_SOULS' }
  | { type: 'ASCEND_NG_PLUS' }
  // v2.1 PRTS Guided Missions, Ice Hive 10s-Defrost-5 & Interactive Desktop Nectar Treat
  | { type: 'CLAIM_MISSION'; missionId: MissionId }
  | { type: 'TRIGGER_DEFROST_5'; hiveId: string }
  | { type: 'DROP_NECTAR_TREAT'; pos: NormalizedPos }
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

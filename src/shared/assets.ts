/**
 * Shared Asset URL & Sprite ID Helpers (v2.0).
 * Works seamlessly with the custom `ark-asset://` protocol registered in `src/main/main.ts`,
 * serving files directly from `<projectRoot>/assets/` (owned by `designer`).
 */

import type {
  AvatarId,
  BeeEntity,
  BeeType,
  CoreCovenantId,
  EquipItemId,
  FlowerType,
  HiveType,
} from './types';

export const ASSET_PROTOCOL = 'ark-asset';

export function getAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '').replace(/\\/g, '/');
  return `${ASSET_PROTOCOL}://local/${clean}`;
}

export function getSpriteUrl(spriteFileOrId: string): string {
  const clean = spriteFileOrId.replace(/^sprites\//, '');
  const filename = clean.endsWith('.svg') || clean.endsWith('.png') ? clean : `${clean}.svg`;
  return getAssetUrl(`sprites/${filename}`);
}

export function getBeeSpriteId(type: BeeType, flap = false): string {
  return flap ? `bee-${type}-flap` : `bee-${type}`;
}

/**
 * Resolves the sprite ID for a specific BeeEntity, automatically using the
 * Ave Mujica masquerade bee sprite (`bee-avemujica` / `bee-avemujica-flap`)
 * for innate Ave Mujica collab member bees.
 */
export function getBeeEntitySpriteId(
  bee: Pick<BeeEntity, 'type' | 'faction' | 'aveMujicaMember'>,
  flap = false,
): string {
  if (bee.faction === 'avemujica' || bee.aveMujicaMember != null) {
    return flap ? 'bee-avemujica-flap' : 'bee-avemujica';
  }
  return getBeeSpriteId(bee.type, flap);
}

export function getHiveSpriteId(type: HiveType): string {
  return `hive-${type}`;
}

export function getFlowerSpriteId(type: FlowerType): string {
  return `flower-${type}`;
}

export const FACTION_SPRITE_IDS: Record<CoreCovenantId, string> = {
  rhodes: 'faction-rhodes',
  kjerag: 'faction-kjerag',
  victoria: 'faction-victoria',
  kazimierz: 'faction-kazimierz',
  yan: 'faction-yan',
  aegir: 'faction-aegir',
  laterano: 'faction-laterano',
  avemujica: 'faction-avemujica',
};

export function getFactionSpriteId(faction: CoreCovenantId): string {
  return FACTION_SPRITE_IDS[faction];
}

export function getFactionSpriteUrl(faction: CoreCovenantId): string {
  return getSpriteUrl(FACTION_SPRITE_IDS[faction]);
}

export const EQUIP_SPRITE_IDS: Record<EquipItemId, string> = {
  hammer: 'equip-hammer',
  shield: 'equip-shield',
  wing: 'equip-wing',
  scope: 'equip-scope',
  solvent: 'equip-solvent',
  drink: 'equip-drink',
  mask_avemujica: 'equip-mask',
  emblem_faction: 'equip-emblem',
  accel_hammer: 'equip-accel-hammer',
  molten_shield: 'equip-molten-shield',
  radiant_scope: 'equip-radiant-scope',
  gravity_piano: 'equip-gravity-piano',
  carlton_doll: 'equip-carlton',
  covenant_coin: 'equip-coin',
  dog_tag: 'equip-dogtag',
  cucumber_mortis: 'equip-cucumber',
};

export function getEquipSpriteId(itemId: EquipItemId): string {
  return EQUIP_SPRITE_IDS[itemId];
}

export function getEquipSpriteUrl(itemId: EquipItemId): string {
  return getSpriteUrl(EQUIP_SPRITE_IDS[itemId]);
}

export const AVATAR_SPRITE_IDS: Record<Exclude<AvatarId, 'custom'>, string> = {
  doctor: 'avatar-doctor',
  shu: 'avatar-shu',
  sakiko: 'avatar-sakiko',
  amiya: 'avatar-amiya',
  morpheus: 'avatar-morpheus',
};

export function getAvatarSpriteId(avatarId: AvatarId): string | null {
  if (avatarId === 'custom') return null;
  return AVATAR_SPRITE_IDS[avatarId];
}

export function getAvatarSpriteUrl(
  avatarId: AvatarId,
  customAvatarDataUrl?: string | null,
): string | null {
  if (avatarId === 'custom') {
    return customAvatarDataUrl ?? null;
  }
  return getSpriteUrl(AVATAR_SPRITE_IDS[avatarId]);
}

export const ICON_SPRITES = {
  honey: 'icon-honey',
  pollen: 'icon-pollen',
  iceHoney: 'icon-ice-honey',
  skillPoints: 'icon-point',
  elite1: 'icon-elite-1',
  elite2: 'icon-elite-2',
  heater: 'icon-heater',
  frozenBee: 'bee-frozen',
  frozenOverlay: 'overlay-frozen',
  appIcon: 'app-icon',
  // v2.0 UI & collab icons
  aveMujicaBee: 'bee-avemujica',
  aveMujicaBeeFlap: 'bee-avemujica-flap',
  fever: 'icon-fever',
  crate: 'icon-crate',
  // v2.0 Soulsborne Crisis Protocol sprites
  bonfire: 'bonfire',
  bossInvader: 'boss-invader',
  soulOrb: 'soul-orb',
  estus: 'icon-estus',
  // v2.1 Guided Missions & Interactive Desktop Nectar Treat
  treatNectar: 'treat-nectar',
  mission: 'icon-mission',
} as const;

export interface AssetManifestEntry {
  id: string;
  file: string;
  category?: string;
  width?: number;
  height?: number;
  description?: string;
}

export interface AssetManifest {
  version?: string | number;
  sprites?: Record<string, AssetManifestEntry> | AssetManifestEntry[];
}

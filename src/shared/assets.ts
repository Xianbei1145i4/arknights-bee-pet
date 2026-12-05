/**
 * Shared Asset URL & Sprite ID Helpers.
 * Works seamlessly with the custom `ark-asset://` protocol registered in `src/main/main.ts`,
 * serving files directly from `<projectRoot>/assets/` (owned by `designer`).
 */

import type { BeeType, FlowerType, HiveType } from './types';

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

export function getHiveSpriteId(type: HiveType): string {
  return `hive-${type}`;
}

export function getFlowerSpriteId(type: FlowerType): string {
  return `flower-${type}`;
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

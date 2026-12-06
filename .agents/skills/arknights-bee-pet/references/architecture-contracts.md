# Arknights Bee Pet — Architecture Contracts & Extension Checklists

Detailed reference for `SKILL.md`. Source of truth is always `src/shared/types.ts`, `src/shared/ipc.ts`, `src/shared/assets.ts`, and `src/shared/sfx.ts`.

---

## 1. Core Domain Model (v2.1)

- **Grid & Limits**: `HIVE_COLS = 4`, `HIVE_ROWS = 3`, `HIVE_SLOTS = 12`, `MAX_HIVES = 9`, `MAX_FLOWERS = 12`, `SAVE_VERSION = 2`.
- **Bee Archetypes (`BeeType`)**: `'worker' | 'swift' | 'steadfast' | 'assist' | 'precision'` (`EliteTier = 0 | 1 | 2`).
- **Hives (`HiveType`)**: `'standard' | 'farsight' | 'ice'`.
  - Ice Hive v2.1 relief: base frost `2.7/s`, automatic 10s Thermal Defrost Valve (`autoDefrostTimer` cooling up to 5 coldest/frozen bees by `-35`), plus manual 10s-CD `TRIGGER_DEFROST_5` (`defrost5CooldownUntil`, cooling up to 5 by `-45` + 5s immunity).
- **Flowers (`FlowerType`)**: `'gold' | 'sun' | 'clover' | 'frost' | 'osmanthus'`.
- **Core Covenants (`CoreCovenantId`)**: `'rhodes'` (baseline), `'kjerag'` (3/6), `'victoria'` (3/6), `'kazimierz'` (3/6), `'yan'` (3/6), `'aegir'` (3/6), `'laterano'` (3/6), `'avemujica'` (2/5 + 5 personas: `'oblivionis' | 'doloris' | 'mortis' | 'timoris' | 'amoris'`, FEVER 0→100).
- **Sub-Covenants (`SubCovenantId`, 13)**: `'swift' | 'steadfast' | 'assist' | 'precision' | 'farsight' | 'investor' | 'assault' | 'miracle' | 'solitary' | 'mastery' | 'arcane' | 'haste' | 'indomitable'`.
- **Equipment (`EquipItemId`, 16)**:
  - Base→Advanced (6): `hammer`, `shield`, `wing`, `scope`, `solvent`, `drink`.
  - Faction Tag (2): `mask_avemujica`, `emblem_faction` (`targetFaction`).
  - Combo Mythics (5): `accel_hammer` (`hammer+wing`), `molten_shield` (`shield+solvent`), `radiant_scope` (`scope+wing`), `gravity_piano` (`mask_avemujica+wing`), `carlton_doll` (`shield+mask_avemujica`, Morpheus 90% frost transfer → `carltonCharge` 0..100 → `CARLTON_REVIVE`).
  - Consumables (3, destroyed on `EQUIP_ITEM`): `covenant_coin`, `dog_tag` (mergeable 2× to advanced), `cucumber_mortis`.
  - **Inventory Invariant**: `snapshot.equipInventory` holds ALL owned `EquipInstance` objects. Equipped items are those whose `id` appears in some `bee.equipIds` (`E0=1 / E1=2 / E2=3`). All item actions (`EQUIP_ITEM`, `UNEQUIP_ITEM`, `MERGE_EQUIP`, `DISMANTLE_EQUIP`) pass **`EquipInstance.id`** (unique instance ID).
- **Tech Tree (`TechNodeId`, 18 nodes / 30 pts)**: 15 v1 nodes + `draft_expansion` (`bees`), `avemujica_protocol` (`elite`), `equip_workshop` (`hives`).
- **Keeper Avatars (`AvatarId`, 6)**: `'doctor' | 'shu' | 'sakiko' | 'amiya' | 'morpheus' | 'custom'` (`customAvatarDataUrl` resized client-side to ≤128×128 PNG/WebP data URL).
- **Difficulty & Soulsborne (`DifficultyMode`, `SoulsState`)**: `'casual'` (`0.85×` price, `0.65×` frost), `'standard'` (`1.50×` price, `1.0×` frost, early-game pacing ramp), `'souls'` (`2.40×` price, `1.50×` frost, `1.30×` yield, Bonfire decay/kindling, 3-charge Estus Flask, Dark Spirit Giant Hornet Invasion + click parry `STRIKE_INVADER`, 90s Lost Souls Orb `RETRIEVE_SOULS`, `ASCEND_NG_PLUS`).
- **PRTS Missions (`MissionId`, 12)**: `m_pet_bee`, `m_buy_point_tech`, `m_swift_8way`, `m_garden_squad`, `m_evolve_e1`, `m_equip_forge`, `m_ice_hive`, `m_defrost_5`, `m_nectar_treat`, `m_avemujica_fever`, `m_switch_avatar`, `m_souls_trial`.
- **Desktop Nectar Treat (`NectarTreatEntity`)**: `DROP_NECTAR_TREAT { pos }` (20s CD, 15s duration, `+40%` speed, up to 15 nibbles).

---

## 2. Step-by-Step Extension Checklists

### Adding a New Equipment Item (or Combo Mythic)
1. `src/shared/types.ts`: Add ID to `EquipItemId` (and any per-bee meter to `BeeEntity` / `BeeComputedStats`).
2. `src/shared/assets.ts`: Map ID in `EQUIP_SPRITE_IDS` to `'equip-<slug>'`.
3. `assets/sprites/equip-<slug>.svg` (16×16, `shape-rendering="crispEdges"`) + add entry in `assets/manifest.json`.
4. `src/engine/catalog.ts`: Add to `GAME_CATALOG.equips` (and `GAME_CATALOG.equipRecipes` if Combo Mythic).
5. `src/engine/equipment.ts` & `src/engine/synergy.ts` / `src/engine/index.ts`: Implement stat bonuses, crate drop weights, merge logic, and harvest/tick procs.
6. `src/desktop/` & `src/ui/`: Add any custom VFX/orbit sprite in `world.ts`/`vfx.ts` and inspector meter in `BeeInspector.tsx`.
7. `src/engine/engine.test.ts`: Add unit test covering equip, merge, effect, and save round-trip.

### Adding a New Keeper Avatar
1. `src/shared/types.ts`: Add ID to `AvatarId`.
2. `src/shared/assets.ts`: Map ID in `AVATAR_SPRITE_IDS` to `'avatar-<slug>'`.
3. `assets/sprites/avatar-<slug>.svg` (24×24, `shape-rendering="crispEdges"`) + register in `assets/manifest.json`.
4. `src/engine/catalog.ts`: Add `AvatarCatalogEntry` (name, title, factionTag, quote, 5 chatter lines, accentColor, spriteId).
5. `src/desktop/sprites.ts` & `src/desktop/vfx.ts`: Add fallback palette + themed `AVATAR_CHEER` particles.
6. `src/ui/utils/format.ts`: Add ID to `AVATAR_ORDER` (automatically appears in `ArchiveView` & `TopBar` quick switcher).

### Adding a New PRTS Guided Mission
1. `src/shared/types.ts`: Add ID to `MissionId` (and any new `GameStats` counter as optional).
2. `src/engine/missions.ts`: Add definition (`title`, `description`, `targetTab`, `target`, `rewardText`, progress evaluator, reward grant in `claimMission`).
3. `src/engine/engine.test.ts`: Verify progress calculation and `CLAIM_MISSION` idempotency.

### Adding a New Core/Sub Covenant or Bee Archetype
1. `src/shared/types.ts` + `src/shared/assets.ts`: Extend union, add `faction-<id>.svg` (16×16) or `bee-<id>.svg` + `bee-<id>-flap.svg` (20×20) in `assets/sprites/` + `assets/manifest.json`.
2. `src/engine/catalog.ts`, `src/engine/synergy.ts`, `src/engine/copy.ts`, `src/engine/index.ts`: Add catalog metadata, threshold formulas, draft roll weights, and voice lines.
3. `src/desktop/` & `src/ui/`: Verify sprite preload, aura/VFX rendering, and Synergy Bar/Codex display.

### Adding a New Web Audio SFX
1. `src/shared/sfx.ts`: Add literal to `SfxKind`, optional throttle in `MIN_INTERVAL_MS`, and oscillator/noise synthesis branch in `playSfx()`.
2. Trigger via `playSfx(kind, snapshot.settings)` in `src/desktop/` or `src/ui/` (dedup if both windows receive the same broadcast event).

---

## 3. Packaging, Electron & Visual QA Tips

- **Build Pipeline (`scripts/build.mjs`)**: Compiles 4 esbuild targets (`dist/main/main.js`, `dist/main/preload.js`, `dist/renderer/desktop.js` + `.css`, `dist/renderer/ui.js` + `.css`) in ~150ms. No Vite/Webpack server needed.
- **Electron Download Mirror (China)**: If setting up on a fresh machine where GitHub releases are slow:
  `$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'; node .\node_modules\electron\install.js`
- **Custom Windows Icon**: `scripts/package.mjs` rasterizes `assets/sprites/app-icon.svg` (24×24 `<rect>` grid) into a crisp 6-size (`16–256px`) PNG-in-ICO `build/app-icon.ico` and stamps it + PE version metadata onto `ArknightsBeePet.exe` via `rcedit`.
- **Visual QA Isolation**: When launching Electron for automated screenshots, always pass `--user-data-dir=<tempDir>` so you never touch `%APPDATA%\arknights-bee-pet\save.json`, and verify `0` console errors, `0` failed `ark-asset://` images (`naturalWidth > 0`), and `scrollWidth <= clientWidth` at `1180×760` and `960×620`.

---
name: arknights-bee-pet
description: >-
  Architecture handbook, invariants, extension recipes, and release runbook for the
  Arknights Bee Desktop Pet game (`arknights-bee-pet`, PRTS 罗德岛桌面蜂群协议).
  Use this skill whenever modifying, extending, debugging, visually verifying,
  packaging, or publishing a GitHub Release for `arknights-bee-pet`.
---

# Arknights Bee Desktop Pet (`arknights-bee-pet`)

Windows transparent desktop pet + Arknights PRTS strategy idle game built with **Electron 45 + TypeScript 5.8 + esbuild 0.25 + React 19 (PRTS Panel) + HTML5 Canvas (Desktop Overlay) + Node built-in `node --test`**.

- **Workspace**: `C:\Users\xianbei\.gemini\antigravity\scratch\arknights-bee-pet`
- **GitHub Repo**: `https://github.com/Xianbei1145i4/arknights-bee-pet`
- **Full Design Specs**: `docs/GAME_DESIGN.md` (v1 core) · `docs/GAME_DESIGN_V2.md` (v2.0 covenants/equips/Ave Mujica/avatars/Soulsborne + §9 v2.1 missions/SFX/defrost-5/treat/Morpheus) · `docs/ARCHITECTURE.md`
- **Detailed Contracts & Extension Checklists**: [references/architecture-contracts.md](./references/architecture-contracts.md)

## Module Map & Strict Boundaries

| Directory | Responsibility | Rules |
| :--- | :--- | :--- |
| `src/shared/` | `types.ts`, `ipc.ts`, `assets.ts`, `sfx.ts` | Single source of truth for types, IPC channels, sprite helpers, Web Audio SFX. Pure TS (no Electron). |
| `src/main/` | `main.ts`, `preload.ts`, `storage.ts`, `trayIcon.ts` | Authoritative `GameEngine` host (5 Hz tick, 15s auto-save), dual BrowserWindows, `ark-asset://` protocol, click-through IPC, Tray, `--smoke-test`. |
| `src/engine/` | `index.ts`, `catalog.ts`, `synergy.ts`, `equipment.ts`, `pricing.ts`, `missions.ts`, `copy.ts`, `engine.test.ts` | **Pure TypeScript ONLY** — zero `electron`, `window`, or `document` imports. Exports `createGameEngine(saved?)`. |
| `src/desktop/` | `index.ts`, `world.ts`, `sprites.ts`, `vfx.ts`, `hud.ts`, `types.ts`, `overlay.css` | 60 FPS transparent click-through Canvas overlay, sprite preloader, VFX, desktop drag/click interactions, Mini HUD. |
| `src/ui/` | `index.tsx`, `App.tsx`, `panel.css`, `components/*`, `views/*`, `utils/format.ts` | Frameless React 19 PRTS management terminal (6 tabs: `hives`, `shop`, `armory`, `tech`, `flowers`, `archive`). |
| `assets/` | `manifest.json`, `sprites/*.svg` (67 `crispEdges` pixel-art SVGs) | Derived from Swarm pixel-art bee DNA (`#451c1e` outline). Served via `ark-asset://local/...`. |
| `scripts/` | `build.mjs`, `test.mjs`, `package.mjs` | `<200ms` esbuild 4-bundle build, auto-discovered `node --test` runner, zero-Node Windows portable zip builder. |

## Non-Negotiable Invariants

1. **Windows Click-Through**: Overlay starts with `setIgnoreMouseEvents(true, { forward: true })`. `src/desktop/index.ts` toggles `window.arkBee.setOverlayInteractive(true)` ONLY while hovering interactive hitboxes (`invader > lostSouls > airdrop > bee > avatar > bonfire > hive > flower` or Mini HUD) or dragging, and immediately restores `false` on empty desktop or when `clickThroughLock` is true.
2. **Pure Engine Isolation**: Never import Electron or DOM globals inside `src/engine/`. All simulation math must run headlessly under `npm test`.
3. **Lossless Save Migration (`v1 → v2 → v2.1`)**: `src/main/storage.ts` accepts legacy `version: 1` and `version: 2` saves. New persisted fields on `GameSaveData`, `BeeEntity`, `HiveEntity`, `DesktopSettings`, and `GameStats` MUST stay optional or receive safe defaults inside `createGameEngine(saved)`.
4. **Packaged vs Dev Path Resolution**: When `app.isPackaged === true`, runtime files resolve from `app.getAppPath()` (`resources/app/`), while `portable.flag` and `save/save.json` resolve from `path.dirname(process.execPath)` (next to `ArknightsBeePet.exe`).
5. **Custom Asset Protocol**: Always load sprites via `window.arkBee.assetUrl(...)` / `src/shared/assets.ts` (`ark-asset://local/sprites/<id>.svg`). Keep `ctx.imageSmoothingEnabled = false` on canvas and `image-rendering: pixelated` in CSS.
6. **PRTS UI Layering & Viewport Hygiene**: Keep `.synergy-svg-overlay` at `z-index: 8` strictly below `.cell-sprite-stage` / `.cell-info` (`z-index: 14–18`); never put a trapping `z-index` on `.grid-cell.is-selected`. Verify zero horizontal overflow at both `1180×760` and `960×620`.
7. **Web Audio Rate-Limiting**: Route all SFX through `playSfx(kind, settings)` in `src/shared/sfx.ts` so headless tests/muted users no-op safely and bursts never clip.
8. **Windows `start.bat` Safety**: Keep CRLF line endings + `"%~dp0."` (trailing dot prevents `CommandLineToArgvW` from escaping the closing quote on `%~dp0`'s trailing backslash).

## Quick Extension Recipes

See [references/architecture-contracts.md](./references/architecture-contracts.md) for field-by-field checklists. Always follow this order:

1. **Contracts first (`src/shared/`)**: Update unions/interfaces in `types.ts`, sprite maps in `assets.ts`, IPC in `ipc.ts`, or sound kinds in `sfx.ts`.
2. **Assets (`assets/`)**: Add `crispEdges` pixel-art SVG under `assets/sprites/` (20×20 bees/flowers, 24×24 hives/avatars/bosses, 16×16 icons/equips/factions) and register it in `assets/manifest.json`.
3. **Simulation (`src/engine/`)**: Update `catalog.ts` / `copy.ts` / `pricing.ts` / `equipment.ts` / `synergy.ts` / `missions.ts` / `index.ts`, add default migration handling, and add unit tests in `src/engine/engine.test.ts`.
4. **Renderers (`src/desktop/`, `src/ui/`)**: Wire rendering, hit-testing/click-through, SFX triggers, and PRTS UI views.

## Validation & Release Runbook

Run all commands from `C:\Users\xianbei\.gemini\antigravity\scratch\arknights-bee-pet`:

```powershell
# 1. Full static, bundle & unit test gate (must pass with 0 errors)
npm run check

# 2. Full Electron main + overlay + panel IPC & ark-asset:// smoke test
npm run smoke

# 3. Build standalone Windows x64 portable zip (outputs release/ArknightsBeePet-v<ver>-win-x64.zip)
npm run package
```

### Isolated Portable Package Verification (Before Every Release)
1. Extract `release/ArknightsBeePet-v<ver>-win-x64.zip` into a clean temp folder **outside the repo**.
2. Confirm `resources/app/` contains ONLY `package.json`, `dist/` (no `.map`), `renderer/`, `assets/` — zero `node_modules/`, `src/`, `save/`, or `default_app.asar`.
3. Launch with stripped PATH (`PATH=C:\Windows\System32;C:\Windows`) to guarantee zero Node.js dependency:
   ```powershell
   $env:PATH = 'C:\Windows\System32;C:\Windows'
   & "<temp>\ArknightsBeePet-v<ver>-win-x64\ArknightsBeePet.exe" --smoke-test
   ```
   Verify exit code `0`, `SMOKE_TEST_OK`, `isPackaged: true`, `portableMode: true`, `portableSaveVerified: true`, `spriteStatus: 200`, `manifestStatus: 200`, and `save\save.json` created next to `ArknightsBeePet.exe`. Delete the temp folder afterward.

### GitHub Release Publishing
1. Confirm `git status` is clean of build artifacts (`node_modules/`, `dist/`, `build/`, `release/`, `save/`, `*.zip` are gitignored).
2. Bump `"version"` in `package.json`, update `游玩说明.txt` in `scripts/package.mjs` and `README.md`, commit & push `main`.
3. Publish release with `gh` CLI (`C:\Program Files\GitHub CLI\gh.exe`):
   ```powershell
   gh release create v<ver> "release/ArknightsBeePet-v<ver>-win-x64.zip" --title "v<ver> — PRTS 罗德岛桌面蜂群协议（Windows 免环境绿色版）" --notes "<Chinese release notes incl. v1/v2 save\save.json carry-over>"
   gh release view v<ver>
   ```

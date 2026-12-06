# 罗德岛蜂群协议（Arknights Bee Pet）系统架构与接口契约

> 本文档由 `architect` 维护，定义技术栈、进程边界、目录文件所有权、核心状态/事件/动作契约与构建验证流程，确保 `engine`、`desktop`、`ui` 三位实现者在**零文件冲突**的前提下并行开发。游戏数值与玩法规范以 [`docs/GAME_DESIGN.md`](./GAME_DESIGN.md) 为准。

---

## 1. 技术栈选型与理由

| 层级 | 选型 | 选型依据 |
| :--- | :--- | :--- |
| **桌面壳与透明层** | **Electron 45**（Windows x64） | 原生支持透明无边框置顶窗体（`transparent: true`, `frame: false`, `alwaysOnTop: true`）以及 **Windows 精准鼠标穿透**（`setIgnoreMouseEvents(true, { forward: true })`），空白桌面区域完全穿透，悬停到蜜蜂/蜂箱/花朵/胶囊时毫秒级恢复交互。 |
| **桌宠渲染层 (`desktop`)** | **HTML5 Canvas + TypeScript + CSS** | 60 FPS 丝滑飞行轨迹、像素风 SVG 锐利缩放（`imageSmoothingEnabled = false`）、粒子与冰块特效、自定义命中检测与拖拽。 |
| **PRTS 管理终端 (`ui`)** | **React 19 + TypeScript + CSS + SVG** | 适合高频刷新（5 Hz 状态推送）且结构复杂的《明日方舟》PRTS 多标签界面（3×3 蜂箱总览、4×3 战术网格与 SVG 羁绊连线、采购中心、15 节点协议研发加点树、精英化面板、花圃与档案）。 |
| **核心模拟层 (`engine`)** | **纯 TypeScript（零 Electron/DOM 依赖）** | 运行于 Electron 主进程，提供单一真相源；可直接在 Node 中通过 `npm test` 进行毫秒级单元测试。 |
| **构建与校验** | **esbuild 0.25 + TypeScript 5.8 + Node built-in `node --test`** | 全量 4 个 bundle 构建 `< 300ms`，零 Webpack/Vite 路径适配坑；严格 `tsc --noEmit` 守住模块边界类型契约。 |
| **启动方式** | **`start.bat` 一键无黑框启动** | 自动检测并按需构建，直接拉起 `electron.exe` 图形进程，不残留命令行黑窗；支持根目录放置 `portable.flag` 切换便携存档目录便于打包分享给朋友。 |

---

## 2. 进程架构与数据流

```mermaid
flowchart LR
    subgraph Main["Electron 主进程 (src/main/)"]
        ENG["GameEngine (src/engine/)\n5Hz Tick + Action Reducer"]
        SAVE["storage.ts\n15s 自动存档 + 离线结算"]
        PROTO["ark-asset:// 协议\n直读 assets/"]
        TRAY["Windows 系统托盘\n置顶/穿透锁/隐藏/退出"]
    end

    subgraph Overlay["透明桌宠窗体 (renderer/overlay.html -> src/desktop/)"]
        CANVAS["60fps Canvas 飞行与互动\n点击穿透动态切换"]
    end

    subgraph Panel["PRTS 管理终端 (renderer/panel.html -> src/ui/)"]
        REACT["React 19 PRTS 界面\n3x3 / 4x3 / 商城 / 加点 / 精一精二"]
    end

    ENG -- "IPC STATE_BROADCAST\n{ snapshot, events }" --> CANVAS
    ENG -- "IPC STATE_BROADCAST\n{ snapshot, events }" --> REACT
    CANVAS -- "IPC DISPATCH(action)\nSET_OVERLAY_INTERACTIVE\nOPEN_PANEL" --> Main
    REACT -- "IPC DISPATCH(action)\n窗口最小化/隐藏" --> Main
    PROTO -. "ark-asset://local/sprites/*.svg" .-> CANVAS
    PROTO -. "ark-asset://local/sprites/*.svg" .-> REACT
    ENG <--> SAVE
```

### 关键架构决策
1. **模拟引擎常驻主进程**：关闭或隐藏 PRTS 管理终端时，主进程模拟与透明桌面层照常运行，蜜蜂继续采蜜、酿蜜、冰蜂巢继续计寒。点击面板关闭按钮仅隐藏面板；彻底退出通过系统托盘右键菜单或显式调用 `window.arkBee.quitApp()`。
2. **自定义资产协议 `ark-asset://local/<relPath>`**：直接安全映射 `<projectRoot>/assets/`，无需复制文件，无 `file://` CORS 报错。统一通过 `window.arkBee.assetUrl('sprites/bee-worker.svg')` 或 `src/shared/assets.ts` 中的 `getSpriteUrl(...)` 获取 URL。
3. **归一化桌面坐标（`NormalizedPos`）**：所有蜂箱与花朵坐标以主显示器 `workArea` 的 `[0, 1]` 归一化坐标保存（例如 `{ x: 0.84, y: 0.82 }`），自动适配 1080p/2K/4K 与 Windows DPI 缩放，且始终位于任务栏上方。

---

## 3. 目录结构与并行文件所有权（严格边界）

> **铁律**：每位实现者**只能**创建/修改自己归属目录下的文件。共享契约 `src/shared/*` 与 `src/main/*` 属于 `architect`，若确需新增字段请先在消息板 `@coordinator` / `@architect` 协调。

| 目录 / 文件 | 所有者 | 说明 |
| :--- | :--- | :--- |
| `package.json`, `tsconfig.json`, `.gitignore`, `start.bat`, `scripts/*`, `renderer/*.html`, `docs/ARCHITECTURE.md` | `architect` | 项目脚手架、构建与测试脚本、HTML 壳、启动器、架构文档 |
| `src/shared/types.ts`, `src/shared/ipc.ts`, `src/shared/assets.ts` | `architect`（冻结契约） | 全部领域类型、Action/Event/Snapshot 协议、IPC 桥接类型、资产 URL 工具 |
| `src/main/main.ts`, `src/main/preload.ts`, `src/main/storage.ts`, `src/main/trayIcon.ts` | `architect` | Electron 主进程、双窗体管理、点击穿透控制、托盘、存档、tick 循环、`--smoke-test` |
| `docs/GAME_DESIGN.md`, `assets/**` | `designer` | 游戏设计文档、像素风 SVG 精灵与 `assets/manifest.json`（实现者只读，切勿修改） |
| **`src/engine/**`** | **`engine`** | 纯 TS 模拟引擎、数值表、4×3 邻格羁绊计算、冰霜物理、商店/加点/精英化/空投/离线结算与单元测试 `*.test.ts` |
| **`src/desktop/**`** | **`desktop`** | 透明桌宠 60fps Canvas 渲染、像素精灵加载与双帧振翅动画、蜜蜂飞行、冰块特效、拖拽/抚摸/解冻/空投点击、浮动数字与 PRTS 气泡、点击穿透切换 |
| **`src/ui/**`** | **`ui`** | Arknights PRTS 管理终端 React 19 UI：顶栏与货币条、3×3 蜂箱总览、4×3 战术编队与 SVG 羁绊连线、干员详情与精一/精二晋升、采购中心、协议研发加点树、生态花圃、干员档案/设置、离线回归简报 |

---

## 4. 模块接口与实现契约

### 4.1 公共类型与常量（`src/shared/types.ts`）
- 网格常量：`HIVE_COLS = 4`, `HIVE_ROWS = 3`, `HIVE_SLOTS = 12`, `MAX_HIVES = 9`, `MAX_FLOWERS = 12`。
- 职业与阶段：`BeeType = 'worker' | 'swift' | 'steadfast' | 'assist' | 'precision'`，`EliteTier = 0 | 1 | 2`。
- 蜂箱与花卉：`HiveType = 'standard' | 'farsight' | 'ice'`，`FlowerType = 'gold' | 'sun' | 'clover' | 'frost' | 'osmanthus'`。
- 研发节点：`TechNodeId`（15 个节点、总计 24 研发点数，分 4 条分支 `bees | elite | hives | logistics`，与 `docs/GAME_DESIGN.md` 第 7.2 节逐一对应）。
- 每次主进程向渲染层推送的载荷为 `GameStateBroadcast = { snapshot: GameSnapshot; events: GameEvent[] }`。

### 4.2 `engine` 实现契约（`src/engine/`）
- **必须保持入口导出**：`src/engine/index.ts` 导出 `createGameEngine(saved?: GameSaveData): IGameEngine`。
- **必须实现 `IGameEngine` 全部方法**：
  - `getSnapshot(): GameSnapshot` — 返回完整不可变快照，包含精确计算好的 `rates`、`computedHives`（含 `swiftCount`、`swiftTier3Active`、`synergyLinks`）、`computedBees`（含 `effectiveSpeedMult`、`effectiveCycleSec`、`frostState`、`netFrostPerSec`、`estHoneyPerSec` 等）、动态 `pricing`、`catalog`、`recentLogs` 与 `offlineReport`。
  - `exportSave(): GameSaveData` — 可直接 JSON 序列化的存档快照。
  - `tick(dtSec: number, now?: number): GameEvent[]` — 推进每只已部署蜜蜂的 `tripProgress`（0→1）、目标花卉亲和权重抽选、采蜜结算（蜂蜜/花粉/冰蜂蜜/暴击/工蜂 E2 驱寒）、冰蜂巢寒冷累积与冻结/恒温自动解冻、暖炉热能脉冲与轻拍冷却、可露希尔蜜糖空投刷新与过期，返回本 tick 产生的离散事件数组。
  - `dispatch(action: GameAction, now?: number): ActionResult` — 完整处理 `src/shared/types.ts` 定义的全部 24 种 `GameAction`（采购点数、招募/退役、建箱/改型、装暖炉、种花/除花、研发加点、4×3 落位/换位/下场、精一/精二晋升、暖炉开关/热能脉冲、智能互动 `INTERACT_BEE`、单独解冻/抚摸、轻拍冰蜂巢、领取空投、移动蜂箱/花朵坐标、设置更新、暂停/继续、关闭离线报告、重置存档）。
  - `applyOfflineProgress(elapsedSec: number, now?: number): OfflineReport | null` — 超过 60s 时按最高 8h × 0.75 期望结算，冰蜂巢寒冷上限 70。
- **纯净约束**：禁止导入 `electron` 或访问 `window`/`document`。
- **测试要求**：在 `src/engine/` 下编写 `*.test.ts`（使用 `node:test` + `node:assert/strict`），覆盖 4×3 邻格算法、灵巧 <3 只 4 向 vs ≥3 只 8 向升级、坚守抗寒护盾与冰蜂巢冻结/解冻、助力蜂蜜与花粉增幅、精准暴击与 E2 共享、远见蜂箱 1.65× 与光环 ×1.15、商城阶梯定价、研发加点前置条件校验、E1/E2 晋升、蜂箱上限扩展至 9 及离线收益。

### 4.3 `desktop` 实现契约（`src/desktop/`）
- **入口文件**：`src/desktop/index.ts`（必须 `import './overlay.css'`，esbuild 自动输出 `dist/renderer/desktop.js` 与 `dist/renderer/desktop.css`）。
- **挂载节点**：`renderer/overlay.html` 内置 `<canvas id="pet-canvas">` 与 `<div id="overlay-hud">`。
- **点击穿透协议（极其重要！）**：
  - 鼠标在透明空白区时**必须**调用 `window.arkBee.setOverlayInteractive(false)`；
  - 当指针进入任意蜂箱、花朵、飞行蜜蜂、空投蜜罐或悬浮 PRTS 胶囊的命中区域，或处于拖拽过程中时，调用 `window.arkBee.setOverlayInteractive(true)`；
  - 监听 `window` 的 `mousemove` 做实时命中检测（Electron 在 `{ forward: true }` 下持续转发 `mousemove`）；若 `snapshot.settings.clickThroughLock === true`，隐藏悬浮交互高亮以提示已锁穿透。
- **像素精灵加载**：使用 `window.arkBee.assetUrl('sprites/<id>.svg')` 加载 `Image` 对象并缓存；绘制前设置 `ctx.imageSmoothingEnabled = false`。双帧振翅交替使用 `bee-<type>.svg` 与 `bee-<type>-flap.svg`；冰冻状态叠加/切换 `bee-frozen.svg`。若某个 SVG 暂未找到（404），降级绘制像素风格占位图形，绝不抛出未捕获异常。
- **飞行与交互**：
  - 根据 `bee.tripProgress`（`0..0.45` 从 `hive.pos` 弧线飞向 `flower.pos`，`0.45..0.55` 在花上盘旋采蜜，`0.55..1.0` 满载返回蜂箱）并在 60fps 帧间用 `effectiveCycleSec` 平滑外推插值，保证丝滑飞行；冻结（`frost >= 100`）时蜜蜂定格并结冰块！
  - 左键点击蜜蜂：`dispatch({ type: 'INTERACT_BEE', beeId })`（有寒意自动搓暖解冻，正常则抚摸跳爱心掉蜂蜜）。
  - 单击冰蜂巢：`dispatch({ type: 'PAT_HIVE', hiveId })`；双击任意蜂箱：`window.arkBee.openPanel({ tab: 'hives', hiveId })`。
  - 长按拖拽蜂箱/花朵（当 `!snapshot.settings.layoutLocked`）：实时更新画面并在松手时 `dispatch({ type: 'MOVE_HIVE_POS' | 'MOVE_FLOWER_POS', ... })`。
  - 点击飘落空投：`dispatch({ type: 'CLAIM_AIRDROP' })`。
  - 响应 `events`：渲染飘字（`+蜂蜜`/`CRIT!`）、爱心、敲冰碎屑与 PRTS/干员气泡（遵守 `settings.showSpeechBubbles`）。

### 4.4 `ui` 实现契约（`src/ui/`）
- **入口文件**：`src/ui/index.tsx`（必须 `import './panel.css'`，挂载到 `#ui-root`）。
- **无边框顶栏**：保留 `-webkit-app-region: drag` 拖拽标题栏与 `-webkit-app-region: no-drag` 的最小化 (`minimizePanel`)、最大化 (`toggleMaximizePanel`)、隐藏 (`hidePanel`) 按钮。
- **导航响应**：订阅 `window.arkBee.onFocusHive(({ tab, hiveId }) => ...)`，支持从桌面双击蜂箱直达对应蜂箱的 4×3 棋盘。
- **核心界面模块**：
  1. **顶栏常驻资源条**：蜂蜜（含 `/s`）、花粉（含 `/s`）、冰蜂蜜（含 `/s`）、研发点数、快速前往采购中心/协议研发按钮与 PRTS 实时播报条。
  2. **蜂巢编队 (`hives`)**：
     - 左侧 3×3 蜂箱总览（最多 9 格，显示各箱类型、蜜蜂数/12、冰蜂巢低温警报红点、点击切换选中蜂箱，空位可快捷建箱）；
     - 中央 **4×3（12 格）战术编队棋盘**：直接读取 `snapshot.computedHives[hiveId].synergyLinks` 绘制 SVG 发光羁绊连线（灵巧青线 + 三阶 8 向共振徽章、助力紫金线、坚守暖橙护盾线、精准猩红线）；支持拖拽或点击交换格位（`SWAP_SLOTS` / `PLACE_BEE` / `UNASSIGN_BEE`）；冰蜂巢顶部提供**源石暖炉开关**、**热能脉冲按钮**与单蜂一键搓暖；
     - 下方待命蜂仓（`hiveId === null` 的蜜蜂，可一键放入空位）与右侧**蜜蜂干员详情 & 精英化晋升卡**（E0→E1→E2 成本与一键晋升、实时 Buff 明细、退役遣返）。
  3. **采购中心 (`shop`)**：研发点数采购（蜂蜜阶梯价 + 解锁冰蜂巢后的冰蜂蜜特供兑换）、干员招募区（未解锁显示需前往协议研发加点）、蜂箱建造/改型与源石暖炉加装区。
  4. **协议研发 (`tech`)**：4 条分支（卫戍蜂群 / 精英化 / 基建与温控 / 蜂箱扩充）共 15 节点可视化加点树，清晰标示已解锁/可解锁/前置未满足状态与点数消耗。
  5. **生态花圃 (`flowers`)**：展示当前已种花卉（上限 12）与生态繁茂度加成，支持购买 5 种泰拉花卉与移除换种。
  6. **干员档案与设置 (`archive`)**：5 职业蜜蜂图鉴、累计统计、桌宠设置（置顶、点击穿透锁、布局锁、隐藏桌宠、气泡开关、桌宠缩放、暂停、重置存档、退出应用）以及离线回归简报弹窗（当 `snapshot.offlineReport !== null`）。

---

## 5. 常用开发、测试与启动命令

在 `C:\Users\xianbei\.gemini\antigravity\scratch\arknights-bee-pet` 目录下运行：

```powershell
# 1. 类型检查（检查所有模块是否符合共享契约）
npm run typecheck

# 2. 编译 4 个 bundle（main / preload / desktop / ui，耗时 <300ms）
npm run build

# 3. 运行引擎单元测试（自动发现 src/engine/**/*.test.ts）
npm test

# 4. 一键全检（typecheck + build + test）
npm run check

# 5. 全链路 Electron 冒烟测试（静默启动主进程+双渲染窗体并校验 IPC 往返）
npm run smoke

# 6. 启动桌面宠 + PRTS 管理终端
npm start
# 或直接双击 Windows 一键无黑框启动脚本：
.\start.bat

# 7. 打包 Windows x64 免环境绿色版（输出至 release/ArknightsBeePet-win-x64.zip）
npm run package
```

### 便携打包与镜像说明
- 若在新的 Windows 机器首次安装 Electron 二进制较慢，可先设置国内镜像：
  `$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'; node .\node_modules\electron\install.js`
- 在项目根目录或打包后的 `ArknightsBeePet.exe` 同级目录放置空文件 `portable.flag` 后，存档将自动保存在同级 `save\save.json` 而非 `%APPDATA%`（`src/main/storage.ts` 同时兼容读取 v1 与 v2 存档，引擎在启动时无缝迁移 v1→v2）。

---

## 6. v2.0 卫戍协议全羁绊、装备系统与 Ave Mujica 联动接口契约

> v2.0 数值与文案规范详见 [`docs/GAME_DESIGN_V2.md`](./GAME_DESIGN_V2.md)，以下为 `src/shared/types.ts`、`src/shared/ipc.ts`、`src/shared/assets.ts` 的冻结类型契约（供 Stage 2 的 `engine`、`desktop`、`ui` 并行实现）。

### 6.1 核心类型与常量（`src/shared/types.ts`）
- **版本与存档迁移**：`SAVE_VERSION = 2`。`storage.ts` 放行 `version: 1` 与 `version: 2`；`engine` 加载 v1 存档时为历史蜜蜂自动补全 `faction: 'rhodes'`、`subTrait: null`、`equipIds: []`，为历史蜂箱补全 `covenantStacks: {}`、`fever: 0`、`feverActiveUntil: 0`，并初始化 `draftOffers`、`equipInventory: []` 与新增 `GameStats` 字段。
- **7 大核心盟约 + 罗德岛默认阵营（`CoreCovenantId`）**：
  `'rhodes' | 'kjerag' | 'victoria' | 'kazimierz' | 'yan' | 'aegir' | 'laterano' | 'avemujica'`
  - 阈值：`avemujica` 为 `[2, 5]`（含 5 位成员人设 `AveMujicaMemberId = 'oblivionis' | 'doloris' | 'mortis' | 'timoris' | 'amoris'`），其余核心阵营为 `[3, 6]`。
- **13 项次级盟约特质（`SubCovenantId`）**：
  `'swift' | 'steadfast' | 'assist' | 'precision' | 'farsight' | 'investor' | 'assault' | 'miracle' | 'solitary' | 'mastery' | 'arcane' | 'haste' | 'indomitable'`
- **15 件装备与 4 级品阶（`EquipItemId` / `EquipTier`）**：
  - 6 件可 2 合 1 升阶的基础装（`base -> advanced`）：`'hammer' | 'shield' | 'wing' | 'scope' | 'solvent' | 'drink'`
  - 2 件阵营/联动转职装：`'mask_avemujica' | 'emblem_faction'`（`emblem_faction` 使用 `EquipInstance.targetFaction` 指定目标阵营）
  - 4 件组合神话装（`combo`）：`'accel_hammer' | 'molten_shield' | 'radiant_scope' | 'gravity_piano'`
  - 3 件消耗品（`consumable`，装备时立即生效并销毁）：`'covenant_coin' | 'dog_tag' | 'cucumber_mortis'`
- **装备仓库单一真相源规则（重要！）**：
  - `snapshot.equipInventory: EquipInstance[]` 保存**玩家拥有的全部装备实例**（包含仓库闲置与已穿戴在蜜蜂身上的装备）。
  - 某装备 `inst` 是否穿戴中，取决于是否存在某只蜜蜂满足 `bee.equipIds.includes(inst.id)`（格位上限：`E0=1 / E1=2 / E2=3`）。
  - 所有操作实例的 Action（`EQUIP_ITEM`、`UNEQUIP_ITEM`、`MERGE_EQUIP`、`DISMANTLE_EQUIP`）中的 `itemId` / `itemIdA` / `itemIdB` 均传 **`EquipInstance.id`**（唯一实例 ID，而非 `EquipItemId`）。
- **新增 3 个科技树节点（共 18 节点 / 30 研发点数，与 `GAME_DESIGN_V2.md §4.3` 对齐）**：
  - `'draft_expansion'`（`bees` 分支，卫戍刷牌槽位 `3 → 4` + 赠 3 次免费刷新）
  - `'avemujica_protocol'`（`elite` 分支，解锁 Ave Mujica 五人组进入征召池 + 赠假面舞会面具与睦头人的黄瓜）
  - `'equip_workshop'`（`hives` 分支，解锁装备库、锻造合成台与 3 选 1 装备补给箱）
- **新增 10 种 `GameAction`**：
  - 卫戍刷牌征召：`REFRESH_DRAFT`、`TOGGLE_LOCK_DRAFT`、`BUY_DRAFT_BEE { offerId, targetHiveId? }`
  - 装备补给箱与工坊：`OPEN_EQUIP_CRATE { tier: 'standard' | 'premium' }`、`PICK_EQUIP_CHOICE { choiceIndex }`、`EQUIP_ITEM { beeId, itemId }`、`UNEQUIP_ITEM { beeId, itemId }`、`MERGE_EQUIP { itemIdA, itemIdB }`、`DISMANTLE_EQUIP { itemId }`
  - 颂乐人偶狂潮：`TRIGGER_FEVER { hiveId }`
- **新增 6 种 `GameEvent`**（外加 `HARVEST` 可选标志 `rainbow?` / `radiantLaser?` / `ammoVolley?`）：
  - `'fever_start'`、`'equip_drop'`、`'equip_merge'`、`'miracle_proc'`、`'aegir_wave'`、`'covenant_stack'`
- **计算快照扩展**：
  - `HiveComputedStats`（别名 `ComputedHive`）：新增 `activeCoreCovenants`、`activeSubCovenants`、`fever`、`feverActive`、`feverRemainingSec`、`covenantStacks`。
  - `BeeComputedStats`（别名 `ComputedBee`）：新增 `effectiveFactions`、`effectiveSubTraits`、`maxEquipSlots`、`equipBonuses`、`hasAdvancedOrComboEquip`、`visualAura`（`'none' | 'gold' | 'molten' | 'radiant' | 'gothic' | 'tidal'`）。
  - `GameCatalog`：新增 `factions`、`subCovenants`、`aveMujicaMembers`、`equips`、`equipRecipes`，供 `ui` / `desktop` 完全数据驱动渲染。
  - `ShopPricing`：新增 `draftRefreshCostHoney`、`draftSlotCount`、`equipCrateCosts`、`equipWorkshopUnlocked`、`aveMujicaUnlocked`。

### 6.2 v2.0 资产辅助函数（`src/shared/assets.ts`）
- `getBeeEntitySpriteId(bee, flap)`：对 `bee.faction === 'avemujica' || bee.aveMujicaMember != null` 自动返回 `bee-avemujica` / `bee-avemujica-flap`，其余返回对应职业像素蜂。
- `getFactionSpriteId(faction)` / `getFactionSpriteUrl(faction)`：映射 8 个阵营徽章 `faction-*.svg`。
- `getEquipSpriteId(itemId)` / `getEquipSpriteUrl(itemId)`：通过 `EQUIP_SPRITE_IDS` 精确映射全部 15 件装备图标（含 `equip-mask.svg`、`equip-emblem.svg`、`equip-coin.svg`、`equip-dogtag.svg`、`equip-cucumber.svg` 等）。
- `ICON_SPRITES` 新增 `aveMujicaBee`、`aveMujicaBeeFlap`、`fever`（`icon-fever.svg`）、`crate`（`icon-crate.svg`）。
- `PanelTabId`（`src/shared/ipc.ts`）扩展为 `'hives' | 'shop' | 'armory' | 'tech' | 'flowers' | 'archive'`，系统托盘同步提供「打开装备工坊与补给」直达入口。

### 6.3 Stage 2 并行实现要点
- **`engine` (`src/engine/**`)**：实现 v1→v2 存档迁移、7 核心盟约 + 13 次级盟约计算与 tick/harvest 联动、15 件装备词条/合成/拆解/消耗品、刷牌征召与 3 选 1 补给箱、FEVER 充能与触发、3 个新科技节点，并在 `src/engine/*.test.ts` 中覆盖全部新机制单元测试。
- **`desktop` (`src/desktop/**`)**：预加载全部新增 v2.0 精灵，按 `getBeeEntitySpriteId` 渲染 Ave Mujica 假面蜂，依据 `computedBee.visualAura` 绘制金芒/炎熔/耀光/哥特/潮汐光环，响应 `'fever_start'`（哥特音符风暴与蜂箱红紫金辉）、`'equip_drop'`、`'miracle_proc'`（彩虹蜂蜜）、`'aegir_wave'`（深海潮汐波纹）、`'HARVEST'` 的 `radiantLaser`/`ammoVolley` 粒子，并支持点击充满 FEVER 的蜂箱触发狂潮与 Ave Mujica 趣味冒泡语录。
- **`ui` (`src/ui/**`)**：在 `蜂巢编队` 展示蜂箱实时核心/次级盟约激活栏与 Ave Mujica FEVER 进度条/手动开启按钮，在干员详情卡展示阵营/次级特质与装备槽位（E0=1/E1=2/E2=3）；在 `采购中心` 集成卫戍刷牌征召（3→4 选 1 + 锁牌 + 蜂蜜刷新）；在 `装备工坊 (armory)` 提供 3 选 1 装备补给箱、2 合 1 升阶与神话组合合成台、快速穿戴/卸下/拆解；在 `协议研发` 展示新增 3 节点（共 18 节点）。

### 6.4 博士/蜂场主形象（Keeper Avatar）契约
- **可选形象（`AvatarId`）**：`'doctor' | 'shu' | 'sakiko' | 'amiya' | 'custom'`（博士、黍、丰川祥子、阿米娅、以及本地自定义图片上传）。
- **设置字段（`DesktopSettings` / 别名 `GameSettings`）**：
  - `avatarId`（默认 `'doctor'`）、`customAvatarDataUrl`（默认 `null`，UI 端上传图片后须用 Canvas 压缩为 ≤128×128 的 PNG/WebP data URL 再通过 `UPDATE_SETTINGS` 保存，避免存档膨胀）、`customAvatarName`（默认 `'自定义博士'`）、`avatarPos`（默认 `{ x: 0.70, y: 0.86 }`）、`showAvatar`（默认 `true`）。
- **目录与资产**：`GameCatalog.avatars` 提供各形象的 `AvatarCatalogEntry`（名称、称号、阵营标签、台词与互动语录）；`src/shared/assets.ts` 提供 `AVATAR_SPRITE_IDS` 与 `getAvatarSpriteUrl(avatarId, customAvatarDataUrl?)`（分别映射 `sprites/avatar-doctor.svg`、`avatar-shu.svg`、`avatar-sakiko.svg`、`avatar-amiya.svg` 或自定义 data URL；`renderer/*.html` 的 CSP `img-src` 已允许 `ark-asset:` 与 `data:`）。
- **交互与事件**：
  - `MOVE_AVATAR_POS { pos }`：桌面拖拽形象落位（受 `settings.layoutLocked` 约束）；
  - `INTERACT_AVATAR`：点击桌面形象触发短暂冷却的祝福/打气奖励，引擎发射 `AVATAR_CHEER { avatarId, text, honeyBonus, pos }`，桌面渲染像素祈福粒子 + 专属台词气泡 + 蜂蜜飘字。
  - PRTS TopBar 左侧/右侧展示当前形象像素头像，设置页（`archive`）支持切换预设形象、上传自定义头像图片、改名与显隐开关。

### 6.5 难度分级、经济调价与魂系受苦模式（Soulsborne Crisis）契约
- **三档可切换难度（`DifficultyMode = 'casual' | 'standard' | 'souls'`）**：
  - `casual`（摸鱼休闲）：物价 `0.85×`，寒速 `0.65×`，无暗灵入侵与篝火衰退。
  - `standard`（卫戍标准，默认）：物价 `1.50×`（抑制 30k 蜂蜜通胀），寒速 `1.00×`，温和可选篝火添薪（`+15%` 温暖增产），无掉魂危机。
  - `souls`（传火受苦）：物价 `2.40×`，寒速 `1.50×`，勇士收益倍率 `×1.30`，开启全套传火篝火衰退、原素蜜瓶、暗灵大黄蜂入侵弹反与 90 秒失落蜜魂拾取。
- **状态与目录（`src/shared/types.ts`）**：
  - `SoulsState` 挂在 `GameSnapshot.souls`（必填）与 `GameSaveData.souls`（可选，旧存档默认初始化为 `'standard'`、燃料 `100`、原素蜜瓶 `3/3`、`ngPlusLevel: 0`）。
  - `ShopPricing` 新增 `difficultyPriceMult`、`difficultyFrostMult`、`difficultyYieldMult`、`kindleBonfireCost`、`ngPlusCost`；`GameCatalog.difficulties` 提供 3 档难度元信息。
- **7 种 `GameAction` 与 8 种 `GameEvent`**：
  - Actions：`SET_DIFFICULTY`、`KINDLE_BONFIRE`、`MOVE_BONFIRE_POS`、`DRINK_ESTUS`、`STRIKE_INVADER`、`RETRIEVE_SOULS`、`ASCEND_NG_PLUS`。
  - Events：`BONFIRE_LIT`、`ESTUS_DRINK`、`INVADER_SPAWN`、`INVADER_PARRY`、`ENEMY_FELLED`、`HONEY_LOST`、`SOULS_RETRIEVED`、`NG_PLUS_ASCEND`。
- **资产常量（`src/shared/assets.ts` `ICON_SPRITES`）**：`bonfire`（`sprites/bonfire.svg`）、`bossInvader`（`sprites/boss-invader.svg`）、`soulOrb`（`sprites/soul-orb.svg`）、`estus`（`sprites/icon-estus.svg`）。
- **Stage 2.5 实现分工**：
  - `engine`：按难度倍率与 `NG+`（`1.65^ngPlusLevel` 物价、`1.5^ngPlusLevel` 产量）缩放全部商店/升级价格，驱动篝火燃料衰减/余烬惩罚、原素蜜瓶解冻加速、暗灵入侵/弹反/击退/抢蜜掉魂、90s 魂球跑尸与 `ASCEND_NG_PLUS`。
  - `desktop`：渲染可拖拽的桌面传火篝火（`bonfire.svg` + 火焰强度随燃料变化，左键点击 `KINDLE_BONFIRE`）、暗灵大黄蜂入侵（`boss-invader.svg` + 头顶红血条与倒计时，点击触发 `STRIKE_INVADER` 弹反 `铛!` 火星与 `ENEMY FELLED` / `HONEY LOST` 金红宽屏横幅）、90s 发光 `Lost Souls Orb`（`soul-orb.svg`，点击 `RETRIEVE_SOULS`）以及迷你 HUD 原素蜜瓶快捷按钮（`DRINK_ESTUS`）。
  - `ui`：TopBar 难度徽章与原素蜜瓶按钮、篝火/暗灵危机警报条（支持面板一键添薪、痛饮原素、弹反暗灵、拾回蜜魂），以及 `archive` / `shop` 中的难度切换卡片与 **传火周目（NG+）** 升阶面板。

### 6.6 v2.1 体验打磨、Web Audio 音效、PRTS 任务、10 秒解 5 冻结、桌面蜜糖与莫菲丝彩蛋契约
- **Web Audio 复古战术音效模块（`src/shared/sfx.ts`）**：
  - 零外部依赖纯 Web Audio API 合成器，供 `desktop` 与 `ui` 共同调用：`playSfx(kind: SfxKind, settings?: { soundEnabled?: boolean; soundVolume?: number; muted?: boolean })`。
  - 支持 17 种预设音色：`click`、`pet`、`buy`、`thaw`、`defrost5`、`evolve`、`crate`、`merge`、`fever`（哥特小调钢琴琶音）、`parry`（只狼金属弹反 `铛!`）、`bonfire`、`enemy_felled`、`honey_lost`、`estus`、`treat`、`mission`、`carlton`（莫菲丝梦境风铃）。在 Node/无头测试/静音模式下安全静默降级，内置节流防爆音。
  - `DesktopSettings` 新增 `soundEnabled`（默认 `true`）、`soundVolume`（默认 `0.45`）、`cozyFloatingText`（默认 `true`）。
- **12 步 PRTS 见习引导任务（`MissionId` / `MissionState`）**：
  - 12 个清晰阶段：`m_pet_bee`、`m_buy_point_tech`、`m_swift_8way`、`m_garden_squad`、`m_evolve_e1`、`m_equip_forge`、`m_ice_hive`、`m_defrost_5`、`m_nectar_treat`、`m_avemujica_fever`、`m_switch_avatar`、`m_souls_trial`。
  - `GameSnapshot.missions: MissionState[]` 实时汇报进度与可领奖状态，`GameSaveData.claimedMissions?: MissionId[]` 与 `GameStats` 扩展字段（`totalTreatsDropped?`、`totalDefrostPulses?`、`hasSwitchedAvatar?`）向后兼容 v1/v2 存档；通过 `CLAIM_MISSION { missionId }` 领奖并触发 `MISSION_CLAIMED`。
- **冰蜂巢减负与 10 秒脉冲解 5 冻结**：
  - 基础寒速下调约 35%（具体数值以 `docs/GAME_DESIGN_V2.md §9` 为准），每座冰蜂巢携带 `autoDefrostTimer`（每 10 秒自动解冻/降温最多 5 只最冷/冻结蜜蜂）与 `defrost5CooldownUntil`（手动按钮 `TRIGGER_DEFROST_5 { hiveId }`，10 秒冷却，立即解冻最多 5 只冻结/受寒蜜蜂并清除寒冷），发射 `DEFROST_5_BURST`。
- **桌面互动零食「源石蜜糖」（`NectarTreatEntity`）**：
  - `DROP_NECTAR_TREAT { pos }` 在桌面投放持续 15 秒的 `snapshot.nectarTreat`（发射 `NECTAR_TREAT_DROP`），附近飞行蜜蜂在桌面层主动聚拢啃食（`nibbles++`）并获得 `+40%` 速度与额外蜂蜜/花粉。
- **莫菲丝（`morpheus`）与「梦境卡尔顿玩偶」（`carlton_doll`）彩蛋**：
  - `AvatarId` 新增 `'morpheus'`（`AVATAR_SPRITE_IDS.morpheus = 'avatar-morpheus'`）；
  - `EquipItemId` 新增 `'carlton_doll'`（`EQUIP_SPRITE_IDS.carlton_doll = 'equip-carlton'`），蜜蜂新增 `carltonCharge?: number`（0..100 吸收寒冷值），满 100 触发 `CARLTON_REVIVE` 梦境爆裂产蜜并全箱降温。
  - `ICON_SPRITES` 新增 `treatNectar: 'treat-nectar'` 与 `mission: 'icon-mission'`。

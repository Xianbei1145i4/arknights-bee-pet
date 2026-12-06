import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  net,
  protocol,
  screen,
  Tray,
} from 'electron';
import { createGameEngine } from '../engine';
import { ASSET_PROTOCOL } from '../shared/assets';
import {
  IPC_CHANNELS,
  type OpenPanelOptions,
  type WindowInfo,
} from '../shared/ipc';
import type {
  GameAction,
  GameEvent,
  GameStateBroadcast,
  IGameEngine,
} from '../shared/types';
import { loadSaveFile, resolveSaveLocation, writeSaveFile } from './storage';
import { createBeeTrayIcon } from './trayIcon';

const IS_DEV = process.argv.includes('--dev');
const IS_SMOKE_TEST = process.argv.includes('--smoke-test');
const TRAY_ONLY = process.argv.includes('--tray-only');

// Resolve app root cleanly in both packaged (resources/app) and dev (project root) modes.
const APP_ROOT = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..', '..');
const ASSETS_ROOT = path.join(APP_ROOT, 'assets');
const RENDERER_ROOT = path.join(APP_ROOT, 'renderer');
const PRELOAD_PATH = path.join(APP_ROOT, 'dist', 'main', 'preload.js');

// Register custom ark-asset:// scheme BEFORE app ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: ASSET_PROTOCOL,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

// Enforce single instance during normal runs
if (!IS_SMOKE_TEST) {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
  }
}

let engine: IGameEngine;
let savePath = '';
let portableMode = false;
let overlayWin: BrowserWindow | null = null;
let panelWin: BrowserWindow | null = null;
let tray: Tray | null = null;
let tickTimer: NodeJS.Timeout | null = null;
let saveTimer: NodeJS.Timeout | null = null;
let isQuitting = false;
let lastTickMs = Date.now();
let lastOverlayInteractive = false;

function broadcastState(events: GameEvent[] = []): void {
  const payload: GameStateBroadcast = {
    snapshot: engine.getSnapshot(),
    events,
  };
  for (const win of [overlayWin, panelWin]) {
    if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.STATE_BROADCAST, payload);
    }
  }
}

function applyOverlaySettings(): void {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  const { settings } = engine.getSnapshot();

  overlayWin.setAlwaysOnTop(settings.alwaysOnTop, 'normal');

  if (settings.clickThroughLock) {
    overlayWin.setIgnoreMouseEvents(true, { forward: true });
    lastOverlayInteractive = false;
  } else {
    overlayWin.setIgnoreMouseEvents(!lastOverlayInteractive, { forward: true });
  }

  if (!IS_SMOKE_TEST) {
    if (settings.petHidden) {
      if (overlayWin.isVisible()) overlayWin.hide();
    } else if (!overlayWin.isVisible()) {
      overlayWin.showInactive();
    }
  }
}

function syncOverlayBounds(): void {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  const workArea = screen.getPrimaryDisplay().workArea;
  overlayWin.setBounds({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
  });
}

function openPanel(opts?: OpenPanelOptions): void {
  if (!panelWin || panelWin.isDestroyed()) {
    createPanelWindow();
  }
  if (!panelWin) return;

  if (opts?.hiveId) {
    engine.dispatch({ type: 'SELECT_HIVE', hiveId: opts.hiveId });
    broadcastState([]);
  }

  if (!IS_SMOKE_TEST) {
    if (panelWin.isMinimized()) panelWin.restore();
    panelWin.show();
    panelWin.focus();
  }

  if (opts && (opts.tab || opts.hiveId)) {
    panelWin.webContents.send(IPC_CHANNELS.PANEL_FOCUS_HIVE, opts);
  }
}

function saveNow(): void {
  if (IS_SMOKE_TEST || !savePath || !engine) return;
  writeSaveFile(savePath, engine.exportSave());
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const snap = engine.getSnapshot();
  const s = snap.settings;

  const menu = Menu.buildFromTemplate([
    {
      label: '打开 PRTS 管理终端',
      click: () => openPanel({ tab: 'hives' }),
    },
    {
      label: '打开装备工坊与补给',
      click: () => openPanel({ tab: 'armory' }),
    },
    { type: 'separator' },
    {
      label: '始终置顶桌宠',
      type: 'checkbox',
      checked: s.alwaysOnTop,
      click: () => {
        engine.dispatch({ type: 'UPDATE_SETTINGS', patch: { alwaysOnTop: !s.alwaysOnTop } });
        applyOverlaySettings();
        broadcastState();
        rebuildTrayMenu();
      },
    },
    {
      label: '鼠标穿透锁定（防误触）',
      type: 'checkbox',
      checked: s.clickThroughLock,
      click: () => {
        engine.dispatch({
          type: 'UPDATE_SETTINGS',
          patch: { clickThroughLock: !s.clickThroughLock },
        });
        applyOverlaySettings();
        broadcastState();
        rebuildTrayMenu();
      },
    },
    {
      label: '锁定桌面布局（禁止拖拽）',
      type: 'checkbox',
      checked: s.layoutLocked,
      click: () => {
        engine.dispatch({ type: 'UPDATE_SETTINGS', patch: { layoutLocked: !s.layoutLocked } });
        broadcastState();
        rebuildTrayMenu();
      },
    },
    {
      label: '隐藏桌面小蜜蜂',
      type: 'checkbox',
      checked: s.petHidden,
      click: () => {
        engine.dispatch({ type: 'UPDATE_SETTINGS', patch: { petHidden: !s.petHidden } });
        applyOverlaySettings();
        broadcastState();
        rebuildTrayMenu();
      },
    },
    {
      label: snap.paused ? '恢复蜂群模拟' : '暂停蜂群模拟',
      click: () => {
        engine.dispatch({ type: 'SET_PAUSED', paused: !snap.paused });
        broadcastState();
        rebuildTrayMenu();
      },
    },
    { type: 'separator' },
    {
      label: '立即存档',
      click: () => saveNow(),
    },
    {
      label: '退出罗德岛蜂群协议',
      click: () => {
        isQuitting = true;
        saveNow();
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
}

function createTray(): void {
  if (IS_SMOKE_TEST) return;
  const icon = createBeeTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip('罗德岛蜂群协议 · Arknights Bee Pet');
  tray.on('double-click', () => openPanel({ tab: 'hives' }));
  rebuildTrayMenu();
}

function createOverlayWindow(): BrowserWindow {
  const workArea = screen.getPrimaryDisplay().workArea;
  const { settings } = engine.getSnapshot();

  const win = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    transparent: true,
    frame: false,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: settings.alwaysOnTop,
    show: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(RENDERER_ROOT, 'overlay.html'));

  win.once('ready-to-show', () => {
    if (!IS_SMOKE_TEST && !engine.getSnapshot().settings.petHidden) {
      win.showInactive();
      applyOverlaySettings();
    }
  });

  if (IS_DEV) {
    win.webContents.openDevTools({ mode: 'detach' });
  }

  overlayWin = win;
  return win;
}

function createPanelWindow(): BrowserWindow {
  const icon = createBeeTrayIcon();
  const win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 960,
    minHeight: 620,
    frame: false,
    backgroundColor: '#14161a',
    icon,
    show: false,
    title: '罗德岛蜂群协议 · PRTS 桌面蜂巢终端',
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.loadFile(path.join(RENDERER_ROOT, 'panel.html'));

  win.once('ready-to-show', () => {
    if (!IS_SMOKE_TEST && !TRAY_ONLY) {
      win.show();
    }
  });

  // Hide panel instead of closing app so desktop bees continue living
  win.on('close', (e) => {
    if (!isQuitting && !IS_SMOKE_TEST) {
      e.preventDefault();
      win.hide();
    }
  });

  if (IS_DEV) {
    win.webContents.openDevTools({ mode: 'detach' });
  }

  panelWin = win;
  return win;
}

function registerAssetProtocol(): void {
  protocol.handle(ASSET_PROTOCOL, async (request) => {
    try {
      const url = new URL(request.url);
      // URL looks like ark-asset://local/sprites/bee-worker.svg
      const relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      const resolved = path.resolve(ASSETS_ROOT, relPath);
      const safePrefix = path.resolve(ASSETS_ROOT) + path.sep;
      if (!resolved.startsWith(safePrefix) && resolved !== path.resolve(ASSETS_ROOT)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!fs.existsSync(resolved)) {
        return new Response('Not Found', { status: 404 });
      }
      return net.fetch(pathToFileURL(resolved).href);
    } catch {
      return new Response('Bad Request', { status: 400 });
    }
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.GET_STATE, () => engine.getSnapshot());

  ipcMain.handle(IPC_CHANNELS.DISPATCH, (_event, action: GameAction) => {
    const result = engine.dispatch(action, Date.now());
    if (action.type === 'UPDATE_SETTINGS') {
      applyOverlaySettings();
      rebuildTrayMenu();
    } else if (action.type === 'SET_PAUSED' || action.type === 'RESET_SAVE') {
      applyOverlaySettings();
      rebuildTrayMenu();
      saveNow();
    }
    broadcastState(result.events);
    return result;
  });

  ipcMain.handle(IPC_CHANNELS.GET_WINDOW_INFO, (event): WindowInfo => {
    const display = screen.getPrimaryDisplay();
    const isOverlay = overlayWin != null && event.sender === overlayWin.webContents;
    return {
      role: isOverlay ? 'overlay' : 'panel',
      workArea: display.workArea,
      scaleFactor: display.scaleFactor,
      platform: process.platform,
      isDev: IS_DEV,
    };
  });

  ipcMain.on(IPC_CHANNELS.SET_OVERLAY_INTERACTIVE, (_event, interactive: boolean) => {
    lastOverlayInteractive = Boolean(interactive);
    if (!overlayWin || overlayWin.isDestroyed()) return;
    const { clickThroughLock } = engine.getSnapshot().settings;
    if (clickThroughLock) {
      overlayWin.setIgnoreMouseEvents(true, { forward: true });
      return;
    }
    if (lastOverlayInteractive) {
      overlayWin.setIgnoreMouseEvents(false);
    } else {
      overlayWin.setIgnoreMouseEvents(true, { forward: true });
    }
  });

  ipcMain.on(IPC_CHANNELS.OPEN_PANEL, (_event, opts?: OpenPanelOptions) => {
    openPanel(opts);
  });

  ipcMain.on(IPC_CHANNELS.HIDE_PANEL, () => {
    if (panelWin && !panelWin.isDestroyed()) panelWin.hide();
  });

  ipcMain.on(IPC_CHANNELS.MINIMIZE_PANEL, () => {
    if (panelWin && !panelWin.isDestroyed()) panelWin.minimize();
  });

  ipcMain.on(IPC_CHANNELS.TOGGLE_MAXIMIZE_PANEL, () => {
    if (!panelWin || panelWin.isDestroyed()) return;
    if (panelWin.isMaximized()) {
      panelWin.unmaximize();
    } else {
      panelWin.maximize();
    }
  });

  ipcMain.on(IPC_CHANNELS.QUIT_APP, () => {
    isQuitting = true;
    saveNow();
    app.quit();
  });
}

function startLoops(): void {
  lastTickMs = Date.now();
  tickTimer = setInterval(() => {
    const now = Date.now();
    const dtSec = Math.min(1.0, Math.max(0, (now - lastTickMs) / 1000));
    lastTickMs = now;
    const events = engine.tick(dtSec, now);
    broadcastState(events);
  }, 200);

  if (!IS_SMOKE_TEST) {
    saveTimer = setInterval(() => saveNow(), 15_000);
  }
}

async function runSmokeTest(): Promise<void> {
  const errors: string[] = [];
  const timeout = setTimeout(() => {
    console.error('SMOKE_TEST_FAIL: timeout after 15s');
    app.exit(1);
  }, 15_000);

  const wireMonitor = (win: BrowserWindow, label: string) =>
    new Promise<void>((resolve) => {
      win.webContents.on('console-message', (details) => {
        if (details.level === 'error') {
          errors.push(`[${label}] console error: ${details.message}`);
        }
      });
      win.webContents.on('render-process-gone', (_e, details) => {
        errors.push(`[${label}] crashed: ${details.reason}`);
      });
      win.webContents.once('did-finish-load', () => resolve());
    });

  const oWin = createOverlayWindow();
  const pWin = createPanelWindow();

  await Promise.all([wireMonitor(oWin, 'overlay'), wireMonitor(pWin, 'panel')]);

  // Verify preload bridge & IPC round-trip in BOTH windows
  const overlayCheck = await oWin.webContents.executeJavaScript(`
    (async () => {
      if (!window.arkBee) throw new Error('missing window.arkBee');
      const snap = await window.arkBee.getState();
      const info = await window.arkBee.getWindowInfo();
      const spriteRes = await fetch(window.arkBee.assetUrl('sprites/bee-worker.svg'));
      const manifestRes = await fetch(window.arkBee.assetUrl('manifest.json'));
      window.arkBee.setOverlayInteractive(false);
      return {
        role: info.role,
        hives: snap.hives.length,
        bees: snap.bees.length,
        honey: snap.currencies.honey,
        spriteStatus: spriteRes.status,
        manifestStatus: manifestRes.status,
      };
    })()
  `);

  const panelCheck = await pWin.webContents.executeJavaScript(`
    (async () => {
      if (!window.arkBee) throw new Error('missing window.arkBee');
      const res = await window.arkBee.dispatch({ type: 'SET_PAUSED', paused: false });
      const info = await window.arkBee.getWindowInfo();
      return { role: info.role, ok: res.ok, hiveCap: res.snapshot.hiveCap, techCount: res.snapshot.catalog.techNodes.length };
    })()
  `);

  // Drive a couple of ticks
  engine.tick(0.5, Date.now() + 500);

  // In a freshly extracted portable packaged build, verify writing & reading back save/save.json next to the .exe
  // without ever overwriting an existing player save or touching %APPDATA% during dev smoke tests.
  let portableSaveVerified = false;
  if (app.isPackaged && portableMode && savePath) {
    if (!fs.existsSync(savePath)) {
      const wrote = writeSaveFile(savePath, engine.exportSave());
      const readBack = wrote ? loadSaveFile(savePath) : null;
      portableSaveVerified = Boolean(wrote && readBack && Array.isArray(readBack.hives));
      if (!portableSaveVerified) {
        errors.push(`portable save round-trip failed at ${savePath}`);
      }
    } else {
      portableSaveVerified = Boolean(loadSaveFile(savePath));
    }
  }

  clearTimeout(timeout);

  if (errors.length > 0) {
    console.error('SMOKE_TEST_FAIL:', errors.join('; '));
    app.exit(1);
    return;
  }

  console.log(
    'SMOKE_TEST_OK',
    JSON.stringify({
      overlayCheck,
      panelCheck,
      assetsRootExists: fs.existsSync(ASSETS_ROOT),
      isPackaged: app.isPackaged,
      appPath: APP_ROOT,
      savePath,
      portableMode,
      portableSaveVerified,
    }),
  );
  app.exit(0);
}

app.on('second-instance', () => {
  openPanel({ tab: 'hives' });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (tickTimer) clearInterval(tickTimer);
  if (saveTimer) clearInterval(saveTimer);
  saveNow();
});

app.on('window-all-closed', () => {
  if (isQuitting || IS_SMOKE_TEST) {
    app.quit();
  }
});

app.whenReady().then(async () => {
  registerAssetProtocol();

  const saveLoc = resolveSaveLocation(APP_ROOT);
  savePath = saveLoc.savePath;
  portableMode = saveLoc.portable;
  const saved = IS_SMOKE_TEST ? null : loadSaveFile(savePath);
  engine = createGameEngine(saved ?? undefined);

  if (!IS_SMOKE_TEST && !saved) {
    saveNow();
  }

  if (saved && typeof saved.savedAt === 'number') {
    const elapsedSec = Math.max(0, (Date.now() - saved.savedAt) / 1000);
    if (elapsedSec > 60) {
      engine.applyOfflineProgress(elapsedSec, Date.now());
    }
  }

  registerIpcHandlers();

  if (IS_SMOKE_TEST) {
    await runSmokeTest();
    return;
  }

  createOverlayWindow();
  createPanelWindow();
  createTray();
  startLoops();

  screen.on('display-metrics-changed', () => syncOverlayBounds());
  screen.on('display-added', () => syncOverlayBounds());
  screen.on('display-removed', () => syncOverlayBounds());
});

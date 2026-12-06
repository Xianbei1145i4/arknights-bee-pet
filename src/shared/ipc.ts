/**
 * Electron IPC Channels & Preload Bridge Contract (`window.arkBee`).
 * Owned by `architect`. Used by `main`, `preload`, `desktop`, and `ui`.
 */

import type {
  ActionResult,
  GameAction,
  GameSnapshot,
  GameStateBroadcast,
} from './types';

export const IPC_CHANNELS = {
  // Renderer -> Main (invoke)
  GET_STATE: 'arkbee:get-state',
  DISPATCH: 'arkbee:dispatch',
  GET_WINDOW_INFO: 'arkbee:get-window-info',
  // Renderer -> Main (send - fire and forget)
  SET_OVERLAY_INTERACTIVE: 'arkbee:set-overlay-interactive',
  OPEN_PANEL: 'arkbee:open-panel',
  HIDE_PANEL: 'arkbee:hide-panel',
  MINIMIZE_PANEL: 'arkbee:minimize-panel',
  TOGGLE_MAXIMIZE_PANEL: 'arkbee:toggle-maximize-panel',
  QUIT_APP: 'arkbee:quit-app',
  // Main -> Renderer (push)
  STATE_BROADCAST: 'arkbee:state-broadcast',
  PANEL_FOCUS_HIVE: 'arkbee:panel-focus-hive',
} as const;

export type PanelTabId = 'hives' | 'shop' | 'armory' | 'tech' | 'flowers' | 'archive';

export interface OpenPanelOptions {
  tab?: PanelTabId;
  hiveId?: string;
}

export interface WindowInfo {
  role: 'overlay' | 'panel';
  workArea: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
  platform: string;
  isDev: boolean;
}

/**
 * Strictly typed API exposed on `window.arkBee` by `src/main/preload.ts`.
 */
export interface ArkBeeBridge {
  /** Fetch the latest full GameSnapshot immediately on mount. */
  getState(): Promise<GameSnapshot>;
  /** Dispatch a GameAction to the authoritative Main-process engine. */
  dispatch(action: GameAction): Promise<ActionResult>;
  /** Subscribe to live state snapshots & events (pushed at ~5 Hz and on every action). Returns unsubscribe fn. */
  onStateUpdate(listener: (payload: GameStateBroadcast) => void): () => void;
  /** Subscribe to panel navigation hints (e.g. double-clicking a hive on desktop focuses that hive in UI). */
  onFocusHive(listener: (opts: OpenPanelOptions) => void): () => void;
  /** Overlay only: toggle Windows click-through (`true` = capture mouse clicks/drags, `false` = pass through to desktop). */
  setOverlayInteractive(interactive: boolean): void;
  /** Open or bring to front the PRTS Management Panel, optionally focused on a tab or hive. */
  openPanel(opts?: OpenPanelOptions): void;
  /** Hide the PRTS Management Panel (desktop bees keep running!). */
  hidePanel(): void;
  /** Minimize the PRTS Management Panel. */
  minimizePanel(): void;
  /** Toggle maximize/restore on the PRTS Management Panel. */
  toggleMaximizePanel(): void;
  /** Quit the entire application cleanly (auto-saves first). */
  quitApp(): void;
  /** Get current window role & primary screen work area metrics. */
  getWindowInfo(): Promise<WindowInfo>;
  /** Resolve an asset path under `assets/` to an `ark-asset://` URL (e.g. `sprites/bee-worker.svg`). */
  assetUrl(relativePath: string): string;
}

declare global {
  interface Window {
    arkBee: ArkBeeBridge;
  }
}

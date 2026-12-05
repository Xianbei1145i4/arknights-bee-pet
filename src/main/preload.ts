import { contextBridge, ipcRenderer } from 'electron';
import { getAssetUrl } from '../shared/assets';
import {
  IPC_CHANNELS,
  type ArkBeeBridge,
  type OpenPanelOptions,
  type WindowInfo,
} from '../shared/ipc';
import type {
  ActionResult,
  GameAction,
  GameSnapshot,
  GameStateBroadcast,
} from '../shared/types';

const bridge: ArkBeeBridge = {
  getState: (): Promise<GameSnapshot> => ipcRenderer.invoke(IPC_CHANNELS.GET_STATE),

  dispatch: (action: GameAction): Promise<ActionResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.DISPATCH, action),

  onStateUpdate: (listener: (payload: GameStateBroadcast) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: GameStateBroadcast) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.STATE_BROADCAST, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.STATE_BROADCAST, handler);
    };
  },

  onFocusHive: (listener: (opts: OpenPanelOptions) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, opts: OpenPanelOptions) => {
      listener(opts);
    };
    ipcRenderer.on(IPC_CHANNELS.PANEL_FOCUS_HIVE, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.PANEL_FOCUS_HIVE, handler);
    };
  },

  setOverlayInteractive: (interactive: boolean): void => {
    ipcRenderer.send(IPC_CHANNELS.SET_OVERLAY_INTERACTIVE, Boolean(interactive));
  },

  openPanel: (opts?: OpenPanelOptions): void => {
    ipcRenderer.send(IPC_CHANNELS.OPEN_PANEL, opts ?? {});
  },

  hidePanel: (): void => {
    ipcRenderer.send(IPC_CHANNELS.HIDE_PANEL);
  },

  minimizePanel: (): void => {
    ipcRenderer.send(IPC_CHANNELS.MINIMIZE_PANEL);
  },

  toggleMaximizePanel: (): void => {
    ipcRenderer.send(IPC_CHANNELS.TOGGLE_MAXIMIZE_PANEL);
  },

  quitApp: (): void => {
    ipcRenderer.send(IPC_CHANNELS.QUIT_APP);
  },

  getWindowInfo: (): Promise<WindowInfo> => ipcRenderer.invoke(IPC_CHANNELS.GET_WINDOW_INFO),

  assetUrl: (relativePath: string): string => getAssetUrl(relativePath),
};

contextBridge.exposeInMainWorld('arkBee', bridge);

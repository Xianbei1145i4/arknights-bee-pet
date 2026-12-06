import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type { GameSaveData } from '../shared/types';

export interface SaveLocation {
  savePath: string;
  portable: boolean;
  portableRoot: string;
}

export function resolveSaveLocation(appRoot: string): SaveLocation {
  // Packaged builds look for portable.flag next to the executable; dev builds look in project root.
  const portableRoot = app.isPackaged ? path.dirname(process.execPath) : appRoot;
  const portableFlag = path.join(portableRoot, 'portable.flag');
  if (fs.existsSync(portableFlag)) {
    return {
      savePath: path.join(portableRoot, 'save', 'save.json'),
      portable: true,
      portableRoot,
    };
  }
  return {
    savePath: path.join(app.getPath('userData'), 'save.json'),
    portable: false,
    portableRoot,
  };
}

export function resolveSavePath(appRoot: string): string {
  return resolveSaveLocation(appRoot).savePath;
}

export function loadSaveFile(savePath: string): GameSaveData | null {
  try {
    if (!fs.existsSync(savePath)) return null;
    const raw = fs.readFileSync(savePath, 'utf8');
    const parsed = JSON.parse(raw) as GameSaveData;
    // Accept both v1 and v2 saves seamlessly; engine migrates v1 -> v2 on startup.
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.hives) ||
      !Array.isArray(parsed.bees) ||
      (parsed.version !== undefined && typeof parsed.version !== 'number')
    ) {
      throw new Error('Invalid save schema');
    }
    return parsed;
  } catch (err) {
    console.warn(`[storage] Failed to load save from ${savePath}:`, err);
    try {
      if (fs.existsSync(savePath)) {
        const backupPath = `${savePath}.corrupt.${Date.now()}`;
        fs.copyFileSync(savePath, backupPath);
      }
    } catch {
      // ignore backup error
    }
    return null;
  }
}

export function writeSaveFile(savePath: string, data: GameSaveData): boolean {
  try {
    const dir = path.dirname(savePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${savePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, savePath);
    return true;
  } catch (err) {
    console.error(`[storage] Failed to write save to ${savePath}:`, err);
    return false;
  }
}

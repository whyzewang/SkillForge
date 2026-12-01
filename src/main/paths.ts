import { app } from 'electron'
import { join } from 'node:path'

export const DATA_FILE_NAME = 'skillforge-data.json'
export const SETTINGS_FILE_NAME = 'skillforge-settings.json'
export const BACKUP_FILE_NAME = 'skillforge-data.bak.json'

export function dataDir(): string {
  return app.getPath('userData')
}

export function dataFilePath(): string {
  return join(dataDir(), DATA_FILE_NAME)
}

export function settingsFilePath(): string {
  return join(dataDir(), SETTINGS_FILE_NAME)
}

export function backupFilePath(): string {
  return join(dataDir(), BACKUP_FILE_NAME)
}

/** Bundled resources live in resources/ during dev and process.resourcesPath when packaged. */
export function resourcePath(fileName: string): string {
  return app.isPackaged
    ? join(process.resourcesPath, fileName)
    : join(app.getAppPath(), 'resources', fileName)
}

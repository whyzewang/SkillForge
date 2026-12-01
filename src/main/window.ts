import { app, BrowserWindow, nativeTheme, shell } from 'electron'
import { join } from 'node:path'
import type { ThemeMode } from '@shared/schema/settings'

let mainWindow: BrowserWindow | null = null

export function windowBackgroundColor(): string {
  return nativeTheme.shouldUseDarkColors ? '#070c16' : '#f5f7fb'
}

export function applyThemeToWindow(mode: ThemeMode): void {
  nativeTheme.themeSource = mode
  const win = getMainWindow()
  if (win) win.setBackgroundColor(windowBackgroundColor())
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1040,
    minHeight: 700,
    show: false,
    backgroundColor: windowBackgroundColor(),
    title: 'SkillForge',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true
    }
  })

  mainWindow = win
  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devUrl) {
    void win.loadURL(devUrl)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

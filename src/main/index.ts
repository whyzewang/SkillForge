import { app, BrowserWindow, dialog, nativeTheme } from 'electron'
import { join } from 'node:path'
import { registerIpcHandlers } from './ipc'
import { ExportImportService } from './services/exportImport'
import { initGameConfig } from './services/gameConfig'
import { ProposalApplyService } from './services/proposalApply'
import { DataStore } from './storage/dataStore'
import { SettingsStore } from './storage/settingsStore'
import {
  applyThemeToWindow,
  createMainWindow,
  getMainWindow,
  windowBackgroundColor
} from './window'

// Keep development data separate from production data.
if (!app.isPackaged) {
  app.setPath('userData', join(app.getPath('appData'), 'SkillForge-dev'))
}

const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = getMainWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })

  void app.whenReady().then(async () => {
    app.setAppUserModelId('com.skillforge.app')

    try {
      const config = await initGameConfig()
      const store = new DataStore()
      await store.init()
      const settings = new SettingsStore()
      await settings.init()
      applyThemeToWindow(settings.get().ui.theme)
      nativeTheme.on('updated', () => {
        if (settings.get().ui.theme === 'system') {
          getMainWindow()?.setBackgroundColor(windowBackgroundColor())
        }
      })
      const exportImport = new ExportImportService(store, app.getVersion())
      const proposalApply = new ProposalApplyService(store, config)

      registerIpcHandlers({
        store,
        settings,
        config,
        exportImport,
        proposalApply,
        appVersion: app.getVersion()
      })
    } catch (error) {
      dialog.showErrorBox(
        'SkillForge 启动失败',
        error instanceof Error ? error.message : String(error)
      )
      app.quit()
      return
    }

    createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}

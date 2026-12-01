import { create } from 'zustand'
import type { GameConfig } from '@shared/schema/config'
import type { DataFile } from '@shared/schema/data'
import type { BootstrapData } from '@shared/schema/ipc'
import type { PublicSettings } from '@shared/schema/settings'
import { bridge, errorMessage } from '../lib/api'

interface AppStore {
  phase: 'loading' | 'ready' | 'error'
  state: DataFile | null
  config: GameConfig | null
  settings: PublicSettings | null
  status: BootstrapData['status']
  dataPath: string
  appVersion: string
  bootError: string | null
  bootstrap: () => Promise<void>
  setData: (state: DataFile) => void
  setSettings: (settings: PublicSettings) => void
  setStatus: (status: BootstrapData['status']) => void
}

let bootPromise: Promise<void> | null = null

export const useAppStore = create<AppStore>((set) => ({
  phase: 'loading',
  state: null,
  config: null,
  settings: null,
  status: 'ok',
  dataPath: '',
  appVersion: '',
  bootError: null,

  bootstrap: async () => {
    if (bootPromise) return bootPromise
    bootPromise = (async () => {
      try {
        const result = await bridge.bootstrap()
        if (!result.ok) {
          set({ phase: 'error', bootError: result.error.message })
          return
        }
        const data = result.data
        set({
          phase: 'ready',
          state: data.state,
          config: data.config,
          settings: data.settings,
          status: data.status,
          dataPath: data.dataPath,
          appVersion: data.appVersion,
          bootError: data.status === 'corrupt' ? (data.error ?? '数据文件损坏') : null
        })
      } catch (error) {
        set({ phase: 'error', bootError: errorMessage(error) })
      }
    })()
    return bootPromise
  },

  setData: (state) => set({ state }),
  setSettings: (settings) => set({ settings }),
  setStatus: (status) => set({ status })
}))

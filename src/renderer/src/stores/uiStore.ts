import { create } from 'zustand'
import type { CelebrationData } from '../lib/reward'
import type { ResolvedTheme } from '../lib/theme'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: string
  kind: ToastKind
  title: string
  message?: string
}

interface UiStore {
  toasts: Toast[]
  celebration: CelebrationData | null
  resolvedTheme: ResolvedTheme
  pushToast: (toast: { kind: ToastKind; title: string; message?: string }) => void
  dismissToast: (id: string) => void
  showCelebration: (celebration: CelebrationData) => void
  clearCelebration: () => void
  setResolvedTheme: (theme: ResolvedTheme) => void
}

export const useUiStore = create<UiStore>((set, get) => ({
  toasts: [],
  celebration: null,
  resolvedTheme: 'dark',

  pushToast: ({ kind, title, message }) => {
    const id = globalThis.crypto.randomUUID()
    set({ toasts: [...get().toasts, { id, kind, title, message }] })
    window.setTimeout(() => {
      set({ toasts: get().toasts.filter((toast) => toast.id !== id) })
    }, 4500)
  },

  dismissToast: (id) => {
    set({ toasts: get().toasts.filter((toast) => toast.id !== id) })
  },

  showCelebration: (celebration) => set({ celebration }),
  clearCelebration: () => set({ celebration: null }),
  setResolvedTheme: (resolvedTheme) => set({ resolvedTheme })
}))

export function toastSuccess(title: string, message?: string): void {
  useUiStore.getState().pushToast({ kind: 'success', title, message })
}

export function toastError(title: string, message?: string): void {
  useUiStore.getState().pushToast({ kind: 'error', title, message })
}

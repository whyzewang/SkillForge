import { useEffect, useState } from 'react'
import type {
  PublicSettings,
  SettingsUpdateInput,
  ThemeMode
} from '@shared/schema/settings'
import { useAppStore } from '../stores/appStore'
import { useUiStore } from '../stores/uiStore'

export type ResolvedTheme = 'light' | 'dark'

export function resolveTheme(mode: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (mode === 'system') return systemDark ? 'dark' : 'light'
  return mode
}

export function applyTheme(resolved: ResolvedTheme): void {
  const root = document.documentElement
  root.dataset.theme = resolved
  root.style.colorScheme = resolved
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#070c16' : '#f5f7fb')
  }
}

export function useThemeSync(): ResolvedTheme {
  const mode = useAppStore((store) => store.settings?.ui.theme ?? 'system')
  const setResolvedTheme = useUiStore((store) => store.setResolvedTheme)
  const [systemDark, setSystemDark] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (event: MediaQueryListEvent): void => setSystemDark(event.matches)
    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }, [])

  const resolved = resolveTheme(mode, systemDark)

  useEffect(() => {
    applyTheme(resolved)
    setResolvedTheme(resolved)
  }, [resolved, setResolvedTheme])

  return resolved
}

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16)
  ]
}

function toHex(value: number): string {
  return Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, '0')
}

export function mixHex(a: string, b: string, ratio: number): string {
  const left = parseHex(a)
  const right = parseHex(b)
  if (!left || !right) return a
  const mix = (index: number): string =>
    toHex(left[index] + (right[index] - left[index]) * ratio)
  return `#${mix(0)}${mix(1)}${mix(2)}`
}

/** Domain colors are user data; darken them for readable text/rings on light surfaces. */
export function domainAccentColor(hex: string, resolved: ResolvedTheme): string {
  return resolved === 'light' ? mixHex(hex, '#0f172a', 0.24) : hex
}

export function cssColorVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

type SettingsPatch = Partial<
  Pick<
    SettingsUpdateInput,
    | 'theme'
    | 'reduceMotion'
    | 'soundEnabled'
    | 'soundVolume'
    | 'enabled'
    | 'provider'
    | 'baseUrl'
    | 'model'
    | 'timeoutMs'
    | 'maxOutputTokens'
    | 'apiKey'
  >
>

export function buildSettingsUpdate(
  settings: PublicSettings,
  patch: SettingsPatch = {}
): SettingsUpdateInput {
  return {
    enabled: settings.ai.enabled,
    provider: settings.ai.provider,
    baseUrl: settings.ai.baseUrl,
    model: settings.ai.model,
    timeoutMs: settings.ai.timeoutMs,
    maxOutputTokens: settings.ai.maxOutputTokens,
    reduceMotion: settings.ui.reduceMotion,
    theme: settings.ui.theme,
    soundEnabled: settings.ui.soundEnabled,
    soundVolume: settings.ui.soundVolume,
    ...patch
  }
}

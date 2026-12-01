import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  settingsFileSchema,
  settingsUpdateInputSchema,
  toPublicSettings
} from '@shared/schema/settings'

describe('theme settings', () => {
  it('defaults old settings files to system theme', () => {
    const parsed = settingsFileSchema.parse({
      kind: 'skillforge-settings',
      schemaVersion: 1,
      ai: {
        enabled: false,
        provider: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        timeoutMs: 20_000,
        maxOutputTokens: 1200,
        apiKey: null
      },
      ui: { reduceMotion: 'system' }
    })
    expect(parsed.ui.theme).toBe('system')
    expect(DEFAULT_SETTINGS.ui.theme).toBe('system')
  })

  it('accepts optional theme on update and exposes it publicly', () => {
    const parsed = settingsUpdateInputSchema.parse({
      enabled: true,
      provider: 'deepseek',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      timeoutMs: 20_000,
      maxOutputTokens: 2400,
      reduceMotion: 'system'
    })
    expect(parsed.theme).toBeUndefined()

    const publicSettings = toPublicSettings({
      ...DEFAULT_SETTINGS,
      ui: { reduceMotion: 'reduce', theme: 'light' }
    })
    expect(publicSettings.ui.theme).toBe('light')
    expect(publicSettings.ui.reduceMotion).toBe('reduce')
  })
})

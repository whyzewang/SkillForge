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
    expect(parsed.ui.soundEnabled).toBe(true)
    expect(parsed.ui.soundVolume).toBe(0.6)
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
    expect(parsed.soundEnabled).toBeUndefined()
    expect(parsed.soundVolume).toBeUndefined()

    const publicSettings = toPublicSettings({
      ...DEFAULT_SETTINGS,
      ui: {
        reduceMotion: 'reduce',
        theme: 'light',
        soundEnabled: false,
        soundVolume: 0.3
      }
    })
    expect(publicSettings.ui.theme).toBe('light')
    expect(publicSettings.ui.reduceMotion).toBe('reduce')
    expect(publicSettings.ui.soundEnabled).toBe(false)
    expect(publicSettings.ui.soundVolume).toBe(0.3)
  })

  it('accepts sound updates and rejects invalid volume', () => {
    const parsed = settingsUpdateInputSchema.parse({
      enabled: true,
      provider: 'deepseek',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      timeoutMs: 20_000,
      maxOutputTokens: 4000,
      reduceMotion: 'system',
      soundEnabled: false,
      soundVolume: 0.25
    })
    expect(parsed.soundEnabled).toBe(false)
    expect(parsed.soundVolume).toBe(0.25)

    expect(
      settingsUpdateInputSchema.safeParse({
        enabled: true,
        provider: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        timeoutMs: 20_000,
        maxOutputTokens: 4000,
        reduceMotion: 'system',
        soundVolume: 1.2
      }).success
    ).toBe(false)
  })
})

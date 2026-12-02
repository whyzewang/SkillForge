import { safeStorage } from 'electron'
import { DomainError } from '@shared/domain/errors'
import {
  DEFAULT_SETTINGS,
  settingsFileSchema,
  toPublicSettings,
  type PublicSettings,
  type SettingsFile,
  type SettingsUpdateInput
} from '@shared/schema/settings'
import { settingsFilePath } from '../paths'
import { readJsonFile, renameIfExists, writeJsonAtomic } from './jsonFile'

export class SettingsStore {
  private settings: SettingsFile = DEFAULT_SETTINGS

  async init(): Promise<void> {
    const raw = await readJsonFile(settingsFilePath())
    if (raw === null) {
      await writeJsonAtomic(settingsFilePath(), this.settings)
      return
    }

    const parsed = settingsFileSchema.safeParse(raw)
    if (parsed.success) {
      this.settings = parsed.data
      return
    }

    await renameIfExists(
      settingsFilePath(),
      `${settingsFilePath()}.corrupt-${Date.now()}.json`
    )
    this.settings = DEFAULT_SETTINGS
    await writeJsonAtomic(settingsFilePath(), this.settings)
  }

  get(): SettingsFile {
    return this.settings
  }

  getPublic(): PublicSettings {
    return toPublicSettings(this.settings)
  }

  getApiKey(): string | null {
    const encrypted = this.settings.ai.apiKey
    if (!encrypted) return null
    try {
      return safeStorage.decryptString(Buffer.from(encrypted.value, 'base64'))
    } catch {
      return null
    }
  }

  async update(input: SettingsUpdateInput): Promise<PublicSettings> {
    let apiKey = this.settings.ai.apiKey

    if (input.apiKey !== undefined) {
      const value = input.apiKey?.trim() ?? ''
      if (value === '') {
        apiKey = null
      } else {
        if (!safeStorage.isEncryptionAvailable()) {
          throw new DomainError(
            'SAFE_STORAGE_UNAVAILABLE',
            '系统加密不可用，无法安全保存 API Key。AI 功能保持关闭。'
          )
        }
        const encrypted = safeStorage.encryptString(value).toString('base64')
        apiKey = { scheme: 'safeStorage-v1', value: encrypted }
      }
    }

    const next: SettingsFile = {
      kind: 'skillforge-settings',
      schemaVersion: 1,
      ai: {
        enabled: input.enabled,
        provider: input.provider,
        baseUrl: input.baseUrl,
        model: input.model,
        timeoutMs: input.timeoutMs,
        maxOutputTokens: input.maxOutputTokens,
        apiKey
      },
      ui: {
        reduceMotion: input.reduceMotion,
        theme: input.theme ?? this.settings.ui.theme,
        soundEnabled: input.soundEnabled ?? this.settings.ui.soundEnabled,
        soundVolume: input.soundVolume ?? this.settings.ui.soundVolume
      }
    }

    const parsed = settingsFileSchema.safeParse(next)
    if (!parsed.success) {
      throw new DomainError('SETTINGS_INVALID', '设置内容不合法，请检查后重试。')
    }

    await writeJsonAtomic(settingsFilePath(), parsed.data)
    this.settings = parsed.data
    return this.getPublic()
  }
}

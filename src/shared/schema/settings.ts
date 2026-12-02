import { z } from 'zod'

export const aiProviderSchema = z.enum(['deepseek', 'qwen', 'kimi', 'zhipu', 'ollama', 'custom'])

export const reduceMotionSchema = z.enum(['system', 'reduce', 'full'])

export const themeSchema = z.enum(['system', 'light', 'dark'])

export const encryptedKeySchema = z.object({
  scheme: z.literal('safeStorage-v1'),
  value: z.string().min(1)
})

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  provider: aiProviderSchema,
  baseUrl: z.string().trim().max(500),
  model: z.string().trim().max(200),
  timeoutMs: z.number().int().min(1000).max(120_000),
  maxOutputTokens: z.number().int().min(100).max(8000),
  apiKey: encryptedKeySchema.nullable()
})

export const settingsFileSchema = z.object({
  kind: z.literal('skillforge-settings'),
  schemaVersion: z.literal(1),
  ai: aiSettingsSchema,
  ui: z.object({
    reduceMotion: reduceMotionSchema,
    theme: themeSchema.default('system'),
    soundEnabled: z.boolean().default(true),
    soundVolume: z.number().min(0).max(1).default(0.6)
  })
})

export const settingsUpdateInputSchema = z.object({
  enabled: z.boolean(),
  provider: aiProviderSchema,
  baseUrl: z.string().trim().max(500),
  model: z.string().trim().max(200),
  timeoutMs: z.number().int().min(1000).max(120_000),
  maxOutputTokens: z.number().int().min(100).max(8000),
  apiKey: z.string().max(500).nullable().optional(),
  reduceMotion: reduceMotionSchema,
  theme: themeSchema.optional(),
  soundEnabled: z.boolean().optional(),
  soundVolume: z.number().min(0).max(1).optional()
})

export type AiProvider = z.infer<typeof aiProviderSchema>
export type EncryptedKey = z.infer<typeof encryptedKeySchema>
export type AiSettings = z.infer<typeof aiSettingsSchema>
export type SettingsFile = z.infer<typeof settingsFileSchema>
export type SettingsUpdateInput = z.infer<typeof settingsUpdateInputSchema>
export type ThemeMode = z.infer<typeof themeSchema>

export interface PublicAiSettings {
  enabled: boolean
  provider: AiProvider
  baseUrl: string
  model: string
  timeoutMs: number
  maxOutputTokens: number
  hasApiKey: boolean
}

export interface PublicSettings {
  ai: PublicAiSettings
  ui: {
    reduceMotion: z.infer<typeof reduceMotionSchema>
    theme: ThemeMode
    soundEnabled: boolean
    soundVolume: number
  }
}

export const DEFAULT_SETTINGS: SettingsFile = {
  kind: 'skillforge-settings',
  schemaVersion: 1,
  ai: {
    enabled: false,
    provider: 'deepseek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 20_000,
    maxOutputTokens: 4000,
    apiKey: null
  },
  ui: {
    reduceMotion: 'system',
    theme: 'system',
    soundEnabled: true,
    soundVolume: 0.6
  }
}

export const AI_PROVIDER_PRESETS: Record<
  Exclude<AiProvider, 'custom'>,
  { label: string; baseUrl: string; model: string; needsKey: boolean }
> = {
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    needsKey: true
  },
  qwen: {
    label: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    needsKey: true
  },
  kimi: {
    label: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
    needsKey: true
  },
  zhipu: {
    label: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    needsKey: true
  },
  ollama: {
    label: 'Ollama 本地',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    needsKey: false
  }
}

export function toPublicSettings(settings: SettingsFile): PublicSettings {
  return {
    ai: {
      enabled: settings.ai.enabled,
      provider: settings.ai.provider,
      baseUrl: settings.ai.baseUrl,
      model: settings.ai.model,
      timeoutMs: settings.ai.timeoutMs,
      maxOutputTokens: settings.ai.maxOutputTokens,
      hasApiKey: settings.ai.apiKey !== null
    },
    ui: {
      reduceMotion: settings.ui.reduceMotion,
      theme: settings.ui.theme,
      soundEnabled: settings.ui.soundEnabled,
      soundVolume: settings.ui.soundVolume
    }
  }
}

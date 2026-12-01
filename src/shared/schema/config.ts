import { z } from 'zod'

export const achievementMetricSchema = z.enum(['nodesLit', 'streakDays', 'domainsCleared'])

export const achievementDefinitionSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(40),
  description: z.string().max(200).default(''),
  metric: achievementMetricSchema,
  threshold: z.number().int().positive(),
  icon: z.string().max(40).default('trophy')
})

export const matchingConfigSchema = z.object({
  candidateLimit: z.number().int().min(1).max(10),
  strongScore: z.number().min(0).max(1),
  possibleScore: z.number().min(0).max(1),
  noMatchBelow: z.number().min(0).max(1)
})

export const xpPresetsSchema = z.object({
  easy: z.number().int().positive(),
  medium: z.number().int().positive(),
  hard: z.number().int().positive(),
  boss: z.number().int().positive()
})

export const gameConfigSchema = z
  .object({
    schemaVersion: z.literal(1),
    xpPresets: xpPresetsSchema,
    levelThresholds: z.array(z.number().int().nonnegative()).min(1).max(500),
    achievements: z.array(achievementDefinitionSchema).max(200),
    matching: matchingConfigSchema
  })
  .superRefine((config, ctx) => {
    if (config.levelThresholds[0] !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['levelThresholds'],
        message: '等级阈值必须从 0 开始'
      })
    }
    for (let i = 1; i < config.levelThresholds.length; i += 1) {
      if (config.levelThresholds[i] <= config.levelThresholds[i - 1]) {
        ctx.addIssue({
          code: 'custom',
          path: ['levelThresholds', i],
          message: '等级阈值必须严格递增'
        })
      }
    }
    if (!(config.matching.strongScore > config.matching.possibleScore)) {
      ctx.addIssue({
        code: 'custom',
        path: ['matching', 'strongScore'],
        message: 'strongScore 必须大于 possibleScore'
      })
    }
    if (!(config.matching.possibleScore > config.matching.noMatchBelow)) {
      ctx.addIssue({
        code: 'custom',
        path: ['matching', 'possibleScore'],
        message: 'possibleScore 必须大于 noMatchBelow'
      })
    }
    const achievementIds = new Set<string>()
    for (const item of config.achievements) {
      if (achievementIds.has(item.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['achievements'],
          message: `成就 ID 重复：${item.id}`
        })
      }
      achievementIds.add(item.id)
    }
  })

export type GameConfig = z.infer<typeof gameConfigSchema>
export type AchievementDefinition = z.infer<typeof achievementDefinitionSchema>
export type AchievementMetric = z.infer<typeof achievementMetricSchema>
export type MatchingConfig = z.infer<typeof matchingConfigSchema>

import { z } from 'zod'
import type { AiSettings } from '@shared/schema/settings'
import {
  difficultySchema as sharedDifficultySchema,
  stageSchema as sharedStageSchema
} from '@shared/schema/data'
import {
  DOMAIN_PLAN_MAX_EDGES,
  DOMAIN_PLAN_MAX_NODES
} from '@shared/schema/analysis'
import {
  AiError,
  chatCompletionWithMeta,
  type ChatMessage
} from './aiClient'

const aiDifficultySchema = z.enum(['easy', 'medium', 'hard', 'boss'])
const aiStageSchema = z.enum(['beginner', 'elementary', 'intermediate', 'advanced']).nullable()

export const aiMatchResponseSchema = z.object({
  matches: z
    .array(
      z.object({
        nodeId: z.string().min(1).max(120),
        confidence: z.number().min(0).max(1),
        reason: z.string().max(300)
      })
    )
    .max(3)
    .default([]),
  createNew: z
    .object({
      title: z.string().trim().min(1).max(80),
      domainId: z.string().max(120).nullable().default(null),
      difficulty: aiDifficultySchema.default('medium'),
      stage: aiStageSchema.default(null),
      reason: z.string().max(300).default('')
    })
    .nullable()
    .default(null)
})

export const aiSuggestionResponseSchema = z.object({
  overview: z.string().max(600).default(''),
  nextNodes: z
    .array(
      z.object({
        nodeId: z.string().min(1).max(120),
        reason: z.string().max(300).default(''),
        kind: z.enum(['consolidate', 'deepen', 'adjacent'])
      })
    )
    .max(3)
    .default([]),
  advice: z
    .object({
      consolidate: z.array(z.string().max(300)).max(3).default([]),
      deepen: z.array(z.string().max(300)).max(3).default([]),
      pitfalls: z.array(z.string().max(300)).max(3).default([])
    })
    .default({ consolidate: [], deepen: [], pitfalls: [] })
})

export type AiMatchResponse = z.infer<typeof aiMatchResponseSchema>
export type AiSuggestionResponse = z.infer<typeof aiSuggestionResponseSchema>

/**
 * Extracts the first balanced JSON object from model output.
 * Handles Markdown fences, prose around the JSON, and braces inside strings.
 */
const rawNodeDraftSchema = z.object({
  title: z.string().trim().min(1).max(80),
  aliases: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  description: z.string().max(1000).default(''),
  icon: z.string().max(40).nullable().default(null),
  difficulty: sharedDifficultySchema.default('medium'),
  xp: z.number().int().min(1).max(10_000).nullable().default(null),
  stage: sharedStageSchema.nullable().default(null)
})

const rawNodeLinkSchema = z.object({
  nodeId: z.string().min(1).max(120),
  type: z.enum(['prerequisite', 'related']),
  direction: z.enum(['in', 'out'])
})

const rawTempNodeSchema = rawNodeDraftSchema.extend({
  tempId: z.string().max(80).default('')
})

const rawTempEdgeSchema = z.object({
  tempId: z.string().max(80).default(''),
  sourceTempId: z.string().min(1).max(80),
  targetTempId: z.string().min(1).max(80),
  type: z.enum(['prerequisite', 'related']),
  note: z.string().max(160).default('')
})

const rawDomainPlanSchema = z.object({
  title: z.string().trim().min(1).max(60),
  description: z.string().max(500).default(''),
  icon: z.string().max(40).nullable().default(null),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#D89B3C'),
  nodes: z.array(rawTempNodeSchema).max(DOMAIN_PLAN_MAX_NODES).default([]),
  edges: z.array(rawTempEdgeSchema).max(DOMAIN_PLAN_MAX_EDGES).default([])
})

export const aiAnalysisResponseSchema = z.object({
  summary: z.string().max(500).default(''),
  concepts: z.array(z.string().max(40)).max(8).default([]),
  advice: z.string().max(500).default(''),
  matches: z
    .array(
      z.object({
        nodeId: z.string().min(1).max(120),
        confidence: z.number().min(0).max(1),
        reason: z.string().max(300).default('')
      })
    )
    .max(5)
    .default([]),
  createNode: rawNodeDraftSchema
    .extend({
      domainId: z.string().max(120).nullable().default(null),
      links: z.array(rawNodeLinkSchema).max(5).default([]),
      lightAfterCreate: z.boolean().default(true)
    })
    .nullable()
    .default(null),
  createDomain: rawDomainPlanSchema.nullable().default(null)
})

export const aiNodeDraftResponseSchema = rawNodeDraftSchema.extend({
  links: z.array(rawNodeLinkSchema).max(5).default([])
})

export const aiDomainPlanResponseSchema = rawDomainPlanSchema

export type AiAnalysisRaw = z.infer<typeof aiAnalysisResponseSchema>
export type AiNodeDraftRaw = z.infer<typeof aiNodeDraftResponseSchema>
export type AiDomainPlanRaw = z.infer<typeof aiDomainPlanResponseSchema>

function nextTokenLimit(current: number | undefined, fallback: number): number {
  return Math.min(Math.max((current ?? fallback) + 2000, 6000), 8000)
}

export async function requestStructuredJson<S extends z.ZodType>(
  schema: S,
  messages: ChatMessage[],
  settings: AiSettings,
  apiKey: string | null,
  maxTokens?: number
): Promise<z.infer<S>> {
  let lastError = ''
  let tokenLimit = maxTokens
  let retryInstruction =
    '上一次输出无法解析。请只输出一个合法 JSON 对象，严格遵守 system 中给出的 schema，不要 Markdown。'

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let reply: Awaited<ReturnType<typeof chatCompletionWithMeta>>
    try {
      reply = await chatCompletionWithMeta({
        settings,
        apiKey,
        maxTokens: tokenLimit,
        messages:
          attempt === 0 ? messages : [...messages, { role: 'user', content: retryInstruction }]
      })
    } catch (error) {
      if (error instanceof AiError && error.code === 'AI_TRUNCATED' && attempt === 0) {
        tokenLimit = nextTokenLimit(tokenLimit, settings.maxOutputTokens)
        retryInstruction =
          '上一次输出被截断。请减少节点数量、压缩 description 和 aliases，只输出紧凑且完整的 JSON。'
        continue
      }
      throw error
    }

    if (reply.finishReason === 'length') {
      if (attempt === 0) {
        tokenLimit = nextTokenLimit(tokenLimit, settings.maxOutputTokens)
        retryInstruction =
          '上一次输出被截断。请减少节点数量、压缩 description 和 aliases，只输出紧凑且完整的 JSON。'
        continue
      }
      throw new AiError(
        'AI_TRUNCATED',
        'AI 输出达到长度上限，请减少节点数量或提高设置中的最大输出 Token。'
      )
    }

    try {
      const parsed = schema.safeParse(extractFirstJsonObject(reply.content))
      if (parsed.success) return parsed.data
      lastError = parsed.error.issues.map((issue) => issue.message).join('；')
    } catch (error) {
      lastError = (error as Error).message
      if (attempt === 0 && /JSON 不完整/.test(lastError)) {
        tokenLimit = nextTokenLimit(tokenLimit, settings.maxOutputTokens)
        retryInstruction =
          '上一次输出被截断。请减少节点数量、压缩 description 和 aliases，只输出紧凑且完整的 JSON。'
        continue
      }
    }
  }

  if (/JSON 不完整/.test(lastError)) {
    throw new AiError(
      'AI_TRUNCATED',
      'AI 输出被截断，JSON 不完整。请减少节点数量或提高设置中的最大输出 Token。'
    )
  }

  throw new AiError(
    'AI_RESPONSE_INVALID',
    `AI 返回格式无法解析（${lastError}），请重试或使用手动模式。`
  )
}

export function extractFirstJsonObject(text: string): unknown {
  const cleaned = text.replace(/^﻿/, '').replace(/```(?:json)?/gi, '')
  const start = cleaned.indexOf('{')
  if (start === -1) throw new Error('AI 输出中没有 JSON 对象')

  let depth = 0
  let inString = false
  let escaped = false

  for (let i = start; i < cleaned.length; i += 1) {
    const char = cleaned[i]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) return JSON.parse(cleaned.slice(start, i + 1)) as unknown
    }
  }

  throw new Error('AI 输出的 JSON 不完整')
}

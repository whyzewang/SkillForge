import type { GameConfig } from '@shared/schema/config'
import type { DataFile, SkillNode } from '@shared/schema/data'
import type { AiCreateSuggestion, AiMatchResult } from '@shared/schema/ipc'
import type { AiSettings } from '@shared/schema/settings'
import type { MatchCandidate, MatchConfidence } from '@shared/matching/localMatcher'
import { localMatch } from '@shared/matching/localMatcher'
import { AiError, chatCompletion } from './aiClient'
import { buildMatchMessages, toCatalogNode, type CatalogNode } from './aiPrompts'
import {
  aiMatchResponseSchema,
  extractFirstJsonObject,
  type AiMatchResponse
} from './aiSchemas'

const CATALOG_FULL_LIMIT = 200
const CATALOG_REDUCED_LIMIT = 80

function selectCatalog(
  state: DataFile,
  utterance: string,
  config: GameConfig
): CatalogNode[] {
  if (state.nodes.length <= CATALOG_FULL_LIMIT) {
    return state.nodes.map(toCatalogNode)
  }

  const broad = localMatch(utterance, state, {
    ...config.matching,
    candidateLimit: 40
  })
  const byId = new Map(state.nodes.map((node) => [node.id, node]))
  const picked: SkillNode[] = []
  const seen = new Set<string>()

  const take = (node: SkillNode | undefined): void => {
    if (!node || seen.has(node.id) || picked.length >= CATALOG_REDUCED_LIMIT) return
    seen.add(node.id)
    picked.push(node)
  }

  for (const candidate of broad.candidates) take(byId.get(candidate.nodeId))

  const domains = new Set(picked.map((node) => node.domainId))
  for (const node of state.nodes) {
    if (domains.has(node.domainId)) take(node)
  }
  for (const node of state.nodes) take(node)

  return picked.map(toCatalogNode)
}

function confidenceOf(score: number, config: GameConfig): MatchConfidence {
  if (score >= config.matching.strongScore) return 'strong'
  if (score >= config.matching.possibleScore) return 'possible'
  return 'weak'
}

async function requestMatch(
  messages: ReturnType<typeof buildMatchMessages>,
  settings: AiSettings,
  apiKey: string | null
): Promise<AiMatchResponse> {
  let lastError = ''

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const reply = await chatCompletion({
      settings,
      apiKey,
      messages:
        attempt === 0
          ? messages
          : [
              ...messages,
              {
                role: 'user',
                content:
                  '上一次输出无法解析。请只输出一个合法 JSON 对象，严格遵守 system 中给出的 schema，不要 Markdown。'
              }
            ]
    })

    try {
      const parsed = aiMatchResponseSchema.safeParse(extractFirstJsonObject(reply))
      if (parsed.success) return parsed.data
      lastError = parsed.error.issues.map((issue) => issue.message).join('；')
    } catch (error) {
      lastError = (error as Error).message
    }
  }

  throw new AiError(
    'AI_RESPONSE_INVALID',
    `AI 返回格式无法解析（${lastError}），已回退本地匹配。`
  )
}

export async function aiMatch(input: {
  utterance: string
  state: DataFile
  config: GameConfig
  settings: AiSettings
  apiKey: string | null
}): Promise<AiMatchResult> {
  const startedAt = Date.now()
  const { utterance, state, config, settings, apiKey } = input

  const catalog = selectCatalog(state, utterance, config)
  const messages = buildMatchMessages(utterance, state, catalog)
  const response = await requestMatch(messages, settings, apiKey)

  const nodeById = new Map(state.nodes.map((node) => [node.id, node]))
  const domainById = new Map(state.domains.map((domain) => [domain.id, domain]))
  const seen = new Set<string>()
  const candidates: MatchCandidate[] = []

  for (const match of response.matches) {
    const node = nodeById.get(match.nodeId)
    if (!node || seen.has(node.id)) continue
    const domain = domainById.get(node.domainId)
    if (!domain) continue
    seen.add(node.id)
    const score = Math.min(1, Math.max(0, match.confidence))
    candidates.push({
      nodeId: node.id,
      nodeTitle: node.title,
      domainId: node.domainId,
      domainTitle: domain.title,
      score: Number(score.toFixed(3)),
      confidence: confidenceOf(score, config),
      reason: match.reason.trim().slice(0, 80) || 'AI 认为与记录相关',
      lit: node.litAt !== null,
      difficulty: node.difficulty,
      stage: node.stage
    })
  }

  candidates.sort((a, b) => b.score - a.score)

  let createNew: AiCreateSuggestion | null = null
  if (response.createNew) {
    const raw = response.createNew
    const domainId =
      raw.domainId !== null && domainById.has(raw.domainId) ? raw.domainId : null
    createNew = {
      title: raw.title,
      domainId,
      difficulty: raw.difficulty,
      stage: raw.stage,
      reason: raw.reason.trim().slice(0, 120)
    }
  }

  return {
    source: 'ai',
    candidates: candidates.slice(0, config.matching.candidateLimit),
    createNew,
    elapsedMs: Date.now() - startedAt
  }
}

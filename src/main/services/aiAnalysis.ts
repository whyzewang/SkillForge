import type { GameConfig } from '@shared/schema/config'
import type { DataFile } from '@shared/schema/data'
import type { AiSettings } from '@shared/schema/settings'
import type {
  AnalysisResult,
  DomainPlanResult,
  LearningInput,
  NodeDraftResult
} from '@shared/schema/analysis'
import {
  ANALYSIS_MIN_OUTPUT_TOKENS,
  DOMAIN_PLAN_MIN_OUTPUT_TOKENS,
  learningInputText
} from '@shared/schema/analysis'
import { localDateOf } from '@shared/domain/streak'
import { localMatch } from '@shared/matching/localMatcher'
import {
  buildLocalAnalysis,
  buildLocalNodeDraft,
  normalizeAnalysisResponse,
  normalizeDomainPlan,
  normalizeNodeDraft
} from '@shared/analysis/normalize'
import { AiError } from './aiClient'
import {
  aiAnalysisResponseSchema,
  aiDomainPlanResponseSchema,
  aiNodeDraftResponseSchema,
  requestStructuredJson
} from './aiSchemas'
import {
  buildAnalysisMessages,
  buildDomainPlanMessages,
  buildNodeDraftMessages,
  toCatalogNode,
  type AnalysisCatalogNode
} from './aiPrompts'

const ANALYSIS_NODE_LIMIT = 120
const ANALYSIS_REDUCED_LIMIT = 80

function isAiUsable(settings: AiSettings, apiKey: string | null): boolean {
  if (!settings.enabled) return false
  if (settings.provider === 'ollama') return true
  return apiKey !== null
}

function aiUnavailableReason(settings: AiSettings, apiKey: string | null): string {
  if (!settings.enabled) return 'AI 未启用'
  if (settings.provider !== 'ollama' && !apiKey) return '尚未配置 API Key'
  return 'AI 不可用'
}

function newAnalysisId(): string {
  return `ana_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
}

function selectAnalysisCatalog(
  text: string,
  state: DataFile,
  config: GameConfig
): AnalysisCatalogNode[] {
  let nodes = state.nodes
  if (nodes.length > ANALYSIS_NODE_LIMIT) {
    const local = localMatch(text, state, config.matching)
    const picked = new Map<string, (typeof state.nodes)[number]>()
    for (const candidate of local.candidates) {
      const node = state.nodes.find((item) => item.id === candidate.nodeId)
      if (node) picked.set(node.id, node)
    }
    const domains = new Set(
      Array.from(picked.values()).map((node) => node.domainId)
    )
    for (const node of state.nodes) {
      if (picked.size >= ANALYSIS_REDUCED_LIMIT) break
      if (domains.has(node.domainId)) picked.set(node.id, node)
    }
    for (const node of state.nodes) {
      if (picked.size >= ANALYSIS_REDUCED_LIMIT) break
      picked.set(node.id, node)
    }
    nodes = Array.from(picked.values())
  }

  return nodes.map(toCatalogNode)
}

export async function analyzeLearning(input: {
  input: LearningInput
  state: DataFile
  config: GameConfig
  settings: AiSettings
  apiKey: string | null
}): Promise<AnalysisResult> {
  const startedAt = Date.now()
  const text = learningInputText(input.input)
  const analysisId = newAnalysisId()

  if (!isAiUsable(input.settings, input.apiKey)) {
    return buildLocalAnalysis({
      text,
      state: input.state,
      config: input.config,
      analysisId,
      elapsedMs: Date.now() - startedAt,
      aiError: aiUnavailableReason(input.settings, input.apiKey)
    })
  }

  try {
    const local = localMatch(text, input.state, input.config.matching)
    const today = localDateOf(new Date())
    const messages = buildAnalysisMessages({
      text,
      today,
      domains: input.state.domains.map((domain) => {
        const domainNodes = input.state.nodes.filter(
          (node) => node.domainId === domain.id
        )
        return {
          id: domain.id,
          title: domain.title,
          description: domain.description.slice(0, 160),
          nodeCount: domainNodes.length,
          litCount: domainNodes.filter((node) => node.litAt !== null).length
        }
      }),
      nodes: selectAnalysisCatalog(text, input.state, input.config),
      localCandidates: local.candidates.slice(0, 5).map((candidate) => ({
        nodeId: candidate.nodeId,
        title: candidate.nodeTitle,
        score: candidate.score,
        reason: candidate.reason,
        lit: candidate.lit
      })),
      recentActivity: input.state.activity
        .slice(-8)
        .reverse()
        .map((event) => ({
          title: event.nodeTitleSnapshot,
          date: event.localDate,
          domainId: event.domainId
        }))
    })

    const raw = await requestStructuredJson(
      aiAnalysisResponseSchema,
      messages,
      input.settings,
      input.apiKey,
      Math.max(input.settings.maxOutputTokens, ANALYSIS_MIN_OUTPUT_TOKENS)
    )
    return normalizeAnalysisResponse({
      raw,
      state: input.state,
      config: input.config,
      analysisId,
      elapsedMs: Date.now() - startedAt
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI 调用失败'
    console.warn(
      '[SkillForge] analysis fallback:',
      error instanceof AiError ? error.code : 'AI_ERROR'
    )
    return buildLocalAnalysis({
      text,
      state: input.state,
      config: input.config,
      analysisId,
      elapsedMs: Date.now() - startedAt,
      aiError: message
    })
  }
}

export async function aiDraftNode(input: {
  input: LearningInput
  state: DataFile
  settings: AiSettings
  apiKey: string | null
  domainId?: string | null
  titleHint?: string
}): Promise<NodeDraftResult> {
  const text = learningInputText(input.input)
  if (!isAiUsable(input.settings, input.apiKey)) {
    return buildLocalNodeDraft({
      text,
      titleHint: input.titleHint,
      aiError: aiUnavailableReason(input.settings, input.apiKey)
    })
  }

  const domain =
    (input.domainId
      ? input.state.domains.find((item) => item.id === input.domainId)
      : undefined) ??
    input.state.domains.find(
      (item) => item.id === input.state.profile.lastActiveDomainId
    ) ??
    input.state.domains[0]

  if (!domain) {
    return buildLocalNodeDraft({
      text,
      titleHint: input.titleHint,
      aiError: '还没有领域，请先创建领域'
    })
  }

  try {
    const domainNodes = input.state.nodes
      .filter((node) => node.domainId === domain.id)
      .slice(0, 80)
      .map(toCatalogNode)

    const raw = await requestStructuredJson(
      aiNodeDraftResponseSchema,
      buildNodeDraftMessages({
        text,
        titleHint: input.titleHint,
        today: localDateOf(new Date()),
        domain: {
          id: domain.id,
          title: domain.title,
          description: domain.description.slice(0, 200)
        },
        nodes: domainNodes
      }),
      input.settings,
      input.apiKey
    )

    return normalizeNodeDraft({
      raw,
      state: input.state,
      domainId: domain.id
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI 调用失败'
    console.warn(
      '[SkillForge] node draft fallback:',
      error instanceof AiError ? error.code : 'AI_ERROR'
    )
    return buildLocalNodeDraft({
      text,
      titleHint: input.titleHint,
      aiError: message
    })
  }
}

export async function aiPlanDomain(input: {
  input: LearningInput
  state: DataFile
  settings: AiSettings
  apiKey: string | null
}): Promise<DomainPlanResult> {
  if (!isAiUsable(input.settings, input.apiKey)) {
    throw new AiError(
      'AI_UNAVAILABLE',
      '请先在设置中配置并启用 AI，或使用手动领域表单。'
    )
  }

  const text = learningInputText(input.input)

  try {
    const raw = await requestStructuredJson(
      aiDomainPlanResponseSchema,
      buildDomainPlanMessages({
        text,
        today: localDateOf(new Date()),
        domains: input.state.domains.map((domain) => ({
          id: domain.id,
          title: domain.title,
          description: domain.description.slice(0, 120)
        }))
      }),
      input.settings,
      input.apiKey,
      Math.max(input.settings.maxOutputTokens, DOMAIN_PLAN_MIN_OUTPUT_TOKENS)
    )
    return normalizeDomainPlan({ raw, state: input.state })
  } catch (error) {
    if (error instanceof AiError) throw error
    throw new AiError(
      'AI_RESPONSE_INVALID',
      error instanceof Error
        ? error.message
        : 'AI 领域规划无法解析，请重试或改用手动模式。'
    )
  }
}

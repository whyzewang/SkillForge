import type { DataFile, SkillNode } from '@shared/schema/data'
import type { AiSettings } from '@shared/schema/settings'
import { DomainError } from '@shared/domain/errors'
import {
  domainProgress,
  prerequisiteTargets,
  relatedNodes,
  STAGE_ORDER
} from '@shared/domain/progress'
import {
  localSuggestions,
  type StudySuggestion,
  type SuggestionNextNode
} from '@shared/suggestions/localSuggestions'
import { AiError, chatCompletion } from './aiClient'
import { buildSuggestionMessages } from './aiPrompts'
import {
  aiSuggestionResponseSchema,
  extractFirstJsonObject,
  type AiSuggestionResponse
} from './aiSchemas'

const ALLOWED_LIMIT = 12

const DIFFICULTY_RANK: Record<string, number> = {
  easy: 0,
  medium: 1,
  hard: 2,
  boss: 3
}

function stageRank(stage: SkillNode['stage']): number {
  return stage === null ? 9 : STAGE_ORDER.indexOf(stage)
}

function sortByProgress(nodes: SkillNode[]): SkillNode[] {
  return [...nodes].sort((a, b) => {
    const stageDiff = stageRank(a.stage) - stageRank(b.stage)
    if (stageDiff !== 0) return stageDiff
    const difficultyDiff = DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]
    if (difficultyDiff !== 0) return difficultyDiff
    return a.title.localeCompare(b.title)
  })
}

function collectAllowed(state: DataFile, node: SkillNode): SkillNode[] {
  const seen = new Set<string>()
  const result: SkillNode[] = []

  const take = (candidate: SkillNode | undefined): void => {
    if (!candidate || candidate.id === node.id || candidate.litAt !== null) return
    if (seen.has(candidate.id) || result.length >= ALLOWED_LIMIT) return
    seen.add(candidate.id)
    result.push(candidate)
  }

  for (const target of prerequisiteTargets(node.id, state.nodes, state.edges)) {
    take(target)
  }
  for (const related of relatedNodes(node.id, state.nodes, state.edges)) {
    take(related)
  }
  for (const sameDomain of sortByProgress(
    state.nodes.filter((item) => item.domainId === node.domainId && item.id !== node.id)
  )) {
    take(sameDomain)
  }
  for (const other of sortByProgress(
    state.nodes.filter((item) => item.domainId !== node.domainId)
  )) {
    take(other)
  }

  return result
}

async function requestSuggestion(
  messages: ReturnType<typeof buildSuggestionMessages>,
  settings: AiSettings,
  apiKey: string | null
): Promise<AiSuggestionResponse> {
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
      const parsed = aiSuggestionResponseSchema.safeParse(extractFirstJsonObject(reply))
      if (parsed.success) return parsed.data
      lastError = parsed.error.issues.map((issue) => issue.message).join('；')
    } catch (error) {
      lastError = (error as Error).message
    }
  }

  throw new AiError(
    'AI_RESPONSE_INVALID',
    `AI 建议格式无法解析（${lastError}），已回退本地建议。`
  )
}

export async function aiSuggestions(input: {
  nodeId: string
  state: DataFile
  settings: AiSettings
  apiKey: string | null
}): Promise<StudySuggestion> {
  const { nodeId, state, settings, apiKey } = input
  const node = state.nodes.find((item) => item.id === nodeId)
  if (!node) throw new DomainError('NODE_NOT_FOUND', '找不到节点。')

  const domain = state.domains.find((item) => item.id === node.domainId)
  const progress = domainProgress(node.domainId, state.nodes)
  const local = localSuggestions(state, nodeId)

  const allowedNodes = collectAllowed(state, node)
  const allowedIds = new Set(allowedNodes.map((item) => item.id))
  const nodeById = new Map(state.nodes.map((item) => [item.id, item]))

  const prerequisites = state.edges
    .filter((edge) => edge.type === 'prerequisite' && edge.targetNodeId === node.id)
    .map((edge) => nodeById.get(edge.sourceNodeId))
    .filter((item): item is SkillNode => item !== undefined)
    .map((item) => ({ title: item.title, lit: item.litAt !== null }))

  const successors = prerequisiteTargets(node.id, state.nodes, state.edges).map((item) => ({
    title: item.title,
    lit: item.litAt !== null
  }))

  const related = relatedNodes(node.id, state.nodes, state.edges).map((item) => ({
    title: item.title,
    lit: item.litAt !== null
  }))

  const messages = buildSuggestionMessages({
    node,
    domainTitle: domain?.title ?? '当前领域',
    progress: { total: progress.total, lit: progress.lit, cleared: progress.cleared },
    prerequisites,
    successors,
    related,
    allowed: allowedNodes.map((item) => ({
      id: item.id,
      title: item.title,
      kind: 'next'
    })),
    today: new Date().toISOString().slice(0, 10)
  })

  const response = await requestSuggestion(messages, settings, apiKey)

  const nextNodes: SuggestionNextNode[] = []
  const seen = new Set<string>()
  for (const item of response.nextNodes) {
    if (!allowedIds.has(item.nodeId) || seen.has(item.nodeId)) continue
    const target = nodeById.get(item.nodeId)
    if (!target) continue
    seen.add(item.nodeId)
    nextNodes.push({
      nodeId: target.id,
      title: target.title,
      domainId: target.domainId,
      reason: item.reason.trim().slice(0, 120) || 'AI 建议的下一步',
      kind: item.kind
    })
  }

  const cleanAdvice = (values: string[]): string[] =>
    values.map((value) => value.trim().slice(0, 160)).filter(Boolean).slice(0, 3)

  const advice = {
    consolidate: cleanAdvice(response.advice.consolidate),
    deepen: cleanAdvice(response.advice.deepen),
    pitfalls: cleanAdvice(response.advice.pitfalls)
  }

  return {
    source: 'ai',
    overview: response.overview.trim().slice(0, 300) || local.overview,
    nextNodes: nextNodes.length > 0 ? nextNodes : local.nextNodes,
    advice: {
      consolidate: advice.consolidate.length > 0 ? advice.consolidate : local.advice.consolidate,
      deepen: advice.deepen.length > 0 ? advice.deepen : local.advice.deepen,
      pitfalls: advice.pitfalls.length > 0 ? advice.pitfalls : local.advice.pitfalls
    }
  }
}

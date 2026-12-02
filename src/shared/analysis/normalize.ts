import type { GameConfig } from '../schema/config'
import type { DataFile, Difficulty, Stage } from '../schema/data'
import {
  DOMAIN_PLAN_MAX_NODES,
  DOMAIN_PLAN_MIN_NODES
} from '../schema/analysis'
import type {
  AnalysisResult,
  CreateDomainAction,
  CreateNodeAction,
  DomainPlanResult,
  NodeDraft,
  NodeDraftResult,
  NodeLink,
  ProposalAction,
  TempEdgeDraft,
  TempNodeDraft
} from '../schema/analysis'
import { validateCreateDomainPlan } from '../domain/proposals'
import { createId } from '../domain/ids'
import { localMatch } from '../matching/localMatcher'

export interface RawNodeDraft {
  title: string
  aliases: string[]
  description: string
  icon: string | null
  difficulty: Difficulty
  xp: number | null
  stage: Stage | null
}

export interface RawNodeLink {
  nodeId: string
  type: 'prerequisite' | 'related'
  direction: 'in' | 'out'
}

export interface RawCreateNode extends RawNodeDraft {
  domainId: string | null
  links: RawNodeLink[]
  lightAfterCreate: boolean
}

export interface RawTempNode extends RawNodeDraft {
  tempId: string
}

export interface RawTempEdge {
  tempId: string
  sourceTempId: string
  targetTempId: string
  type: 'prerequisite' | 'related'
  note: string
}

export interface RawDomainPlan {
  title: string
  description: string
  icon: string | null
  color: string
  nodes: RawTempNode[]
  edges: RawTempEdge[]
}

export interface RawAnalysisMatch {
  nodeId: string
  confidence: number
  reason: string
}

export interface RawAnalysisResponse {
  summary: string
  concepts: string[]
  advice: string
  matches: RawAnalysisMatch[]
  createNode: RawCreateNode | null
  createDomain: RawDomainPlan | null
}

export interface RawNodeDraftResponse extends RawNodeDraft {
  links: RawNodeLink[]
}

function truncate(text: string, max: number): string {
  return text.trim().slice(0, max)
}

function normalizeAliases(aliases: string[]): string[] {
  return Array.from(
    new Set(aliases.map((alias) => alias.trim()).filter(Boolean))
  ).slice(0, 8)
}

function normalizeDraft(raw: RawNodeDraft): NodeDraft {
  return {
    title: truncate(raw.title, 80),
    aliases: normalizeAliases(raw.aliases),
    description: truncate(raw.description, 1000),
    icon: raw.icon ?? null,
    difficulty: raw.difficulty,
    xp: raw.xp ?? null,
    stage: raw.stage ?? null
  }
}

function normalizeLinks(
  rawLinks: RawNodeLink[],
  state: DataFile,
  domainId: string
): NodeLink[] {
  const result: NodeLink[] = []
  const seen = new Set<string>()
  for (const link of rawLinks) {
    const target = state.nodes.find((node) => node.id === link.nodeId)
    if (!target || target.domainId !== domainId) continue
    const key =
      link.type === 'related'
        ? `related:${link.nodeId}`
        : `${link.type}:${link.nodeId}:${link.direction}`
    if (seen.has(key)) continue
    seen.add(key)
    result.push({ nodeId: link.nodeId, type: link.type, direction: link.direction })
    if (result.length >= 5) break
  }
  return result
}

function resolveDomainId(raw: string | null, state: DataFile): string | null {
  if (raw && state.domains.some((domain) => domain.id === raw)) return raw
  if (
    state.profile.lastActiveDomainId &&
    state.domains.some((domain) => domain.id === state.profile.lastActiveDomainId)
  ) {
    return state.profile.lastActiveDomainId
  }
  return state.domains[0]?.id ?? null
}

function buildCreateNodeAction(
  raw: RawCreateNode,
  state: DataFile
): CreateNodeAction | null {
  const domainId = resolveDomainId(raw.domainId, state)
  if (!domainId) return null
  return {
    actionId: createId('act'),
    type: 'create_node',
    domainId,
    node: normalizeDraft(raw),
    links: normalizeLinks(raw.links, state, domainId),
    lightAfterCreate: raw.lightAfterCreate,
    confidence: 0.5,
    reason: 'AI 建议新建这个节点'
  }
}

function buildCreateDomainAction(
  raw: RawDomainPlan,
  state: DataFile
): CreateDomainAction | null {
  if (
    raw.nodes.length < DOMAIN_PLAN_MIN_NODES ||
    raw.nodes.length > DOMAIN_PLAN_MAX_NODES
  ) {
    return null
  }
  const nodes: TempNodeDraft[] = raw.nodes.map((node, index) => ({
    ...normalizeDraft(node),
    tempId: node.tempId.trim() || `tmp_node_${index + 1}`
  }))
  const edges: TempEdgeDraft[] = raw.edges.map((edge, index) => ({
    tempId: edge.tempId.trim() || `tmp_edge_${index + 1}`,
    sourceTempId: edge.sourceTempId,
    targetTempId: edge.targetTempId,
    type: edge.type,
    note: truncate(edge.note, 160)
  }))

  const action: CreateDomainAction = {
    actionId: createId('act'),
    type: 'create_domain',
    domain: {
      title: truncate(raw.title, 60),
      description: truncate(raw.description, 500),
      icon: raw.icon ?? null,
      color: raw.color
    },
    nodes,
    edges,
    confidence: 0.5,
    reason: 'AI 建议规划一个新领域'
  }

  try {
    validateCreateDomainPlan(state, action)
  } catch {
    return null
  }
  return action
}

export function normalizeAnalysisResponse(input: {
  raw: RawAnalysisResponse
  state: DataFile
  config: GameConfig
  analysisId: string
  elapsedMs: number
  source?: 'ai' | 'local'
  aiError?: string
}): AnalysisResult {
  const { raw, state, analysisId, elapsedMs } = input
  const actions: ProposalAction[] = []
  const seen = new Set<string>()

  const matches = raw.matches
    .filter((match) => {
      if (seen.has(match.nodeId)) return false
      if (!state.nodes.some((node) => node.id === match.nodeId)) return false
      seen.add(match.nodeId)
      return true
    })
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3)

  for (const match of matches) {
    actions.push({
      actionId: createId('act'),
      type: 'light_existing',
      nodeId: match.nodeId,
      confidence: Math.min(1, Math.max(0, match.confidence)),
      reason: truncate(match.reason, 300)
    })
  }

  if (raw.createNode) {
    const action = buildCreateNodeAction(raw.createNode, state)
    if (action) actions.push(action)
  }
  if (raw.createDomain) {
    const action = buildCreateDomainAction(raw.createDomain, state)
    if (action) actions.push(action)
  }

  return {
    analysisId,
    source: input.source ?? 'ai',
    summary: truncate(raw.summary, 200),
    concepts: raw.concepts.map((item) => truncate(item, 40)).filter(Boolean).slice(0, 8),
    advice: truncate(raw.advice, 300),
    actions: actions.slice(0, 5),
    ...(input.aiError ? { aiError: input.aiError } : {}),
    elapsedMs
  }
}

export function buildLocalAnalysis(input: {
  text: string
  state: DataFile
  config: GameConfig
  analysisId: string
  elapsedMs: number
  aiError?: string
}): AnalysisResult {
  const { text, state, config } = input
  const local = localMatch(text, state, config.matching)
  const actions: ProposalAction[] = []

  for (const candidate of local.candidates.filter((item) => !item.lit).slice(0, 3)) {
    actions.push({
      actionId: createId('act'),
      type: 'light_existing',
      nodeId: candidate.nodeId,
      confidence: candidate.score,
      reason: candidate.reason
    })
  }

  const shouldCreate =
    local.candidates.length === 0 ||
    local.bestScore < config.matching.possibleScore
  const domainId = resolveDomainId(null, state)
  if (shouldCreate && domainId) {
    actions.push({
      actionId: createId('act'),
      type: 'create_node',
      domainId,
      node: {
        title: truncate(text, 80),
        aliases: [],
        description: '',
        icon: null,
        difficulty: 'medium',
        xp: null,
        stage: null
      },
      links: [],
      lightAfterCreate: false,
      confidence: 0.3,
      reason: 'AI 不可用，已为你准备一个可编辑的新节点草稿'
    })
  }

  const concepts = local.candidates
    .map((candidate) => candidate.nodeTitle)
    .slice(0, 5)

  return {
    analysisId: input.analysisId,
    source: 'local',
    summary: 'AI 暂时不可用，已切换到本地匹配。',
    concepts,
    advice: '你可以从本地候选中点亮节点，或手动新建节点 / 领域。',
    actions: actions.slice(0, 5),
    ...(input.aiError ? { aiError: input.aiError } : {}),
    elapsedMs: input.elapsedMs
  }
}

export function normalizeNodeDraft(input: {
  raw: RawNodeDraftResponse
  state: DataFile
  domainId: string | null
}): NodeDraftResult {
  const domainId = resolveDomainId(input.domainId, input.state)
  return {
    source: 'ai',
    draft: normalizeDraft(input.raw),
    links: domainId
      ? normalizeLinks(input.raw.links, input.state, domainId)
      : []
  }
}

export function buildLocalNodeDraft(input: {
  text: string
  titleHint?: string
  aiError?: string
}): NodeDraftResult {
  return {
    source: 'local',
    draft: {
      title: truncate(input.titleHint || input.text, 80),
      aliases: [],
      description: '',
      icon: null,
      difficulty: 'medium',
      xp: null,
      stage: null
    },
    links: [],
    ...(input.aiError ? { aiError: input.aiError } : {})
  }
}

export function normalizeDomainPlan(input: {
  raw: RawDomainPlan
  state: DataFile
}): DomainPlanResult {
  if (
    input.raw.nodes.length < DOMAIN_PLAN_MIN_NODES ||
    input.raw.nodes.length > DOMAIN_PLAN_MAX_NODES
  ) {
    throw new Error(
      `领域规划需要 ${DOMAIN_PLAN_MIN_NODES}–${DOMAIN_PLAN_MAX_NODES} 个节点。`
    )
  }
  const nodes: TempNodeDraft[] = input.raw.nodes.map((node, index) => ({
    ...normalizeDraft(node),
    tempId: node.tempId.trim() || `tmp_node_${index + 1}`
  }))
  const edges: TempEdgeDraft[] = input.raw.edges.map((edge, index) => ({
    tempId: edge.tempId.trim() || `tmp_edge_${index + 1}`,
    sourceTempId: edge.sourceTempId,
    targetTempId: edge.targetTempId,
    type: edge.type,
    note: truncate(edge.note, 160)
  }))

  const action: CreateDomainAction = {
    actionId: createId('act'),
    type: 'create_domain',
    domain: {
      title: truncate(input.raw.title, 60),
      description: truncate(input.raw.description, 500),
      icon: input.raw.icon ?? null,
      color: input.raw.color
    },
    nodes,
    edges,
    confidence: 0.6,
    reason: 'AI 规划的领域'
  }
  validateCreateDomainPlan(input.state, action)

  return { domain: action.domain, nodes, edges }
}

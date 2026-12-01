import type { MatchingConfig } from '../schema/config'
import type { DataFile, Difficulty, SkillNode, Stage } from '../schema/data'
import type { NormalizedText } from './normalize'
import {
  containment,
  diceCoefficient,
  isLiteralHit,
  normalizeText
} from './normalize'

export type MatchConfidence = 'strong' | 'possible' | 'weak'

export interface MatchCandidate {
  nodeId: string
  nodeTitle: string
  domainId: string
  domainTitle: string
  score: number
  confidence: MatchConfidence
  reason: string
  lit: boolean
  difficulty: Difficulty
  stage: Stage | null
}

export interface LocalMatchResult {
  utterance: string
  candidates: MatchCandidate[]
  bestScore: number
  shouldOfferCreate: boolean
  suggestCreateOnly: boolean
}

interface FieldInfo extends NormalizedText {
  raw: string
}

function fieldInfo(text: string): FieldInfo {
  return { raw: text, ...normalizeText(text, { stripNoise: false }) }
}

function scoreField(query: NormalizedText, field: NormalizedText): number {
  if (!field.compact) return 0
  if (field.compact === query.compact) return 1

  const queryFeatures = new Set(query.features)
  const fieldFeatures = new Set(field.features)
  if (queryFeatures.size === 0 || fieldFeatures.size === 0) return 0

  const dice = diceCoefficient(queryFeatures, fieldFeatures)
  const coverage = Math.max(
    containment(field.features, queryFeatures),
    containment(query.features, fieldFeatures)
  )

  return Math.min(1, Math.max(0, 0.6 * coverage + 0.4 * dice))
}

function confidenceOf(score: number, config: MatchingConfig): MatchConfidence {
  if (score >= config.strongScore) return 'strong'
  if (score >= config.possibleScore) return 'possible'
  return 'weak'
}

function buildNeighborIndex(state: DataFile): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>()
  const add = (a: string, b: string): void => {
    const set = index.get(a)
    if (set) set.add(b)
    else index.set(a, new Set([b]))
  }
  for (const edge of state.edges) {
    add(edge.sourceNodeId, edge.targetNodeId)
    add(edge.targetNodeId, edge.sourceNodeId)
  }
  return index
}

function reasonFor(
  titleInfo: FieldInfo,
  aliasInfos: FieldInfo[],
  query: NormalizedText,
  node: SkillNode,
  domainTitle: string
): string {
  const hitAlias = aliasInfos.find((alias) => isLiteralHit(query.compact, alias.compact))
  if (hitAlias) return `匹配到别名「${hitAlias.raw}」`

  if (isLiteralHit(query.compact, titleInfo.compact)) {
    return `匹配到标题「${node.title}」`
  }

  if (scoreField(query, fieldInfo(node.description)) >= 0.35) {
    return '简介内容与你的记录相关'
  }

  if (scoreField(query, fieldInfo(domainTitle)) >= 0.35) {
    return `属于领域「${domainTitle}」`
  }

  return '关键词相似度较高'
}

export function localMatch(
  utterance: string,
  state: DataFile,
  config: MatchingConfig
): LocalMatchResult {
  const query = normalizeText(utterance, { stripNoise: true })
  const domainById = new Map(state.domains.map((domain) => [domain.id, domain]))
  const nodeById = new Map(state.nodes.map((node) => [node.id, node]))
  const neighbors = buildNeighborIndex(state)

  const candidates: MatchCandidate[] = []

  for (const node of state.nodes) {
    const domain = domainById.get(node.domainId)
    if (!domain) continue

    const titleInfo = fieldInfo(node.title)
    const aliasInfos = node.aliases.map((alias) => fieldInfo(alias))
    const descriptionInfo = fieldInfo(node.description)
    const domainInfo = fieldInfo(domain.title)

    const titleScore = scoreField(query, titleInfo)
    const aliasScore = aliasInfos.reduce(
      (best, alias) => Math.max(best, scoreField(query, alias)),
      0
    )
    const descriptionScore = scoreField(query, descriptionInfo)
    const domainScore = scoreField(query, domainInfo)

    let neighborScore = 0
    for (const neighborId of neighbors.get(node.id) ?? []) {
      const neighbor = nodeById.get(neighborId)
      if (!neighbor) continue
      neighborScore = Math.max(neighborScore, scoreField(query, fieldInfo(neighbor.title)))
    }

    let score =
      0.55 * titleScore +
      0.25 * aliasScore +
      0.12 * descriptionScore +
      0.05 * domainScore +
      0.03 * neighborScore

    const titleHit = isLiteralHit(query.compact, titleInfo.compact)
    const aliasHit = aliasInfos.some((alias) => isLiteralHit(query.compact, alias.compact))
    const exact =
      query.compact === titleInfo.compact ||
      aliasInfos.some((alias) => query.compact === alias.compact)

    if (titleHit || aliasHit) score = Math.max(score, 0.88)
    if (exact) score = Math.max(score, 0.97)
    score = Math.min(1, Math.max(0, score))

    if (score < config.noMatchBelow) continue

    candidates.push({
      nodeId: node.id,
      nodeTitle: node.title,
      domainId: node.domainId,
      domainTitle: domain.title,
      score: Number(score.toFixed(3)),
      confidence: confidenceOf(score, config),
      reason: reasonFor(titleInfo, aliasInfos, query, node, domain.title),
      lit: node.litAt !== null,
      difficulty: node.difficulty,
      stage: node.stage
    })
  }

  candidates.sort((a, b) => b.score - a.score || a.nodeTitle.localeCompare(b.nodeTitle))
  const limited = candidates.slice(0, config.candidateLimit)
  const bestScore = limited.length > 0 ? limited[0].score : 0

  return {
    utterance,
    candidates: limited,
    bestScore,
    shouldOfferCreate: limited.length === 0 || bestScore < config.possibleScore,
    suggestCreateOnly: limited.length === 0 || bestScore < config.noMatchBelow
  }
}

import type { DataFile, DomainId, SkillNode } from '../schema/data'
import { DomainError } from '../domain/errors'
import { domainProgress, relatedNodes, unlitPrerequisites } from '../domain/progress'

export type SuggestionKind = 'consolidate' | 'deepen' | 'adjacent'

export interface SuggestionNextNode {
  nodeId: string
  title: string
  domainId: DomainId
  reason: string
  kind: SuggestionKind
}

export interface StudySuggestion {
  source: 'local' | 'ai'
  overview: string
  nextNodes: SuggestionNextNode[]
  advice: {
    consolidate: string[]
    deepen: string[]
    pitfalls: string[]
  }
}

const STAGE_RANK: Record<string, number> = {
  beginner: 0,
  elementary: 1,
  intermediate: 2,
  advanced: 3
}

const DIFFICULTY_RANK: Record<string, number> = {
  easy: 0,
  medium: 1,
  hard: 2,
  boss: 3
}

function sortNodes(nodes: SkillNode[]): SkillNode[] {
  return [...nodes].sort((a, b) => {
    const stageDiff = (STAGE_RANK[a.stage ?? ''] ?? 9) - (STAGE_RANK[b.stage ?? ''] ?? 9)
    if (stageDiff !== 0) return stageDiff
    const difficultyDiff = DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]
    if (difficultyDiff !== 0) return difficultyDiff
    return a.title.localeCompare(b.title)
  })
}

export function localSuggestions(state: DataFile, nodeId: string): StudySuggestion {
  const node = state.nodes.find((item) => item.id === nodeId)
  if (!node) throw new DomainError('NODE_NOT_FOUND', '找不到节点。')

  const domain = state.domains.find((item) => item.id === node.domainId)
  const domainTitle = domain?.title ?? '当前领域'
  const progress = domainProgress(node.domainId, state.nodes)
  const unlitPrereqs = unlitPrerequisites(node.id, state.nodes, state.edges)

  const picked = new Map<string, SuggestionNextNode>()
  const push = (candidate: SkillNode, kind: SuggestionKind, reason: string): void => {
    if (candidate.id === node.id || candidate.litAt !== null || picked.has(candidate.id)) return
    picked.set(candidate.id, {
      nodeId: candidate.id,
      title: candidate.title,
      domainId: candidate.domainId,
      reason,
      kind
    })
  }

  const outgoingIds = new Set(
    state.edges
      .filter((edge) => edge.type === 'prerequisite' && edge.sourceNodeId === node.id)
      .map((edge) => edge.targetNodeId)
  )
  for (const target of state.nodes.filter((item) => outgoingIds.has(item.id))) {
    push(target, 'deepen', '直接后续节点')
  }

  for (const related of relatedNodes(node.id, state.nodes, state.edges)) {
    push(related, 'adjacent', '关联节点')
  }

  const sameDomain = state.nodes.filter(
    (item) => item.domainId === node.domainId && item.id !== node.id
  )
  for (const item of sortNodes(sameDomain)) {
    push(item, 'deepen', '同领域下一阶段')
  }

  if (picked.size < 3) {
    const domainOrder = new Map(state.domains.map((item) => [item.id, item.sortOrder]))
    const otherDomains = sortNodes(
      state.nodes.filter((item) => item.domainId !== node.domainId)
    ).sort(
      (a, b) =>
        (domainOrder.get(a.domainId) ?? 0) - (domainOrder.get(b.domainId) ?? 0)
    )
    for (const item of otherDomains) {
      push(item, 'adjacent', '其他领域的相邻主题')
      if (picked.size >= 3) break
    }
  }

  const nextNodes = Array.from(picked.values()).slice(0, 3)
  const overview =
    unlitPrereqs.length > 0
      ? `「${node.title}」还有 ${unlitPrereqs.length} 个前置未点亮，建议先补齐基础，再继续前进。`
      : progress.cleared
        ? `「${domainTitle}」已全部点亮。可以巩固已学内容，或探索其他领域。`
        : `「${domainTitle}」已完成 ${progress.lit}/${progress.total} 个节点，继续沿着图谱前进吧。`

  const advice = {
    consolidate: [
      '用自己的话复述刚学的内容，并做 2–3 道典型题。',
      '24 小时内快速回顾一次，标记仍然模糊的概念。'
    ],
    deepen:
      nextNodes.length > 0
        ? ['按建议继续学习未点亮的后续节点。']
        : ['该领域已全部点亮，可尝试其他领域或自建更高阶段节点。'],
    pitfalls:
      unlitPrereqs.length > 0
        ? [`建议先补完前置：${unlitPrereqs.map((item) => item.title).join('、')}。`]
        : ['不要只收集节点而跳过练习，点亮前确保能独立复述。']
  }

  return { source: 'local', overview, nextNodes, advice }
}

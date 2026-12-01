import type { DomainId, Edge, SkillNode, Stage } from '../schema/data'

export const STAGE_ORDER: Stage[] = ['beginner', 'elementary', 'intermediate', 'advanced']

export type StageBucket = Stage | 'none'

export interface StageProgress {
  total: number
  lit: number
}

export interface DomainProgress {
  total: number
  lit: number
  cleared: boolean
  bossNode: SkillNode | null
  bossLit: boolean
  byStage: Record<StageBucket, StageProgress>
}

export function domainProgress(domainId: DomainId, nodes: SkillNode[]): DomainProgress {
  const domainNodes = nodes.filter((node) => node.domainId === domainId)
  const byStage: Record<StageBucket, StageProgress> = {
    beginner: { total: 0, lit: 0 },
    elementary: { total: 0, lit: 0 },
    intermediate: { total: 0, lit: 0 },
    advanced: { total: 0, lit: 0 },
    none: { total: 0, lit: 0 }
  }

  let lit = 0
  for (const node of domainNodes) {
    const bucket: StageBucket = node.stage ?? 'none'
    byStage[bucket].total += 1
    if (node.litAt !== null) {
      byStage[bucket].lit += 1
      lit += 1
    }
  }

  const bossNode = domainNodes.find((node) => node.difficulty === 'boss') ?? null

  return {
    total: domainNodes.length,
    lit,
    cleared: domainNodes.length > 0 && lit === domainNodes.length,
    bossNode,
    bossLit: bossNode !== null && bossNode.litAt !== null,
    byStage
  }
}

export function unlitPrerequisites(nodeId: string, nodes: SkillNode[], edges: Edge[]): SkillNode[] {
  const ids = new Set(
    edges
      .filter((edge) => edge.type === 'prerequisite' && edge.targetNodeId === nodeId)
      .map((edge) => edge.sourceNodeId)
  )
  return nodes.filter((node) => ids.has(node.id) && node.litAt === null)
}

export function prerequisiteTargets(nodeId: string, nodes: SkillNode[], edges: Edge[]): SkillNode[] {
  const ids = new Set(
    edges
      .filter((edge) => edge.type === 'prerequisite' && edge.sourceNodeId === nodeId)
      .map((edge) => edge.targetNodeId)
  )
  return nodes.filter((node) => ids.has(node.id))
}

export function relatedNodes(nodeId: string, nodes: SkillNode[], edges: Edge[]): SkillNode[] {
  const ids = new Set<string>()
  for (const edge of edges) {
    if (edge.type !== 'related') continue
    if (edge.sourceNodeId === nodeId) ids.add(edge.targetNodeId)
    else if (edge.targetNodeId === nodeId) ids.add(edge.sourceNodeId)
  }
  return nodes.filter((node) => ids.has(node.id))
}

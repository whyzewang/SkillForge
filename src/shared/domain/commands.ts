import type { GameConfig } from '../schema/config'
import type { DataFile, Edge, SampleLibrary, SkillNode } from '../schema/data'
import type {
  DomainCreateInput,
  DomainUpdateInput,
  EdgeCreateInput,
  EdgeUpdateInput,
  NodeCreateInput,
  NodeUpdateInput
} from '../schema/commands'
import { DomainError } from './errors'
import { createId } from './ids'
import { hasPrerequisiteCycle } from './validateGraph'

function touch(state: DataFile, now: Date, patch: Partial<DataFile>): DataFile {
  return {
    ...state,
    ...patch,
    revision: state.revision + 1,
    updatedAt: now.toISOString()
  }
}

function requireDomain(state: DataFile, domainId: string) {
  const domain = state.domains.find((item) => item.id === domainId)
  if (!domain) throw new DomainError('DOMAIN_NOT_FOUND', '找不到所属领域。')
  return domain
}

function requireNode(state: DataFile, nodeId: string) {
  const node = state.nodes.find((item) => item.id === nodeId)
  if (!node) throw new DomainError('NODE_NOT_FOUND', '找不到节点。')
  return node
}

function requireEdge(state: DataFile, edgeId: string) {
  const edge = state.edges.find((item) => item.id === edgeId)
  if (!edge) throw new DomainError('EDGE_NOT_FOUND', '找不到关系。')
  return edge
}

function assertSingleBoss(state: DataFile, domainId: string, exceptNodeId?: string): void {
  const existing = state.nodes.find(
    (node) =>
      node.domainId === domainId &&
      node.difficulty === 'boss' &&
      node.id !== exceptNodeId
  )
  if (existing) {
    throw new DomainError('BOSS_EXISTS', `领域内已有 Boss 节点「${existing.title}」。`, {
      difficulty: '每个领域只能有一个 Boss 节点'
    })
  }
}

function edgeSignature(type: Edge['type'], source: string, target: string): string {
  return type === 'related'
    ? `related:${[source, target].sort().join('|')}`
    : `prerequisite:${source}->${target}`
}

function validateEdge(
  state: DataFile,
  input: { sourceNodeId: string; targetNodeId: string; type: Edge['type'] },
  ignoreEdgeId?: string
): { source: SkillNode; target: SkillNode } {
  const source = requireNode(state, input.sourceNodeId)
  const target = requireNode(state, input.targetNodeId)

  if (source.id === target.id) {
    throw new DomainError('EDGE_SELF', '节点不能与自己建立关系。')
  }
  if (source.domainId !== target.domainId) {
    throw new DomainError('EDGE_CROSS_DOMAIN', 'v1 暂不支持跨领域关系。')
  }

  const signature = edgeSignature(input.type, source.id, target.id)
  const duplicate = state.edges.some(
    (edge) =>
      edge.id !== ignoreEdgeId && edgeSignature(edge.type, edge.sourceNodeId, edge.targetNodeId) === signature
  )
  if (duplicate) {
    throw new DomainError('EDGE_DUPLICATE', '这条关系已经存在。')
  }

  const remaining = ignoreEdgeId
    ? state.edges.filter((edge) => edge.id !== ignoreEdgeId)
    : state.edges
  const candidate: Edge = {
    id: ignoreEdgeId ?? 'edge_pending',
    sourceNodeId: source.id,
    targetNodeId: target.id,
    type: input.type,
    note: '',
    createdAt: new Date(0).toISOString()
  }
  if (hasPrerequisiteCycle([...remaining, candidate])) {
    throw new DomainError('EDGE_CYCLE', '这条前置关系会形成环，无法保存。')
  }

  return { source, target }
}

export function createDomain(state: DataFile, input: DomainCreateInput, now: Date): DataFile {
  const iso = now.toISOString()
  const sortOrder =
    input.sortOrder ??
    state.domains.reduce((max, domain) => Math.max(max, domain.sortOrder), 0) + 10
  const domain = {
    id: createId('dom'),
    title: input.title,
    description: input.description,
    icon: input.icon,
    color: input.color,
    sortOrder,
    createdAt: iso,
    updatedAt: iso
  }
  return touch(state, now, { domains: [...state.domains, domain] })
}

export function updateDomain(state: DataFile, input: DomainUpdateInput, now: Date): DataFile {
  requireDomain(state, input.id)
  const iso = now.toISOString()
  return touch(state, now, {
    domains: state.domains.map((domain) =>
      domain.id === input.id
        ? {
            ...domain,
            title: input.title,
            description: input.description,
            icon: input.icon,
            color: input.color,
            updatedAt: iso
          }
        : domain
    )
  })
}

export function deleteDomain(state: DataFile, domainId: string, now: Date): DataFile {
  requireDomain(state, domainId)
  const nodeIds = new Set(
    state.nodes.filter((node) => node.domainId === domainId).map((node) => node.id)
  )
  const domains = state.domains.filter((domain) => domain.id !== domainId)
  const nodes = state.nodes.filter((node) => node.domainId !== domainId)
  const edges = state.edges.filter(
    (edge) => !nodeIds.has(edge.sourceNodeId) && !nodeIds.has(edge.targetNodeId)
  )
  const lastActiveDomainId =
    state.profile.lastActiveDomainId === domainId
      ? (domains[0]?.id ?? null)
      : state.profile.lastActiveDomainId

  return touch(state, now, {
    domains,
    nodes,
    edges,
    profile: { ...state.profile, lastActiveDomainId }
  })
}

export function createNode(
  state: DataFile,
  input: NodeCreateInput,
  config: GameConfig,
  now: Date
): DataFile {
  requireDomain(state, input.domainId)
  if (input.difficulty === 'boss') assertSingleBoss(state, input.domainId)

  const iso = now.toISOString()
  const node: SkillNode = {
    id: createId('node'),
    domainId: input.domainId,
    title: input.title,
    aliases: Array.from(new Set(input.aliases)),
    description: input.description,
    icon: input.icon,
    difficulty: input.difficulty,
    xp: input.xp ?? config.xpPresets[input.difficulty],
    stage: input.stage,
    litAt: null,
    createdAt: iso,
    updatedAt: iso
  }

  return touch(state, now, { nodes: [...state.nodes, node] })
}

export function updateNode(state: DataFile, input: NodeUpdateInput, now: Date): DataFile {
  const existing = requireNode(state, input.id)
  if (
    existing.litAt !== null &&
    (input.difficulty !== existing.difficulty || input.xp !== existing.xp)
  ) {
    throw new DomainError(
      'LIT_NODE_IMMUTABLE',
      '已点亮的节点不能修改难度或经验值，以免影响历史记录。',
      { difficulty: '已点亮节点不可修改', xp: '已点亮节点不可修改' }
    )
  }
  if (input.difficulty === 'boss') {
    assertSingleBoss(state, existing.domainId, existing.id)
  }

  const iso = now.toISOString()
  return touch(state, now, {
    nodes: state.nodes.map((node) =>
      node.id === input.id
        ? {
            ...node,
            title: input.title,
            aliases: Array.from(new Set(input.aliases)),
            description: input.description,
            icon: input.icon,
            difficulty: input.difficulty,
            xp: input.xp,
            stage: input.stage,
            updatedAt: iso
          }
        : node
    )
  })
}

export function deleteNode(state: DataFile, nodeId: string, now: Date): DataFile {
  requireNode(state, nodeId)
  return touch(state, now, {
    nodes: state.nodes.filter((node) => node.id !== nodeId),
    edges: state.edges.filter(
      (edge) => edge.sourceNodeId !== nodeId && edge.targetNodeId !== nodeId
    )
  })
}

export function createEdge(state: DataFile, input: EdgeCreateInput, now: Date): DataFile {
  validateEdge(state, input)
  const iso = now.toISOString()
  const edge: Edge = {
    id: createId('edge'),
    sourceNodeId: input.sourceNodeId,
    targetNodeId: input.targetNodeId,
    type: input.type,
    note: input.note,
    createdAt: iso
  }
  return touch(state, now, { edges: [...state.edges, edge] })
}

export function updateEdge(state: DataFile, input: EdgeUpdateInput, now: Date): DataFile {
  requireEdge(state, input.id)
  validateEdge(state, input, input.id)
  return touch(state, now, {
    edges: state.edges.map((edge) =>
      edge.id === input.id
        ? {
            ...edge,
            sourceNodeId: input.sourceNodeId,
            targetNodeId: input.targetNodeId,
            type: input.type,
            note: input.note
          }
        : edge
    )
  })
}

export function deleteEdge(state: DataFile, edgeId: string, now: Date): DataFile {
  requireEdge(state, edgeId)
  return touch(state, now, {
    edges: state.edges.filter((edge) => edge.id !== edgeId)
  })
}

export function updateProfile(state: DataFile, displayName: string, now: Date): DataFile {
  return touch(state, now, {
    profile: { ...state.profile, displayName }
  })
}

export function completeOnboarding(state: DataFile, now: Date): DataFile {
  return touch(state, now, {
    profile: { ...state.profile, onboardingCompleted: true }
  })
}

export function applySampleLibrary(
  state: DataFile,
  sample: SampleLibrary,
  now: Date
): DataFile {
  const isEmpty =
    state.domains.length === 0 &&
    state.nodes.length === 0 &&
    state.edges.length === 0 &&
    state.activity.length === 0
  if (!isEmpty) {
    throw new DomainError(
      'DATA_NOT_EMPTY',
      '示例技能库只能载入到空数据中。请先导出备份并清空现有数据。'
    )
  }

  const iso = now.toISOString()
  return touch(state, now, {
    domains: sample.domains.map((domain) => ({ ...domain, createdAt: iso, updatedAt: iso })),
    nodes: sample.nodes.map((node) => ({
      ...node,
      litAt: null,
      createdAt: iso,
      updatedAt: iso
    })),
    edges: sample.edges.map((edge) => ({ ...edge, createdAt: iso }))
  })
}

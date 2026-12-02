import type { GameConfig } from '../schema/config'
import type { DataFile, DomainId, EdgeId, NodeId, SkillNode } from '../schema/data'
import type {
  CreateDomainAction,
  CreateNodeAction,
  ProposalAction
} from '../schema/analysis'
import {
  DOMAIN_PLAN_MAX_NODES,
  DOMAIN_PLAN_MIN_NODES
} from '../schema/analysis'
import { DomainError } from './errors'
import { applyLightUp, type LightUpTransition } from './lightUp'
import { createDomain, createEdge, createNode } from './commands'
import { hasPrerequisiteCycle } from './validateGraph'

export interface ProposalApplyOutcome {
  state: DataFile
  createdDomainIds: DomainId[]
  createdNodeIds: NodeId[]
  createdEdgeIds: EdgeId[]
  lightUp: LightUpTransition | null
}

function compareKey(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

function requireDomain(state: DataFile, domainId: string) {
  const domain = state.domains.find((item) => item.id === domainId)
  if (!domain) throw new DomainError('DOMAIN_NOT_FOUND', '找不到所属领域。')
  return domain
}

function validateLinks(state: DataFile, action: CreateNodeAction): void {
  const seen = new Set<string>()
  for (const link of action.links) {
    const target = state.nodes.find((node) => node.id === link.nodeId)
    if (!target) {
      throw new DomainError('NODE_NOT_FOUND', `关联节点不存在：${link.nodeId}`)
    }
    if (target.domainId !== action.domainId) {
      throw new DomainError('EDGE_CROSS_DOMAIN', 'v1 暂不支持跨领域关系。')
    }
    const key =
      link.type === 'related'
        ? `related:${link.nodeId}`
        : `${link.type}:${link.nodeId}:${link.direction}`
    if (seen.has(key)) {
      throw new DomainError('EDGE_DUPLICATE', '同一条建议关系重复出现。')
    }
    seen.add(key)
  }
}

function validateCreateNode(state: DataFile, action: CreateNodeAction): void {
  const domain = requireDomain(state, action.domainId)
  const key = compareKey(action.node.title)
  const duplicate = state.nodes.some(
    (node) => node.domainId === domain.id && compareKey(node.title) === key
  )
  if (duplicate) {
    throw new DomainError(
      'NODE_DUPLICATE',
      `领域「${domain.title}」内已有同名节点「${action.node.title}」。请修改标题后再创建。`,
      { title: '领域内已存在同名节点' }
    )
  }
  validateLinks(state, action)
}

export function validateCreateDomainPlan(
  state: DataFile,
  action: CreateDomainAction
): void {
  const domainKey = compareKey(action.domain.title)
  const duplicateDomain = state.domains.some(
    (domain) => compareKey(domain.title) === domainKey
  )
  if (duplicateDomain) {
    throw new DomainError(
      'DOMAIN_DUPLICATE',
      `已经存在同名领域「${action.domain.title}」。请修改领域名称。`,
      { title: '领域名称已存在' }
    )
  }

  if (
    action.nodes.length < DOMAIN_PLAN_MIN_NODES ||
    action.nodes.length > DOMAIN_PLAN_MAX_NODES
  ) {
    throw new DomainError(
      'DOMAIN_PLAN_INVALID',
      `领域规划需要 ${DOMAIN_PLAN_MIN_NODES}–${DOMAIN_PLAN_MAX_NODES} 个节点。`
    )
  }

  const tempIds = new Set<string>()
  const titleKeys = new Set<string>()
  let bossCount = 0
  for (const node of action.nodes) {
    if (tempIds.has(node.tempId)) {
      throw new DomainError('DOMAIN_PLAN_INVALID', `临时节点 ID 重复：${node.tempId}`)
    }
    tempIds.add(node.tempId)
    const titleKey = compareKey(node.title)
    if (!titleKey || titleKeys.has(titleKey)) {
      throw new DomainError('DOMAIN_PLAN_INVALID', `领域内节点标题重复：${node.title}`)
    }
    titleKeys.add(titleKey)
    if (node.difficulty === 'boss') bossCount += 1
  }
  if (bossCount > 1) {
    throw new DomainError('BOSS_EXISTS', '一个领域只能有一个 Boss 节点。')
  }

  const edgeKeys = new Set<string>()
  for (const edge of action.edges) {
    if (!tempIds.has(edge.sourceTempId) || !tempIds.has(edge.targetTempId)) {
      throw new DomainError('DOMAIN_PLAN_INVALID', '关系引用了不存在的临时节点。')
    }
    if (edge.sourceTempId === edge.targetTempId) {
      throw new DomainError('EDGE_SELF', '节点不能与自己建立关系。')
    }
    const key =
      edge.type === 'related'
        ? `related:${[edge.sourceTempId, edge.targetTempId].sort().join('|')}`
        : `prerequisite:${edge.sourceTempId}->${edge.targetTempId}`
    if (edgeKeys.has(key)) {
      throw new DomainError('EDGE_DUPLICATE', '领域规划中存在重复关系。')
    }
    edgeKeys.add(key)
  }

  const cycle = hasPrerequisiteCycle(
    action.edges.map((edge) => ({
      sourceNodeId: edge.sourceTempId,
      targetNodeId: edge.targetTempId,
      type: edge.type
    }))
  )
  if (cycle) {
    throw new DomainError('EDGE_CYCLE', '领域规划中的前置关系形成了环。')
  }
}

export function validateProposalAction(
  state: DataFile,
  action: ProposalAction,
  _config: GameConfig
): void {
  if (action.type === 'light_existing') {
    if (!state.nodes.some((node) => node.id === action.nodeId)) {
      throw new DomainError('NODE_NOT_FOUND', '要建议点亮的节点不存在。')
    }
    return
  }
  if (action.type === 'create_node') {
    validateCreateNode(state, action)
    return
  }
  validateCreateDomainPlan(state, action)
}

function newNodeOf(before: Set<string>, nodes: SkillNode[]): SkillNode {
  const created = nodes.find((node) => !before.has(node.id))
  if (!created) throw new DomainError('INTERNAL', '创建节点后未能定位新节点。')
  return created
}

export function applyProposalAction(input: {
  state: DataFile
  action: ProposalAction
  config: GameConfig
  now: Date
}): ProposalApplyOutcome {
  const { state, action, config, now } = input
  validateProposalAction(state, action, config)

  if (action.type === 'light_existing') {
    const lightUp = applyLightUp({
      state,
      nodeId: action.nodeId,
      now,
      config
    })
    return {
      state: lightUp.state,
      createdDomainIds: [],
      createdNodeIds: [],
      createdEdgeIds: [],
      lightUp
    }
  }

  if (action.type === 'create_node') {
    const beforeNodeIds = new Set(state.nodes.map((node) => node.id))
    const beforeEdgeIds = new Set(state.edges.map((edge) => edge.id))

    let next = createNode(
      state,
      {
        domainId: action.domainId,
        title: action.node.title,
        aliases: action.node.aliases,
        description: action.node.description,
        icon: action.node.icon,
        difficulty: action.node.difficulty,
        xp: action.node.xp ?? undefined,
        stage: action.node.stage
      },
      config,
      now
    )
    const created = newNodeOf(beforeNodeIds, next.nodes)

    for (const link of action.links) {
      const sourceNodeId =
        link.direction === 'in' ? link.nodeId : created.id
      const targetNodeId =
        link.direction === 'in' ? created.id : link.nodeId
      next = createEdge(
        next,
        {
          sourceNodeId,
          targetNodeId,
          type: link.type,
          note: ''
        },
        now
      )
    }

    const createdEdgeIds = next.edges
      .filter((edge) => !beforeEdgeIds.has(edge.id))
      .map((edge) => edge.id)

    let lightUp: LightUpTransition | null = null
    if (action.lightAfterCreate) {
      lightUp = applyLightUp({
        state: next,
        nodeId: created.id,
        now,
        config
      })
      next = lightUp.state
    }

    return {
      state: next,
      createdDomainIds: [],
      createdNodeIds: [created.id],
      createdEdgeIds,
      lightUp
    }
  }

  const beforeDomainIds = new Set(state.domains.map((domain) => domain.id))
  const beforeEdgeIds = new Set(state.edges.map((edge) => edge.id))
  let next = createDomain(
    state,
    {
      title: action.domain.title,
      description: action.domain.description,
      icon: action.domain.icon,
      color: action.domain.color
    },
    now
  )
  const createdDomain = next.domains.find(
    (domain) => !beforeDomainIds.has(domain.id)
  )
  if (!createdDomain) {
    throw new DomainError('INTERNAL', '创建领域后未能定位新领域。')
  }

  const nodeIdByTempId = new Map<string, string>()
  const beforeNodeIds = new Set(next.nodes.map((node) => node.id))
  for (const draft of action.nodes) {
    next = createNode(
      next,
      {
        domainId: createdDomain.id,
        title: draft.title,
        aliases: draft.aliases,
        description: draft.description,
        icon: draft.icon,
        difficulty: draft.difficulty,
        xp: draft.xp ?? undefined,
        stage: draft.stage
      },
      config,
      now
    )
    const created = newNodeOf(beforeNodeIds, next.nodes)
    beforeNodeIds.add(created.id)
    nodeIdByTempId.set(draft.tempId, created.id)
  }

  for (const edge of action.edges) {
    const sourceNodeId = nodeIdByTempId.get(edge.sourceTempId)
    const targetNodeId = nodeIdByTempId.get(edge.targetTempId)
    if (!sourceNodeId || !targetNodeId) {
      throw new DomainError('INTERNAL', '领域规划关系映射失败。')
    }
    next = createEdge(
      next,
      {
        sourceNodeId,
        targetNodeId,
        type: edge.type,
        note: edge.note
      },
      now
    )
  }

  return {
    state: next,
    createdDomainIds: [createdDomain.id],
    createdNodeIds: Array.from(nodeIdByTempId.values()),
    createdEdgeIds: next.edges
      .filter((edge) => !beforeEdgeIds.has(edge.id))
      .map((edge) => edge.id),
    lightUp: null
  }
}

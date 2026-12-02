import dagre from '@dagrejs/dagre'
import type { DataFile, Edge as SkillEdge, SkillNode, Stage } from '@shared/schema/data'
import {
  MarkerType,
  type BuiltInEdge,
  type Edge as FlowEdge,
  type Node
} from '@xyflow/react'
import {
  DOMAIN_TITLE_H,
  NODE_H,
  NODE_W,
  PAD,
  packBlocks,
  pickHandles
} from './graphGeometry'

export const NODE_WIDTH = NODE_W
export const NODE_HEIGHT = NODE_H

export type SkillNodeData = { node: SkillNode; accentColor: string }
export type SkillFlowNode = Node<SkillNodeData, 'skill'>

export type DomainLaneData = {
  title: string
  color: string
  count: number
  width: number
  height: number
}
export type DomainLaneNode = Node<DomainLaneData, 'domainLane'>

export interface GraphLayout {
  nodes: Array<SkillFlowNode | DomainLaneNode>
  edges: FlowEdge[]
  width: number
  height: number
}

const STAGE_RANK: Record<Stage | 'none', number> = {
  beginner: 0,
  elementary: 1,
  intermediate: 2,
  advanced: 3,
  none: 4
}

const DIFFICULTY_RANK: Record<SkillNode['difficulty'], number> = {
  easy: 0,
  medium: 1,
  hard: 2,
  boss: 3
}

function sortForFlow(nodes: SkillNode[]): SkillNode[] {
  return [...nodes].sort(
    (a, b) =>
      STAGE_RANK[a.stage ?? 'none'] - STAGE_RANK[b.stage ?? 'none'] ||
      DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] ||
      a.title.localeCompare(b.title) ||
      a.id.localeCompare(b.id)
  )
}

function relevantEdges(nodes: SkillNode[], edges: SkillEdge[]): SkillEdge[] {
  const ids = new Set(nodes.map((node) => node.id))
  return edges.filter(
    (edge) => ids.has(edge.sourceNodeId) && ids.has(edge.targetNodeId)
  )
}

function buildFlowEdge(input: {
  edge: SkillEdge
  source: SkillNode
  target: SkillNode
  sourcePosition: { x: number; y: number }
  targetPosition: { x: number; y: number }
  accent: string
  parallelIndex: number
}): BuiltInEdge {
  const { edge, source, target, accent, parallelIndex } = input
  const related = edge.type === 'related'
  const handles = pickHandles(input.sourcePosition, input.targetPosition, parallelIndex)
  const bothLit = source.litAt !== null && target.litAt !== null

  return {
    id: edge.id,
    source: edge.sourceNodeId,
    target: edge.targetNodeId,
    sourceHandle: handles.sourceHandle,
    targetHandle: handles.targetHandle,
    type: 'smoothstep',
    pathOptions: { borderRadius: 14, offset: 24 },
    style: {
      stroke: accent,
      strokeWidth: related ? 1.3 : 1.6,
      strokeOpacity: bothLit ? 0.95 : 0.6,
      strokeDasharray: related ? '5 4' : undefined
    },
    markerEnd: related
      ? undefined
      : { type: MarkerType.ArrowClosed, color: accent, width: 13, height: 13 }
  }
}

function nextParallelIndex(counters: Map<string, number>, edge: SkillEdge): number {
  const key = `${edge.sourceNodeId}->${edge.targetNodeId}`
  const index = counters.get(key) ?? 0
  counters.set(key, index + 1)
  return index
}

function flowCoordinates(nodes: SkillNode[], edges: SkillEdge[]) {
  const graph = new dagre.graphlib.Graph()
  graph.setGraph({
    rankdir: 'LR',
    nodesep: 30,
    ranksep: 72,
    marginx: 24,
    marginy: 24
  })
  graph.setDefaultEdgeLabel(() => ({}))

  for (const node of sortForFlow(nodes)) {
    graph.setNode(node.id, { width: NODE_W, height: NODE_H })
  }
  for (const edge of edges) {
    if (edge.type === 'prerequisite') {
      graph.setEdge(edge.sourceNodeId, edge.targetNodeId)
    }
  }

  dagre.layout(graph)
  return graph
}

function normalize(nodes: SkillFlowNode[]): {
  nodes: SkillFlowNode[]
  width: number
  height: number
} {
  if (nodes.length === 0) return { nodes: [], width: 0, height: 0 }
  const minX = Math.min(...nodes.map((node) => node.position.x))
  const minY = Math.min(...nodes.map((node) => node.position.y))
  const maxX = Math.max(...nodes.map((node) => node.position.x + NODE_W))
  const maxY = Math.max(...nodes.map((node) => node.position.y + NODE_H))
  return {
    nodes: nodes.map((node) => ({
      ...node,
      position: { x: node.position.x - minX, y: node.position.y - minY }
    })),
    width: maxX - minX,
    height: maxY - minY
  }
}

function flowLayoutDomain(
  nodes: SkillNode[],
  edges: SkillEdge[],
  accent: string
): GraphLayout {
  const related = relevantEdges(nodes, edges)
  const graph = flowCoordinates(nodes, related)
  const counters = new Map<string, number>()
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const flowNodes: SkillFlowNode[] = nodes.map((node) => {
    const point = graph.node(node.id) as { x: number; y: number }
    return {
      id: node.id,
      type: 'skill',
      position: {
        x: point.x - NODE_W / 2,
        y: point.y - NODE_H / 2
      },
      data: { node, accentColor: accent },
      draggable: false,
      selectable: true,
      zIndex: 1
    }
  })
  const normalized = normalize(flowNodes)
  const positions = new Map(
    normalized.nodes.map((node) => [node.id, node.position])
  )
  const flowEdges = related
    .map((edge) => {
      const source = nodeById.get(edge.sourceNodeId)
      const target = nodeById.get(edge.targetNodeId)
      const sourcePosition = positions.get(edge.sourceNodeId)
      const targetPosition = positions.get(edge.targetNodeId)
      if (!source || !target || !sourcePosition || !targetPosition) return null
      return buildFlowEdge({
        edge,
        source,
        target,
        sourcePosition,
        targetPosition,
        accent,
        parallelIndex: nextParallelIndex(counters, edge)
      })
    })
    .filter((edge) => edge !== null)

  return {
    nodes: normalized.nodes,
    edges: flowEdges,
    width: normalized.width,
    height: normalized.height
  }
}

export function layoutDomain(
  nodes: SkillNode[],
  edges: SkillEdge[],
  accent = 'var(--sf-graph-edge)'
): GraphLayout {
  return flowLayoutDomain(nodes, edges, accent)
}

export function layoutAllDomains(
  state: Pick<DataFile, 'domains' | 'nodes' | 'edges'>,
  options: { accents: Record<string, string> }
): { nodes: Array<SkillFlowNode | DomainLaneNode>; edges: FlowEdge[] } {
  const domains = [...state.domains].sort((a, b) => a.sortOrder - b.sortOrder)
  const entries = domains
    .map((domain) => ({
      domain,
      domainNodes: state.nodes.filter((node) => node.domainId === domain.id)
    }))
    .filter((entry) => entry.domainNodes.length > 0)

  const layouts = entries.map(({ domain, domainNodes }) => ({
    domain,
    count: domainNodes.length,
    layout: flowLayoutDomain(
      domainNodes,
      state.edges,
      options.accents[domain.id] ?? domain.color
    )
  }))
  const positions = packBlocks(
    layouts.map(({ layout }) => ({
      width: layout.width + PAD * 2,
      height: layout.height + PAD + DOMAIN_TITLE_H + PAD
    })),
    1
  )
  const nodes: Array<SkillFlowNode | DomainLaneNode> = []
  const edges: FlowEdge[] = []

  layouts.forEach(({ domain, count, layout }, index) => {
    const offset = positions[index]
    const accent = options.accents[domain.id] ?? domain.color
    const width = layout.width + PAD * 2
    const height = layout.height + PAD + DOMAIN_TITLE_H + PAD

    nodes.push({
      id: `lane_${domain.id}`,
      type: 'domainLane',
      position: { x: offset.x, y: offset.y },
      width,
      height,
      data: {
        title: domain.title,
        color: accent,
        count,
        width,
        height
      },
      draggable: false,
      selectable: false,
      zIndex: -1
    })

    for (const node of layout.nodes) {
      nodes.push({
        ...node,
        position: {
          x: node.position.x + offset.x + PAD,
          y: node.position.y + offset.y + PAD + DOMAIN_TITLE_H
        }
      })
    }
    edges.push(...layout.edges)
  })

  return { nodes, edges }
}

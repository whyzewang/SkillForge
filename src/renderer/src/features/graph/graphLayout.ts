import dagre from '@dagrejs/dagre'
import type { DataFile, Edge as SkillEdge, SkillNode } from '@shared/schema/data'
import { MarkerType, type Edge as FlowEdge, type Node } from '@xyflow/react'

export const NODE_WIDTH = 172
export const NODE_HEIGHT = 64

export type SkillNodeData = { node: SkillNode }
export type SkillFlowNode = Node<SkillNodeData, 'skill'>

export type DomainLabelData = { title: string; color: string }
export type DomainLabelNode = Node<DomainLabelData, 'domainLabel'>

export interface GraphLayout {
  nodes: Array<SkillFlowNode | DomainLabelNode>
  edges: FlowEdge[]
  width: number
  height: number
}

function toFlowEdge(edge: SkillEdge): FlowEdge {
  const color =
    edge.type === 'related' ? 'var(--sf-graph-edge-related)' : 'var(--sf-graph-edge)'
  return {
    id: edge.id,
    source: edge.sourceNodeId,
    target: edge.targetNodeId,
    type: 'smoothstep',
    style: {
      stroke: color,
      strokeWidth: 1.4,
      strokeDasharray: edge.type === 'related' ? '4 4' : undefined
    },
    markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 }
  }
}

function normalize(nodes: SkillFlowNode[]): {
  nodes: SkillFlowNode[]
  width: number
  height: number
} {
  if (nodes.length === 0) return { nodes: [], width: 0, height: 0 }
  const minX = Math.min(...nodes.map((node) => node.position.x))
  const minY = Math.min(...nodes.map((node) => node.position.y))
  const maxX = Math.max(...nodes.map((node) => node.position.x + NODE_WIDTH))
  const maxY = Math.max(...nodes.map((node) => node.position.y + NODE_HEIGHT))
  return {
    nodes: nodes.map((node) => ({
      ...node,
      position: { x: node.position.x - minX, y: node.position.y - minY }
    })),
    width: maxX - minX,
    height: maxY - minY
  }
}

export function layoutDomain(nodes: SkillNode[], edges: SkillEdge[]): GraphLayout {
  const nodeIds = new Set(nodes.map((node) => node.id))
  const relevantEdges = edges.filter(
    (edge) => nodeIds.has(edge.sourceNodeId) && nodeIds.has(edge.targetNodeId)
  )

  const graph = new dagre.graphlib.Graph()
  graph.setGraph({
    rankdir: 'LR',
    nodesep: 28,
    ranksep: 68,
    marginx: 24,
    marginy: 24
  })
  graph.setDefaultEdgeLabel(() => ({}))

  for (const node of nodes) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const edge of relevantEdges) {
    graph.setEdge(edge.sourceNodeId, edge.targetNodeId)
  }

  dagre.layout(graph)

  const flowNodes: SkillFlowNode[] = nodes.map((node) => {
    const point = graph.node(node.id) as { x: number; y: number }
    return {
      id: node.id,
      type: 'skill',
      position: {
        x: point.x - NODE_WIDTH / 2,
        y: point.y - NODE_HEIGHT / 2
      },
      data: { node },
      draggable: false,
      selectable: true
    }
  })

  const normalized = normalize(flowNodes)
  return {
    nodes: normalized.nodes,
    edges: relevantEdges.map(toFlowEdge),
    width: normalized.width,
    height: normalized.height
  }
}

export function layoutAllDomains(
  state: Pick<DataFile, 'domains' | 'nodes' | 'edges'>
): { nodes: Array<SkillFlowNode | DomainLabelNode>; edges: FlowEdge[] } {
  const domains = [...state.domains].sort((a, b) => a.sortOrder - b.sortOrder)
  const columnGap = 120
  const rowGap = 150
  const labelGap = 38
  const perRow = 2

  const nodes: Array<SkillFlowNode | DomainLabelNode> = []
  const edges: FlowEdge[] = []

  let cursorX = 0
  let cursorY = 0
  let rowHeight = 0
  let column = 0

  for (const domain of domains) {
    const domainNodes = state.nodes.filter((node) => node.domainId === domain.id)
    if (domainNodes.length === 0) continue

    const layout = layoutDomain(domainNodes, state.edges)
    if (column >= perRow) {
      column = 0
      cursorX = 0
      cursorY += rowHeight + rowGap
      rowHeight = 0
    }

    nodes.push({
      id: `label_${domain.id}`,
      type: 'domainLabel',
      position: { x: cursorX, y: cursorY },
      data: { title: domain.title, color: domain.color },
      draggable: false,
      selectable: false
    })

    const offsetY = cursorY + labelGap
    for (const node of layout.nodes) {
      nodes.push({
        ...node,
        position: { x: node.position.x + cursorX, y: node.position.y + offsetY }
      })
    }
    for (const edge of layout.edges) {
      edges.push(edge)
    }

    cursorX += layout.width + columnGap
    rowHeight = Math.max(rowHeight, layout.height + labelGap)
    column += 1
  }

  return { nodes, edges }
}

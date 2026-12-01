import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type NodeProps,
  type NodeTypes
} from '@xyflow/react'
import type { SkillNode } from '@shared/schema/data'
import { CheckCircle2, Crown } from 'lucide-react'
import { cn, DIFFICULTY_LABELS, stageLabel } from '../../lib/format'
import { iconFor } from '../../lib/icons'
import type {
  DomainLabelData,
  DomainLabelNode,
  SkillFlowNode,
  SkillNodeData
} from './graphLayout'

function SkillNodeView({ data, selected }: NodeProps<SkillFlowNode>): React.JSX.Element {
  const node: SkillNode = data.node
  const lit = node.litAt !== null
  const boss = node.difficulty === 'boss'
  const Icon = iconFor(node.icon)

  return (
    <div
      className={cn(
        'group flex h-16 w-[172px] items-center gap-2.5 rounded-xl border px-3 text-left transition-colors',
        lit
          ? 'border-accent-line bg-graph-node-lit sf-shadow-glow'
          : 'border-line bg-graph-node',
        selected && 'ring-2 ring-accent-line'
      )}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-fg-subtle" />
      <div
        className={cn(
          'grid h-8 w-8 shrink-0 place-items-center rounded-lg border',
          lit
            ? 'border-accent-line bg-accent-soft text-accent-text'
            : 'border-line bg-surface-hover text-fg-muted'
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span
            className={cn(
              'truncate text-[12px] font-medium',
              lit ? 'text-accent-text' : 'text-fg'
            )}
          >
            {node.title}
          </span>
          {boss ? <Crown className="h-3 w-3 shrink-0 text-accent" /> : null}
          {lit ? <CheckCircle2 className="ml-auto h-3 w-3 shrink-0 text-success" /> : null}
        </div>
        <p className="mt-0.5 truncate text-[10px] text-fg-muted">
          {DIFFICULTY_LABELS[node.difficulty]} · {stageLabel(node.stage)}
        </p>
      </div>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-fg-subtle" />
    </div>
  )
}

function DomainLabelView({ data }: NodeProps<DomainLabelNode>): React.JSX.Element {
  const label = data as DomainLabelData
  return (
    <div className="flex items-center gap-2">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: label.color }} />
      <span className="whitespace-nowrap text-sm font-semibold text-fg">
        {label.title}
      </span>
    </div>
  )
}

const NODE_TYPES = {
  skill: SkillNodeView,
  domainLabel: DomainLabelView
} as unknown as NodeTypes

export function SkillGraph({
  nodes,
  edges,
  onSelectNode,
  minimap = false,
  className
}: {
  nodes: Array<SkillFlowNode | DomainLabelNode>
  edges: Edge[]
  onSelectNode: (nodeId: string) => void
  minimap?: boolean
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('h-[420px] w-full overflow-hidden rounded-2xl border border-line bg-surface', className)}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.16, minZoom: 0.45, maxZoom: 0.95 }}
        minZoom={0.45}
        maxZoom={1.6}
        nodesDraggable={false}
        nodesConnectable={false}
        edgesFocusable={false}
        onNodeClick={(_event, flowNode) => {
          if (flowNode.type === 'skill') {
            onSelectNode((flowNode.data as SkillNodeData).node.id)
          }
        }}
      >
        <Background gap={26} size={1} color="var(--sf-graph-grid)" />
        <Controls showInteractive={false} position="bottom-right" />
        {minimap ? (
          <MiniMap
            position="bottom-left"
            pannable
            zoomable
            maskColor="var(--sf-graph-mask)"
            style={{ backgroundColor: 'var(--sf-surface-raised)' }}
          />
        ) : null}
      </ReactFlow>
    </div>
  )
}

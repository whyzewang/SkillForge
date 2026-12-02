import { useEffect, useRef, useState } from 'react'
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type GetMiniMapNodeAttribute,
  type NodeProps,
  type NodeTypes,
  type ReactFlowInstance
} from '@xyflow/react'
import type { SkillNode } from '@shared/schema/data'
import { CheckCircle2, Crown } from 'lucide-react'
import { cn, DIFFICULTY_LABELS, stageLabel } from '../../lib/format'
import { iconFor } from '../../lib/icons'
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  type DomainLaneData,
  type DomainLaneNode,
  type SkillFlowNode,
  type SkillNodeData
} from './graphLayout'
import { HANDLE_SLOTS, PAD } from './graphGeometry'

const HANDLE_CLASS = '!h-1 !w-1 !border-0 !bg-transparent'

const minimapNodeColor: GetMiniMapNodeAttribute = (node) =>
  node.type === 'domainLane' ? 'transparent' : undefined

function SkillNodeView({ data, selected }: NodeProps<SkillFlowNode>): React.JSX.Element {
  const node: SkillNode = data.node
  const lit = node.litAt !== null
  const boss = node.difficulty === 'boss'
  const Icon = iconFor(node.icon)

  return (
    <div
      className={cn(
        'group relative flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-center transition-colors',
        lit
          ? 'border-accent-line bg-graph-node-lit sf-shadow-glow'
          : 'border-line bg-graph-node',
        selected && 'ring-2 ring-accent-line'
      )}
      style={{ width: NODE_WIDTH, height: NODE_HEIGHT }}
      title={node.title}
      aria-label={`${node.title}，${DIFFICULTY_LABELS[node.difficulty]}，${stageLabel(node.stage)}${lit ? '，已点亮' : ''}`}
    >
      {Array.from({ length: HANDLE_SLOTS }, (_, slot) => (
        <Handle
          key={`target-left-${slot}`}
          id={`target-left-${slot}`}
          type="target"
          position={Position.Left}
          style={{ top: `${25 + slot * 25}%` }}
          className={HANDLE_CLASS}
        />
      ))}
      {Array.from({ length: HANDLE_SLOTS }, (_, slot) => (
        <Handle
          key={`source-left-${slot}`}
          id={`source-left-${slot}`}
          type="source"
          position={Position.Left}
          style={{ top: `${25 + slot * 25}%` }}
          className={HANDLE_CLASS}
        />
      ))}
      {Array.from({ length: HANDLE_SLOTS }, (_, slot) => (
        <Handle
          key={`target-right-${slot}`}
          id={`target-right-${slot}`}
          type="target"
          position={Position.Right}
          style={{ top: `${25 + slot * 25}%` }}
          className={HANDLE_CLASS}
        />
      ))}
      {Array.from({ length: HANDLE_SLOTS }, (_, slot) => (
        <Handle
          key={`source-right-${slot}`}
          id={`source-right-${slot}`}
          type="source"
          position={Position.Right}
          style={{ top: `${25 + slot * 25}%` }}
          className={HANDLE_CLASS}
        />
      ))}
      <Handle
        id="source-top"
        type="source"
        position={Position.Top}
        className={HANDLE_CLASS}
      />
      <Handle
        id="target-top"
        type="target"
        position={Position.Top}
        className={HANDLE_CLASS}
      />
      <Handle
        id="source-bottom"
        type="source"
        position={Position.Bottom}
        className={HANDLE_CLASS}
      />
      <Handle
        id="target-bottom"
        type="target"
        position={Position.Bottom}
        className={HANDLE_CLASS}
      />
      <span
        className="pointer-events-none absolute inset-x-3 top-1 h-0.5 rounded-full opacity-60"
        style={{ backgroundColor: data.accentColor }}
      />
      {boss ? (
        <Crown className="absolute right-1.5 top-1.5 z-10 h-3 w-3 text-accent" />
      ) : null}
      {lit ? (
        <CheckCircle2 className="absolute left-1.5 top-1.5 z-10 h-3 w-3 text-success" />
      ) : null}
      <div
        className={cn(
          'grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
          lit
            ? 'border-accent-line bg-accent-soft text-accent-text'
            : 'border-line bg-surface-hover text-fg-muted'
        )}
      >
        <Icon className="h-[18px] w-[18px]" />
      </div>
      <div className="w-full min-w-0">
        <p
          className={cn(
            'line-clamp-2 break-words text-[11px] font-medium leading-4',
            lit ? 'text-accent-text' : 'text-fg'
          )}
        >
          {node.title}
        </p>
        <p className="mt-0.5 truncate text-[10px] leading-3 text-fg-muted">
          {DIFFICULTY_LABELS[node.difficulty]} · {stageLabel(node.stage)}
        </p>
      </div>
    </div>
  )
}

function DomainLaneView({ data }: NodeProps<DomainLaneNode>): React.JSX.Element {
  const lane = data as DomainLaneData
  return (
    <div
      className="pointer-events-none relative h-full w-full rounded-2xl border border-dashed"
      style={{
        width: lane.width,
        height: lane.height,
        borderColor: lane.color,
        backgroundColor: `color-mix(in srgb, ${lane.color} 5%, transparent)`
      }}
    >
      <div className="absolute flex items-center gap-2" style={{ left: PAD, top: PAD }}>
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: lane.color }} />
        <span className="whitespace-nowrap text-sm font-semibold text-fg">{lane.title}</span>
        <span className="text-[11px] text-fg-subtle">{lane.count}</span>
      </div>
    </div>
  )
}

const NODE_TYPES = {
  skill: SkillNodeView,
  domainLane: DomainLaneView
} as unknown as NodeTypes

export function SkillGraph({
  nodes,
  edges,
  onSelectNode,
  minimap = false,
  className,
  fitKey
}: {
  nodes: Array<SkillFlowNode | DomainLaneNode>
  edges: Edge[]
  onSelectNode: (nodeId: string) => void
  minimap?: boolean
  className?: string
  fitKey?: string
}): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const [instance, setInstance] = useState<ReactFlowInstance | null>(null)

  useEffect(() => {
    const element = containerRef.current
    if (!element || !instance) return

    let frame = 0
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        void instance.fitView({ padding: 0.12, minZoom: 0.3, maxZoom: 0.95 })
      })
    })
    observer.observe(element)

    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [instance])

  return (
    <div
      ref={containerRef}
      className={cn('h-[420px] w-full overflow-hidden rounded-2xl border border-line bg-surface', className)}
    >
      <ReactFlow
        key={fitKey}
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.12, minZoom: 0.3, maxZoom: 0.95 }}
        minZoom={0.3}
        maxZoom={1.6}
        nodesDraggable={false}
        nodesConnectable={false}
        edgesFocusable={false}
        onInit={setInstance}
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
            nodeColor={minimapNodeColor}
            nodeStrokeColor={minimapNodeColor}
          />
        ) : null}
      </ReactFlow>
    </div>
  )
}

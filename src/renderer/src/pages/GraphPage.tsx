import { useMemo, useState } from 'react'
import type { SkillNode } from '@shared/schema/data'
import { Network } from 'lucide-react'
import { EmptyState } from '../components/common/EmptyState'
import { SkillGraph } from '../features/graph/SkillGraph'
import { layoutAllDomains } from '../features/graph/graphLayout'
import { NodeDetailDrawer } from '../features/node/NodeDetailDrawer'
import { ConfirmLightUpDialog } from '../features/node/ConfirmLightUpDialog'
import { NodeEditorDialog } from '../features/editor/NodeEditorDialog'
import { cn } from '../lib/format'
import { domainAccentColor } from '../lib/theme'
import { useAppStore } from '../stores/appStore'
import { useUiStore } from '../stores/uiStore'

type LitFilter = 'all' | 'lit' | 'unlit'

export function GraphPage(): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const resolvedTheme = useUiStore((store) => store.resolvedTheme)
  const [domainFilter, setDomainFilter] = useState<string>('all')
  const [litFilter, setLitFilter] = useState<LitFilter>('all')
  const [drawerNodeId, setDrawerNodeId] = useState<string | null>(null)
  const [confirmNodeId, setConfirmNodeId] = useState<string | null>(null)
  const [nodeEditorOpen, setNodeEditorOpen] = useState(false)
  const [editingNode, setEditingNode] = useState<SkillNode | null>(null)

  const filteredNodes = useMemo(() => {
    if (!state) return []
    return state.nodes.filter((node) => {
      if (domainFilter !== 'all' && node.domainId !== domainFilter) return false
      if (litFilter === 'lit' && node.litAt === null) return false
      if (litFilter === 'unlit' && node.litAt !== null) return false
      return true
    })
  }, [state, domainFilter, litFilter])

  const filteredEdges = useMemo(() => {
    if (!state) return []
    const ids = new Set(filteredNodes.map((node) => node.id))
    return state.edges.filter(
      (edge) => ids.has(edge.sourceNodeId) && ids.has(edge.targetNodeId)
    )
  }, [state, filteredNodes])

  const accents = useMemo(
    () =>
      Object.fromEntries(
        (state?.domains ?? []).map((domain) => [
          domain.id,
          domainAccentColor(domain.color, resolvedTheme)
        ])
      ),
    [state?.domains, resolvedTheme]
  )

  const graph = useMemo(() => {
    if (!state) return { nodes: [], edges: [] }
    const domains = state.domains.filter((domain) =>
      filteredNodes.some((node) => node.domainId === domain.id)
    )
    return layoutAllDomains(
      {
        domains,
        nodes: filteredNodes,
        edges: filteredEdges
      },
      { accents }
    )
  }, [state, filteredNodes, filteredEdges, accents])

  const fitKey = `${domainFilter}|${litFilter}|${filteredNodes.length}`

  if (!state) return <></>

  const confirmNode: SkillNode | null =
    state.nodes.find((node) => node.id === confirmNodeId) ?? null

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-fg">
            <Network className="h-5 w-5 text-info" />
            技能全图
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            按领域分簇展示全部节点与关系，点击节点查看详情。
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-fg-muted">
          <span>{filteredNodes.length} 个节点</span>
          <span className="text-fg-subtle">·</span>
          <span>{filteredEdges.length} 条关系</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip active={domainFilter === 'all'} onClick={() => setDomainFilter('all')}>
            全部领域
          </FilterChip>
          {state.domains.map((domain) => (
            <FilterChip
              key={domain.id}
              active={domainFilter === domain.id}
              onClick={() => setDomainFilter(domain.id)}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: domain.color }}
              />
              {domain.title}
            </FilterChip>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5 text-[11px]">
          {(
            [
              ['all', '全部'],
              ['lit', '已点亮'],
              ['unlit', '未点亮']
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setLitFilter(value)}
              className={cn(
                'rounded-md px-2.5 py-1 transition',
                litFilter === value
                  ? 'bg-surface-hover text-fg'
                  : 'text-fg-muted hover:text-fg'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {state.nodes.length === 0 ? (
        <EmptyState
          icon={Network}
          title="还没有节点"
          description="先创建领域和节点，技能全图会在这里展开。"
        />
      ) : filteredNodes.length === 0 ? (
        <EmptyState
          icon={Network}
          title="当前筛选下没有节点"
          description="换一个领域或点亮状态再试试。"
        />
      ) : (
        <SkillGraph
          nodes={graph.nodes}
          edges={graph.edges}
          onSelectNode={setDrawerNodeId}
          minimap
          fitKey={fitKey}
          className="h-[calc(100vh-292px)] min-h-[460px]"
        />
      )}

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-fg-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-px w-5 bg-fg-subtle" />
          前置关系（实线箭头）
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-px w-5 border-t border-dashed border-fg-subtle" />
          关联关系（虚线无箭头）
        </span>
        <span className="text-fg-subtle">|</span>
        <span>金色节点 = 已点亮</span>
      </div>

      <NodeDetailDrawer
        nodeId={drawerNodeId}
        onOpenChange={(open) => {
          if (!open) setDrawerNodeId(null)
        }}
        onOpenNode={setDrawerNodeId}
        onRequestLight={(node) => setConfirmNodeId(node.id)}
        onEdit={(node) => {
          setEditingNode(node)
          setNodeEditorOpen(true)
        }}
      />

      <ConfirmLightUpDialog
        node={confirmNode}
        open={confirmNode !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmNodeId(null)
        }}
      />

      <NodeEditorDialog
        open={nodeEditorOpen}
        onOpenChange={setNodeEditorOpen}
        node={editingNode}
      />
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] transition',
        active
          ? 'border-accent-line bg-accent-soft text-accent-text'
          : 'border-line bg-surface text-fg-muted hover:text-fg-secondary'
      )}
    >
      {children}
    </button>
  )
}

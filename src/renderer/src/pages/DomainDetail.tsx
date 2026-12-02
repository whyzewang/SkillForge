import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Edge, SkillNode, Stage } from '@shared/schema/data'
import {
  ArrowLeft,
  Crown,
  Flag,
  Network,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Workflow
} from 'lucide-react'
import { STAGE_ORDER, domainProgress } from '@shared/domain/progress'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { EmptyState } from '../components/common/EmptyState'
import { ProgressRing } from '../components/common/ProgressRing'
import { NodeCard } from '../features/node/NodeCard'
import { NodeDetailDrawer } from '../features/node/NodeDetailDrawer'
import { ConfirmLightUpDialog } from '../features/node/ConfirmLightUpDialog'
import { NodeEditorDialog } from '../features/editor/NodeEditorDialog'
import { DomainEditorDialog } from '../features/editor/DomainEditorDialog'
import { EdgeEditorDialog } from '../features/editor/EdgeEditorDialog'
import { SkillGraph } from '../features/graph/SkillGraph'
import { layoutDomain } from '../features/graph/graphLayout'
import { bridge, errorMessage, unwrap } from '../lib/api'
import { cn, STAGE_LABELS } from '../lib/format'
import { iconFor } from '../lib/icons'
import { domainAccentColor } from '../lib/theme'
import { useUiStore } from '../stores/uiStore'
import { useAppStore } from '../stores/appStore'
import { toastError, toastSuccess } from '../stores/uiStore'

const DIFFICULTY_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2, boss: 3 }

export function DomainDetail(): React.JSX.Element {
  const { domainId = '' } = useParams()
  const navigate = useNavigate()
  const state = useAppStore((store) => store.state)
  const setData = useAppStore((store) => store.setData)
  const resolvedTheme = useUiStore((store) => store.resolvedTheme)

  const [view, setView] = useState<'list' | 'graph'>('list')
  const [drawerNodeId, setDrawerNodeId] = useState<string | null>(null)
  const [confirmNodeId, setConfirmNodeId] = useState<string | null>(null)
  const [nodeEditorOpen, setNodeEditorOpen] = useState(false)
  const [editingNode, setEditingNode] = useState<SkillNode | null>(null)
  const [domainEditorOpen, setDomainEditorOpen] = useState(false)
  const [edgeEditorOpen, setEdgeEditorOpen] = useState(false)
  const [editingEdge, setEditingEdge] = useState<Edge | null>(null)
  const [deleteDomainOpen, setDeleteDomainOpen] = useState(false)
  const [edgeToDelete, setEdgeToDelete] = useState<Edge | null>(null)
  const [pending, setPending] = useState(false)

  const domain = state?.domains.find((item) => item.id === domainId) ?? null

  const domainNodes = useMemo(
    () => (state ? state.nodes.filter((node) => node.domainId === domainId) : []),
    [state, domainId]
  )
  const domainEdges = useMemo(
    () =>
      state
        ? state.edges.filter(
            (edge) =>
              domainNodes.some((node) => node.id === edge.sourceNodeId) &&
              domainNodes.some((node) => node.id === edge.targetNodeId)
          )
        : [],
    [state, domainNodes]
  )
  const graph = useMemo(
    () =>
      layoutDomain(
        domainNodes,
        domainEdges,
        domain ? domainAccentColor(domain.color, resolvedTheme) : undefined
      ),
    [domainNodes, domainEdges, domain, resolvedTheme]
  )

  if (!state || !domain) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" />
          返回首页
        </Button>
        <EmptyState
          icon={Sparkles}
          title="领域不存在"
          description="它可能已经被删除。"
          action={<Button onClick={() => navigate('/')}>回到首页</Button>}
        />
      </div>
    )
  }

  const progress = domainProgress(domain.id, state.nodes)
  const Icon = iconFor(domain.icon)
  const accent = domainAccentColor(domain.color, resolvedTheme)
  const nodeById = new Map(state.nodes.map((node) => [node.id, node]))
  const confirmNode = state.nodes.find((node) => node.id === confirmNodeId) ?? null
  const ratio = progress.total > 0 ? progress.lit / progress.total : 0

  const grouped = new Map<Stage | 'none', SkillNode[]>()
  for (const stage of STAGE_ORDER) grouped.set(stage, [])
  grouped.set('none', [])
  for (const node of domainNodes) {
    grouped.get(node.stage ?? 'none')?.push(node)
  }
  for (const list of grouped.values()) {
    list.sort(
      (a, b) =>
        (DIFFICULTY_ORDER[a.difficulty] ?? 0) - (DIFFICULTY_ORDER[b.difficulty] ?? 0) ||
        a.title.localeCompare(b.title)
    )
  }

  const openCreateNode = (): void => {
    setEditingNode(null)
    setNodeEditorOpen(true)
  }

  const openEditNode = (node: SkillNode): void => {
    setEditingNode(node)
    setNodeEditorOpen(true)
  }

  const removeDomain = async (): Promise<void> => {
    setPending(true)
    try {
      const next = await unwrap(bridge.domainDelete({ id: domain.id }))
      setData(next)
      toastSuccess('领域已删除')
      navigate('/')
    } catch (error) {
      toastError('删除失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  const removeEdge = async (): Promise<void> => {
    if (!edgeToDelete) return
    setPending(true)
    try {
      const next = await unwrap(bridge.edgeDelete({ id: edgeToDelete.id }))
      setData(next)
      toastSuccess('关系已删除')
      setEdgeToDelete(null)
    } catch (error) {
      toastError('删除失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex items-center gap-1.5 text-xs text-fg-muted transition hover:text-fg"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回首页
      </button>

      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5">
        <div
          className="absolute inset-x-0 top-0 h-px opacity-70"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`
          }}
        />
        <div className="flex flex-wrap items-start gap-4">
          <div
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border"
            style={{
              borderColor: `${accent}55`,
              backgroundColor: `${accent}18`,
              color: accent
            }}
          >
            <Icon className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-fg">{domain.title}</h1>
              {progress.cleared ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-success-line bg-success-soft px-2 py-0.5 text-[10px] text-success">
                  <Flag className="h-3 w-3" />
                  已通关
                </span>
              ) : null}
              {progress.bossNode ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]',
                    progress.bossLit
                      ? 'border-accent-line bg-accent-soft text-accent-text'
                      : 'border-line text-fg-muted'
                  )}
                >
                  <Crown className="h-3 w-3" />
                  {progress.bossLit ? 'BOSS 已点亮' : 'BOSS 未点亮'}
                </span>
              ) : null}
            </div>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-fg-secondary">
              {domain.description || '还没有简介'}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <ProgressRing value={ratio} size={64} stroke={5} color={accent}>
              <div className="text-center">
                <p className="text-sm font-semibold text-fg">
                  {progress.lit}/{progress.total}
                </p>
                <p className="text-[9px] text-fg-muted">节点</p>
              </div>
            </ProgressRing>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={openCreateNode}>
            <Plus className="h-3.5 w-3.5" />
            新建节点
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingEdge(null)
              setEdgeEditorOpen(true)
            }}
            disabled={domainNodes.length < 2}
          >
            <Workflow className="h-3.5 w-3.5" />
            新建关系
          </Button>
          <Button size="sm" onClick={() => setDomainEditorOpen(true)}>
            <Pencil className="h-3.5 w-3.5" />
            编辑领域
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto text-danger/80 hover:bg-danger-soft hover:text-danger"
            onClick={() => setDeleteDomainOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除领域
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {STAGE_ORDER.map((stage) => {
            const bucket = progress.byStage[stage]
            if (bucket.total === 0) return null
            return (
              <span
                key={stage}
                className="rounded-lg border border-line bg-surface px-2 py-1 text-[10px] text-fg-secondary"
              >
                {STAGE_LABELS[stage]} · {bucket.lit}/{bucket.total}
              </span>
            )
          })}
          {progress.byStage.none.total > 0 ? (
            <span className="rounded-lg border border-line bg-surface px-2 py-1 text-[10px] text-fg-secondary">
              未分阶段 · {progress.byStage.none.lit}/{progress.byStage.none.total}
            </span>
          ) : null}
        </div>
      </section>

      <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1 text-xs w-fit">
        <button
          type="button"
          onClick={() => setView('list')}
          className={cn(
            'rounded-lg px-3 py-1.5 transition',
            view === 'list' ? 'bg-surface-hover text-fg' : 'text-fg-muted hover:text-fg'
          )}
        >
          节点列表
        </button>
        <button
          type="button"
          onClick={() => setView('graph')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition',
            view === 'graph'
              ? 'bg-surface-hover text-fg'
              : 'text-fg-muted hover:text-fg'
          )}
        >
          <Network className="h-3.5 w-3.5" />
          关系图
        </button>
      </div>

      {domainNodes.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="这个领域还没有节点"
          description="创建第一个节点，开始搭建你的技能树。"
          action={
            <Button variant="primary" onClick={openCreateNode}>
              <Plus className="h-4 w-4" />
              新建节点
            </Button>
          }
        />
      ) : view === 'graph' ? (
        <SkillGraph
          nodes={graph.nodes}
          edges={graph.edges}
          onSelectNode={setDrawerNodeId}
          className="h-[calc(100vh-360px)] min-h-[360px]"
        />
      ) : (
        <div className="space-y-5">
          {Array.from(grouped.entries()).map(([stage, list]) => {
            if (list.length === 0) return null
            const bucket = progress.byStage[stage]
            return (
              <section key={stage}>
                <div className="mb-2 flex items-center gap-2">
                  <h2 className="text-xs font-semibold text-fg-secondary">
                    {stage === 'none' ? '未分阶段' : STAGE_LABELS[stage]}
                  </h2>
                  <span className="text-[10px] text-fg-subtle">
                    {bucket.lit}/{bucket.total} 已点亮
                  </span>
                  <div className="h-px flex-1 bg-surface-hover" />
                </div>
                <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                  {list.map((node) => (
                    <NodeCard key={node.id} node={node} onOpen={setDrawerNodeId} />
                  ))}
                </div>
              </section>
            )
          })}

          <section>
            <div className="mb-2 flex items-center gap-2">
              <h2 className="text-xs font-semibold text-fg-secondary">节点关系</h2>
              <span className="text-[10px] text-fg-subtle">{domainEdges.length} 条</span>
              <div className="h-px flex-1 bg-surface-hover" />
            </div>

            {domainEdges.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-4 text-center text-[11px] text-fg-subtle">
                还没有关系。添加前置关系可以帮助规划学习顺序。
              </p>
            ) : (
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {domainEdges.map((edge) => {
                  const source = nodeById.get(edge.sourceNodeId)
                  const target = nodeById.get(edge.targetNodeId)
                  return (
                    <div key={edge.id} className="flex items-center gap-2 px-4 py-2.5">
                      <span
                        className={cn(
                          'shrink-0 rounded-md border px-1.5 py-0.5 text-[9px]',
                          edge.type === 'prerequisite'
                            ? 'border-accent-line bg-accent-soft text-accent-text'
                            : 'border-info-line bg-info-soft text-info'
                        )}
                      >
                        {edge.type === 'prerequisite' ? '前置' : '关联'}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-xs text-fg-secondary">
                        {source?.title ?? '已删除'} → {target?.title ?? '已删除'}
                        {edge.note ? (
                          <span className="ml-2 text-[10px] text-fg-subtle">{edge.note}</span>
                        ) : null}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEdge(edge)
                          setEdgeEditorOpen(true)
                        }}
                        className="rounded-md p-1 text-fg-muted transition hover:bg-surface-hover hover:text-fg"
                        aria-label="编辑关系"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEdgeToDelete(edge)}
                        className="rounded-md p-1 text-fg-muted transition hover:bg-danger-soft hover:text-danger"
                        aria-label="删除关系"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <NodeDetailDrawer
        nodeId={drawerNodeId}
        onOpenChange={(open) => {
          if (!open) setDrawerNodeId(null)
        }}
        onOpenNode={setDrawerNodeId}
        onRequestLight={(node) => setConfirmNodeId(node.id)}
        onEdit={openEditNode}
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
        defaultDomainId={domain.id}
        onSaved={(createdNodeId, alreadyLit) => {
          if (createdNodeId && !alreadyLit) setConfirmNodeId(createdNodeId)
        }}
      />

      <DomainEditorDialog
        open={domainEditorOpen}
        onOpenChange={setDomainEditorOpen}
        domain={domain}
      />

      <EdgeEditorDialog
        open={edgeEditorOpen}
        onOpenChange={setEdgeEditorOpen}
        domainId={domain.id}
        edge={editingEdge}
      />

      <ConfirmDialog
        open={deleteDomainOpen}
        onOpenChange={setDeleteDomainOpen}
        title={`删除领域「${domain.title}」？`}
        description="领域内的节点和关系都会被删除，已经获得的历史经验不会回收。"
        confirmLabel="删除领域"
        danger
        pending={pending}
        onConfirm={removeDomain}
      />

      <ConfirmDialog
        open={edgeToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setEdgeToDelete(null)
        }}
        title="删除这条关系？"
        description="只删除连接，不会删除节点。"
        confirmLabel="删除关系"
        danger
        pending={pending}
        onConfirm={removeEdge}
      />
    </div>
  )
}

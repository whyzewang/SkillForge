import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useEffect, useState } from 'react'
import type { SkillNode } from '@shared/schema/data'
import type { StudySuggestion } from '@shared/suggestions/localSuggestions'
import { relatedNodes } from '@shared/domain/progress'
import {
  CheckCircle2,
  Crown,
  Pencil,
  Sparkles,
  Trash2,
  X
} from 'lucide-react'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { bridge, errorMessage, unwrap } from '../../lib/api'
import {
  cn,
  DIFFICULTY_LABELS,
  DIFFICULTY_TONE,
  formatDateTime,
  stageLabel
} from '../../lib/format'
import { iconFor } from '../../lib/icons'
import { useAppStore } from '../../stores/appStore'
import { toastError, toastSuccess } from '../../stores/uiStore'
import { SuggestionPanel } from '../suggestions/SuggestionPanel'

export function NodeDetailDrawer({
  nodeId,
  onOpenChange,
  onOpenNode,
  onRequestLight,
  onEdit
}: {
  nodeId: string | null
  onOpenChange: (open: boolean) => void
  onOpenNode: (nodeId: string) => void
  onRequestLight: (node: SkillNode) => void
  onEdit: (node: SkillNode) => void
}): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const settings = useAppStore((store) => store.settings)
  const setData = useAppStore((store) => store.setData)

  const [suggestion, setSuggestion] = useState<StudySuggestion | null>(null)
  const [loading, setLoading] = useState(false)
  const [aiState, setAiState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [aiError, setAiError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, setPending] = useState(false)

  const open = nodeId !== null
  const node = state?.nodes.find((item) => item.id === nodeId) ?? null
  const domain = node ? state?.domains.find((item) => item.id === node.domainId) : null
  const aiEnabled = settings?.ai.enabled ?? false

  useEffect(() => {
    if (!open || !nodeId) return
    let cancelled = false

    setSuggestion(null)
    setLoading(true)
    setAiState('idle')
    setAiError(null)

    const run = async (): Promise<void> => {
      try {
        const local = await unwrap(bridge.suggestionsLocal({ nodeId }))
        if (cancelled) return
        setSuggestion(local)
        setLoading(false)
      } catch (error) {
        if (cancelled) return
        setLoading(false)
        setAiState('error')
        setAiError(errorMessage(error))
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [open, nodeId])

  const retryAi = async (): Promise<void> => {
    if (!nodeId || !aiEnabled) return
    setAiState('loading')
    setAiError(null)
    try {
      const ai = await unwrap(bridge.suggestionsAi({ nodeId }))
      setSuggestion(ai)
      setAiState('done')
    } catch (error) {
      setAiState('error')
      setAiError(errorMessage(error))
    }
  }

  const remove = async (): Promise<void> => {
    if (!node) return
    setPending(true)
    try {
      const next = await unwrap(bridge.nodeDelete({ id: node.id }))
      setData(next)
      toastSuccess('节点已删除', node.litAt ? '已获得的历史经验会保留。' : undefined)
      setConfirmDelete(false)
      onOpenChange(false)
    } catch (error) {
      toastError('删除失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  if (!state) return <></>

  const prerequisites = node
    ? state.edges
        .filter((edge) => edge.type === 'prerequisite' && edge.targetNodeId === node.id)
        .map((edge) => state.nodes.find((item) => item.id === edge.sourceNodeId))
        .filter((item): item is SkillNode => item !== undefined)
    : []

  const related = node ? relatedNodes(node.id, state.nodes, state.edges) : []

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-30 bg-overlay backdrop-blur-sm" />
          <DialogPrimitive.Content className="fixed right-0 top-0 z-40 flex h-full w-[440px] max-w-full flex-col border-l border-line bg-surface-raised shadow-2xl outline-none data-[state=open]:animate-[slide-in_220ms_cubic-bezier(0.16,1,0.3,1)]">
            {node ? (
              <>
                <div className="flex items-start gap-3 border-b border-line px-5 py-5">
                  <div
                    className={cn(
                      'grid h-11 w-11 shrink-0 place-items-center rounded-xl border',
                      node.litAt
                        ? 'border-accent-line bg-accent-soft text-accent-text'
                        : 'border-line bg-surface-hover text-fg-secondary'
                    )}
                  >
                    {(() => {
                      const Icon = iconFor(node.icon)
                      return <Icon className="h-5 w-5" />
                    })()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <DialogPrimitive.Title className="truncate text-lg font-semibold text-fg">
                        {node.title}
                      </DialogPrimitive.Title>
                      {node.difficulty === 'boss' ? (
                        <Crown className="h-4 w-4 shrink-0 text-accent" />
                      ) : null}
                    </div>
                    <DialogPrimitive.Description className="mt-0.5 text-xs text-fg-secondary">
                      {domain?.title ?? '未知领域'}
                    </DialogPrimitive.Description>
                  </div>
                  <DialogPrimitive.Close asChild>
                    <Button variant="ghost" size="sm" aria-label="关闭详情">
                      <X className="h-4 w-4" />
                    </Button>
                  </DialogPrimitive.Close>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={cn(
                        'rounded-md border px-2 py-0.5',
                        DIFFICULTY_TONE[node.difficulty]
                      )}
                    >
                      {DIFFICULTY_LABELS[node.difficulty]}
                    </span>
                    <span className="rounded-md border border-line px-2 py-0.5 text-fg-secondary">
                      {stageLabel(node.stage)}
                    </span>
                    <span className="rounded-md border border-line px-2 py-0.5 text-accent-text">
                      +{node.xp} XP
                    </span>
                    {node.litAt ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-success-line bg-success-soft px-2 py-0.5 text-success">
                        <CheckCircle2 className="h-3 w-3" />
                        已点亮
                      </span>
                    ) : (
                      <span className="rounded-md border border-line px-2 py-0.5 text-fg-muted">
                        未点亮
                      </span>
                    )}
                  </div>

                  {node.litAt ? (
                    <p className="mt-3 text-xs text-fg-muted">
                      点亮于 {formatDateTime(node.litAt)}
                    </p>
                  ) : null}

                  {node.description ? (
                    <p className="mt-4 text-sm leading-6 text-fg-secondary">{node.description}</p>
                  ) : (
                    <p className="mt-4 text-xs text-fg-subtle">还没有简介。</p>
                  )}

                  {node.aliases.length > 0 ? (
                    <div className="mt-4">
                      <p className="mb-1.5 text-[11px] font-medium text-fg-secondary">别名</p>
                      <div className="flex flex-wrap gap-1.5">
                        {node.aliases.map((alias) => (
                          <span
                            key={alias}
                            className="rounded-md border border-line bg-surface-hover px-2 py-0.5 text-[11px] text-fg-secondary"
                          >
                            {alias}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-5 space-y-3">
                    <NodeLinks
                      title="前置节点"
                      nodes={prerequisites}
                      onOpenNode={onOpenNode}
                      emptyText="没有前置节点"
                    />
                    <NodeLinks
                      title="关联节点"
                      nodes={related}
                      onOpenNode={onOpenNode}
                      emptyText="没有关联节点"
                    />
                  </div>

                  <div className="mt-5">
                    <SuggestionPanel
                      suggestion={suggestion}
                      loading={loading}
                      aiState={aiState}
                      aiError={aiError}
                      onOpenNode={onOpenNode}
                      onRetryAi={aiEnabled ? () => void retryAi() : undefined}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-line px-5 py-4">
                  {!node.litAt ? (
                    <Button
                      variant="primary"
                      className="flex-1"
                      onClick={() => {
                        onOpenChange(false)
                        onRequestLight(node)
                      }}
                    >
                      <Sparkles className="h-4 w-4" />
                      点亮节点
                    </Button>
                  ) : (
                    <div className="flex-1 text-xs text-fg-muted">
                      已完成 · 历史经验已记录
                    </div>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onOpenChange(false)
                      onEdit(node)
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    编辑
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:bg-danger-soft"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="p-6 text-sm text-fg-secondary">节点不存在。</div>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="删除这个节点？"
        description={
          node?.litAt
            ? '节点和它的关系会被删除，但已经获得的历史经验不会回收。'
            : '节点和它的关系会被删除，此操作无法撤销。'
        }
        confirmLabel="删除节点"
        danger
        pending={pending}
        onConfirm={remove}
      />
    </>
  )
}

function NodeLinks({
  title,
  nodes,
  onOpenNode,
  emptyText
}: {
  title: string
  nodes: SkillNode[]
  onOpenNode: (nodeId: string) => void
  emptyText: string
}): React.JSX.Element {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-medium text-fg-secondary">{title}</p>
      {nodes.length === 0 ? (
        <p className="text-[11px] text-fg-subtle">{emptyText}</p>
      ) : (
        <div className="space-y-1">
          {nodes.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenNode(item.id)}
              className="flex w-full items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-left transition hover:bg-surface-hover"
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  item.litAt ? 'bg-success' : 'bg-fg-subtle'
                )}
              />
              <span className="min-w-0 flex-1 truncate text-xs text-fg-secondary">{item.title}</span>
              {item.litAt ? (
                <span className="text-[10px] text-success">已点亮</span>
              ) : (
                <span className="text-[10px] text-fg-subtle">未点亮</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

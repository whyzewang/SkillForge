import { useEffect, useState } from 'react'
import type { DataFile, Stage } from '@shared/schema/data'
import type {
  CreateDomainAction,
  TempEdgeDraft,
  TempNodeDraft
} from '@shared/schema/analysis'
import {
  DOMAIN_PLAN_MAX_EDGES,
  DOMAIN_PLAN_MAX_NODES,
  DOMAIN_PLAN_MIN_NODES
} from '@shared/schema/analysis'
import type { ProposalApplyResult } from '@shared/schema/ipc'
import { Sparkles, Trash2 } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Field, Select, TextArea, TextInput } from '../../components/common/Form'
import { Modal } from '../../components/common/Modal'
import { bridge, errorMessage, unwrap } from '../../lib/api'
import { cn, STAGE_LABELS } from '../../lib/format'
import { toastError, toastSuccess } from '../../stores/uiStore'

const COLORS = ['#D89B3C', '#5B9BD5', '#7FB069', '#B07AA1', '#E15759', '#56B4E9', '#F28E2B', '#76B7B2']
const STAGES: Stage[] = ['beginner', 'elementary', 'intermediate', 'advanced']

function newTempNodeId(): string {
  return `tmp_node_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
}

function newTempEdgeId(): string {
  return `tmp_edge_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
}

function newAnalysisId(): string {
  return `ana_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
}

function newActionId(): string {
  return `act_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
}

function blankNode(index: number): TempNodeDraft {
  return {
    tempId: newTempNodeId(),
    title: `节点 ${index + 1}`,
    aliases: [],
    description: '',
    icon: null,
    difficulty: 'easy',
    xp: null,
    stage: 'beginner'
  }
}

export function DomainPlanPreviewDialog({
  open,
  onOpenChange,
  state,
  initialAction = null,
  initialAnalysisId,
  onApplied,
  onManualFallback
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  state: DataFile
  initialAction?: CreateDomainAction | null
  initialAnalysisId?: string
  onApplied: (result: ProposalApplyResult, domainId: string | null) => void
  onManualFallback?: () => void
}): React.JSX.Element {
  const [phase, setPhase] = useState<'goal' | 'loading' | 'preview'>('goal')
  const [goal, setGoal] = useState('')
  const [analysisId, setAnalysisId] = useState('')
  const [actionId, setActionId] = useState('')
  const [domainTitle, setDomainTitle] = useState('')
  const [domainDescription, setDomainDescription] = useState('')
  const [domainIcon, setDomainIcon] = useState<string | null>(null)
  const [domainColor, setDomainColor] = useState(COLORS[0])
  const [nodes, setNodes] = useState<TempNodeDraft[]>([])
  const [edges, setEdges] = useState<TempEdgeDraft[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (initialAction) {
      setPhase('preview')
      setAnalysisId(initialAnalysisId ?? newAnalysisId())
      setActionId(initialAction.actionId)
      setDomainTitle(initialAction.domain.title)
      setDomainDescription(initialAction.domain.description)
      setDomainIcon(initialAction.domain.icon)
      setDomainColor(initialAction.domain.color)
      setNodes(initialAction.nodes)
      setEdges(initialAction.edges)
      return
    }
    setPhase('goal')
    setGoal('')
    setAnalysisId('')
    setActionId('')
    setDomainTitle('')
    setDomainDescription('')
    setDomainIcon(null)
    setDomainColor(COLORS[0])
    setNodes([])
    setEdges([])
  }, [open, initialAction, initialAnalysisId])

  const plan = async (): Promise<void> => {
    const text = goal.trim()
    if (!text) return
    setPending(true)
    setError(null)
    try {
      const result = await unwrap(
        bridge.aiPlanDomain({ input: { kind: 'text', text } })
      )
      setAnalysisId(newAnalysisId())
      setActionId(newActionId())
      setDomainTitle(result.domain.title)
      setDomainDescription(result.domain.description)
      setDomainIcon(result.domain.icon)
      setDomainColor(result.domain.color)
      setNodes(result.nodes)
      setEdges(result.edges)
      setPhase('preview')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  const updateNode = (tempId: string, patch: Partial<TempNodeDraft>): void => {
    setNodes((current) =>
      current.map((node) => (node.tempId === tempId ? { ...node, ...patch } : node))
    )
  }

  const removeNode = (tempId: string): void => {
    setNodes((current) => current.filter((node) => node.tempId !== tempId))
    setEdges((current) =>
      current.filter(
        (edge) => edge.sourceTempId !== tempId && edge.targetTempId !== tempId
      )
    )
  }

  const addNode = (): void => {
    if (nodes.length >= DOMAIN_PLAN_MAX_NODES) return
    setNodes((current) => [...current, blankNode(current.length)])
  }

  const addEdge = (): void => {
    if (nodes.length < 2 || edges.length >= DOMAIN_PLAN_MAX_EDGES) return
    setEdges((current) => [
      ...current,
      {
        tempId: newTempEdgeId(),
        sourceTempId: nodes[0].tempId,
        targetTempId: nodes[1].tempId,
        type: 'prerequisite',
        note: ''
      }
    ])
  }

  const updateEdge = (tempId: string, patch: Partial<TempEdgeDraft>): void => {
    setEdges((current) =>
      current.map((edge) => (edge.tempId === tempId ? { ...edge, ...patch } : edge))
    )
  }

  const validation = (): string[] => {
    const errors: string[] = []
    if (!domainTitle.trim()) {
      errors.push('请填写领域名称。')
    }
    if (
      nodes.length < DOMAIN_PLAN_MIN_NODES ||
      nodes.length > DOMAIN_PLAN_MAX_NODES
    ) {
      errors.push(
        `领域规划需要 ${DOMAIN_PLAN_MIN_NODES}–${DOMAIN_PLAN_MAX_NODES} 个节点。`
      )
    }
    if (nodes.some((node) => !node.title.trim())) {
      errors.push('每个节点都需要标题。')
    }
    const titles = new Set<string>()
    for (const node of nodes) {
      const key = node.title.trim().toLowerCase()
      if (titles.has(key)) errors.push(`节点标题重复：${node.title}`)
      titles.add(key)
    }
    if (nodes.filter((node) => node.difficulty === 'boss').length > 1) {
      errors.push('一个领域只能有一个 Boss 节点。')
    }
    for (const edge of edges) {
      if (edge.sourceTempId === edge.targetTempId) {
        errors.push('关系不能连接节点自己。')
      }
    }
    if (
      state.domains.some(
        (domain) =>
          domain.title.trim().toLowerCase() === domainTitle.trim().toLowerCase()
      )
    ) {
      errors.push('已经存在同名领域，请修改领域名称。')
    }
    return Array.from(new Set(errors))
  }

  const errors = phase === 'preview' ? validation() : []

  const create = async (): Promise<void> => {
    if (errors.length > 0) return
    setPending(true)
    try {
      const action: CreateDomainAction = {
        actionId,
        type: 'create_domain',
        domain: {
          title: domainTitle.trim(),
          description: domainDescription.trim(),
          icon: domainIcon,
          color: domainColor
        },
        nodes,
        edges,
        confidence: 0.6,
        reason: '用户确认的领域规划'
      }
      const result = await unwrap(bridge.applyProposal({ analysisId, action }))
      onApplied(result, result.createdDomainIds[0] ?? null)
      toastSuccess('领域已创建', domainTitle.trim())
      onOpenChange(false)
    } catch (err) {
      toastError('创建领域失败', errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  const handlePrimary = (): void => {
    if (phase === 'preview') {
      void create()
    } else {
      void plan()
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={phase === 'preview' ? '预览领域规划' : 'AI 规划新领域'}
      description="AI 先给出领域、节点与关系草稿；你可以修改后再一次性创建。"
      width="xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </Button>
          <Button
            variant="primary"
            onClick={handlePrimary}
            disabled={pending || (phase === 'goal' && !goal.trim()) || (phase === 'preview' && errors.length > 0)}
          >
            <Sparkles className="h-4 w-4" />
            {pending
              ? '处理中…'
              : phase === 'preview'
                ? '创建领域'
                : 'AI 规划领域'}
          </Button>
        </>
      }
    >
      {phase === 'goal' || phase === 'loading' ? (
        <div className="space-y-4">
          <Field label="你想学习什么领域？" hint="例如：线性代数、机器学习入门、日语五十音">
            <TextArea
              rows={3}
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              placeholder="描述你的目标，AI 会规划领域结构和学习顺序。"
              autoFocus
            />
          </Field>
          {error ? (
            <div className="rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-xs leading-5 text-danger">
              {error}
            </div>
          ) : null}
          {onManualFallback ? (
            <button
              type="button"
              onClick={() => {
                onOpenChange(false)
                onManualFallback()
              }}
              className="text-xs text-fg-muted underline-offset-2 hover:text-fg hover:underline"
            >
              不用 AI，手动填写领域
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="领域名称">
              <TextInput
                value={domainTitle}
                maxLength={60}
                onChange={(event) => setDomainTitle(event.target.value)}
              />
            </Field>
            <Field label="领域简介">
              <TextInput
                value={domainDescription}
                maxLength={500}
                onChange={(event) => setDomainDescription(event.target.value)}
              />
            </Field>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-fg-secondary">强调色</p>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setDomainColor(color)}
                  className={cn(
                    'h-7 w-7 rounded-lg border-2 transition',
                    domainColor === color ? 'border-fg' : 'border-transparent'
                  )}
                  style={{ backgroundColor: color }}
                  aria-label={`颜色 ${color}`}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-fg-secondary">
                节点 ({nodes.length}/{DOMAIN_PLAN_MIN_NODES}–{DOMAIN_PLAN_MAX_NODES})
              </p>
              <Button
                size="sm"
                variant="ghost"
                onClick={addNode}
                disabled={nodes.length >= DOMAIN_PLAN_MAX_NODES}
              >
                + 添加节点
              </Button>
            </div>
            <div className="space-y-2">
              {nodes.map((node, index) => (
                <div
                  key={node.tempId}
                  className="rounded-xl border border-line bg-surface p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 shrink-0 text-[10px] text-fg-subtle">
                      {index + 1}
                    </span>
                    <TextInput
                      value={node.title}
                      maxLength={80}
                      onChange={(event) =>
                        updateNode(node.tempId, { title: event.target.value })
                      }
                      className="flex-1"
                    />
                    <div className="w-[96px] shrink-0">
                      <Select
                        value={node.stage ?? ''}
                        onChange={(event) =>
                          updateNode(node.tempId, {
                            stage: (event.target.value || null) as Stage | null
                          })
                        }
                      >
                        <option value="">未分阶段</option>
                        {STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            {STAGE_LABELS[stage]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="w-[92px] shrink-0">
                      <Select
                        value={node.difficulty}
                        onChange={(event) =>
                          updateNode(node.tempId, {
                            difficulty: event.target.value as TempNodeDraft['difficulty']
                          })
                        }
                      >
                        <option value="easy">简单</option>
                        <option value="medium">中等</option>
                        <option value="hard">困难</option>
                        <option value="boss">BOSS</option>
                      </Select>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeNode(node.tempId)}
                      disabled={nodes.length <= DOMAIN_PLAN_MIN_NODES}
                      className="rounded-md p-1 text-fg-muted transition hover:bg-danger-soft hover:text-danger disabled:opacity-30"
                      aria-label="删除节点"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <TextInput
                    value={node.description}
                    maxLength={1000}
                    placeholder="节点简介（可选）"
                    onChange={(event) =>
                      updateNode(node.tempId, { description: event.target.value })
                    }
                    className="mt-2"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-fg-secondary">关系 ({edges.length})</p>
              <Button
                size="sm"
                variant="ghost"
                onClick={addEdge}
                disabled={nodes.length < 2 || edges.length >= DOMAIN_PLAN_MAX_EDGES}
              >
                + 添加关系
              </Button>
            </div>
            {edges.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-3 py-3 text-center text-[11px] text-fg-subtle">
                可以添加前置或关联关系。
              </p>
            ) : (
              <div className="space-y-2">
                {edges.map((edge) => (
                  <div key={edge.tempId} className="flex items-center gap-2">
                    <Select
                      value={edge.sourceTempId}
                      onChange={(event) =>
                        updateEdge(edge.tempId, { sourceTempId: event.target.value })
                      }
                      className="flex-1"
                    >
                      {nodes.map((node) => (
                        <option key={node.tempId} value={node.tempId}>
                          {node.title}
                        </option>
                      ))}
                    </Select>
                    <span className="text-xs text-fg-subtle">→</span>
                    <Select
                      value={edge.targetTempId}
                      onChange={(event) =>
                        updateEdge(edge.tempId, { targetTempId: event.target.value })
                      }
                      className="flex-1"
                    >
                      {nodes.map((node) => (
                        <option key={node.tempId} value={node.tempId}>
                          {node.title}
                        </option>
                      ))}
                    </Select>
                    <div className="w-[96px] shrink-0">
                      <Select
                        value={edge.type}
                        onChange={(event) =>
                          updateEdge(edge.tempId, {
                            type: event.target.value as TempEdgeDraft['type']
                          })
                        }
                      >
                        <option value="prerequisite">前置</option>
                        <option value="related">关联</option>
                      </Select>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEdges((current) =>
                          current.filter((item) => item.tempId !== edge.tempId)
                        )
                      }
                      className="rounded-md p-1 text-fg-muted transition hover:bg-danger-soft hover:text-danger"
                      aria-label="删除关系"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {errors.length > 0 ? (
            <div className="rounded-xl border border-warning-line bg-warning-soft px-3 py-2 text-[11px] leading-5 text-warning">
              {errors.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  )
}

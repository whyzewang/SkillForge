import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Plus, Sparkles, Zap } from 'lucide-react'
import type { SkillNode } from '@shared/schema/data'
import type {
  AnalysisResult,
  CreateDomainAction,
  CreateNodeAction,
  LightExistingAction
} from '@shared/schema/analysis'
import { Button } from '../components/common/Button'
import { EmptyState } from '../components/common/EmptyState'
import { QuickLogCard } from '../features/match/QuickLogCard'
import { AnalysisPanel } from '../features/analysis/AnalysisPanel'
import { DomainPlanPreviewDialog } from '../features/analysis/DomainPlanPreviewDialog'
import { DomainCard } from '../features/domain/DomainCard'
import { NodeEditorDialog, type NodePrefill } from '../features/editor/NodeEditorDialog'
import { DomainEditorDialog } from '../features/editor/DomainEditorDialog'
import { ConfirmLightUpDialog } from '../features/node/ConfirmLightUpDialog'
import { NodeDetailDrawer } from '../features/node/NodeDetailDrawer'
import { bridge, errorMessage, unwrap } from '../lib/api'
import { formatShortDate } from '../lib/format'
import { useAppStore } from '../stores/appStore'
import { toastError, toastSuccess } from '../stores/uiStore'

export function Dashboard(): React.JSX.Element {
  const navigate = useNavigate()
  const state = useAppStore((store) => store.state)
  const config = useAppStore((store) => store.config)
  const settings = useAppStore((store) => store.settings)
  const status = useAppStore((store) => store.status)
  const setData = useAppStore((store) => store.setData)

  const [utterance, setUtterance] = useState('')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [appliedActionIds, setAppliedActionIds] = useState<Set<string>>(new Set())

  const [confirmProposal, setConfirmProposal] = useState<{
    analysisId: string
    action: LightExistingAction
  } | null>(null)
  const [confirmNodeId, setConfirmNodeId] = useState<string | null>(null)

  const [nodeEditorProposal, setNodeEditorProposal] = useState<{
    analysisId: string
    action: CreateNodeAction
  } | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorNode, setEditorNode] = useState<SkillNode | null>(null)
  const [prefill, setPrefill] = useState<NodePrefill | undefined>(undefined)

  const [domainPlanOpen, setDomainPlanOpen] = useState(false)
  const [domainPlanAction, setDomainPlanAction] = useState<CreateDomainAction | null>(null)
  const [domainPlanAnalysisId, setDomainPlanAnalysisId] = useState<string | undefined>()

  const [domainEditorOpen, setDomainEditorOpen] = useState(false)
  const [drawerNodeId, setDrawerNodeId] = useState<string | null>(null)
  const [loadingSample, setLoadingSample] = useState(false)

  if (!state || !config) return <></>

  const aiReady = Boolean(
    settings?.ai.enabled &&
      (settings.ai.provider === 'ollama' || settings.ai.hasApiKey)
  )

  const markApplied = (actionId: string): void => {
    setAppliedActionIds((current) => {
      const next = new Set(current)
      next.add(actionId)
      return next
    })
  }

  const submitAnalysis = async (): Promise<void> => {
    const text = utterance.trim()
    if (!text || analyzing) return

    setAnalyzing(true)
    setAnalysis(null)
    setAppliedActionIds(new Set())
    try {
      const result = await unwrap(
        bridge.analyzeLearning({ input: { kind: 'text', text } })
      )
      setAnalysis(result)
    } catch (error) {
      toastError('分析失败', errorMessage(error))
    } finally {
      setAnalyzing(false)
    }
  }

  const openCreate = (nextPrefill: NodePrefill): void => {
    setNodeEditorProposal(null)
    setEditorNode(null)
    setPrefill(nextPrefill)
    setEditorOpen(true)
  }

  const openEdit = (node: SkillNode): void => {
    setNodeEditorProposal(null)
    setEditorNode(node)
    setPrefill(undefined)
    setEditorOpen(true)
  }

  const openDomainPlanner = (): void => {
    setDomainPlanAction(null)
    setDomainPlanAnalysisId(undefined)
    setDomainPlanOpen(true)
  }

  const confirmNode = confirmProposal
    ? state.nodes.find((node) => node.id === confirmProposal.action.nodeId) ?? null
    : state.nodes.find((node) => node.id === confirmNodeId) ?? null

  const recent = [...state.activity].reverse().slice(0, 6)

  const loadSample = async (): Promise<void> => {
    setLoadingSample(true)
    try {
      const next = await unwrap(bridge.loadSample())
      setData(next)
      toastSuccess('示例技能库已载入', '试试输入「今天看了同济大学高等数学第一章」。')
    } catch (error) {
      toastError('载入失败', errorMessage(error))
    } finally {
      setLoadingSample(false)
    }
  }

  const hour = new Date().getHours()
  const greeting = hour < 6 ? '夜深了' : hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好'
  const now = new Date()
  const todayText = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日`
  const emptyLibrary = state.domains.length === 0 && state.nodes.length === 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs text-fg-muted">
            <CalendarDays className="h-3.5 w-3.5" />
            {todayText}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-fg">
            {greeting}，{state.profile.displayName}
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            写下今天学的内容，让 AI 帮你整理、匹配并规划下一步。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => openCreate({ title: utterance.trim() })}
          >
            <Plus className="h-4 w-4" />
            新建节点
          </Button>
          <Button onClick={openDomainPlanner}>
            <Sparkles className="h-4 w-4" />
            新建领域
          </Button>
        </div>
      </div>

      {status === 'recovered' ? (
        <div className="rounded-xl border border-warning-line bg-warning-soft px-4 py-3 text-xs leading-5 text-warning">
          主数据文件曾损坏，已自动从备份恢复。损坏的原文件仍保留在数据目录中。
        </div>
      ) : null}

      <QuickLogCard
        value={utterance}
        onChange={(value) => {
          setUtterance(value)
          if (!value.trim()) {
            setAnalysis(null)
            setAppliedActionIds(new Set())
          }
        }}
        onSubmit={() => void submitAnalysis()}
        loading={analyzing}
        aiReady={aiReady}
        aiError={null}
      />

      {analysis ? (
        <AnalysisPanel
          analysis={analysis}
          state={state}
          config={config}
          appliedActionIds={appliedActionIds}
          onLightExisting={(action) =>
            setConfirmProposal({ analysisId: analysis.analysisId, action })
          }
          onEditCreateNode={(action) => {
            setNodeEditorProposal({ analysisId: analysis.analysisId, action })
            setEditorNode(null)
            setPrefill(undefined)
            setEditorOpen(true)
          }}
          onCreateDomain={(action) => {
            setDomainPlanAction(action)
            setDomainPlanAnalysisId(analysis.analysisId)
            setDomainPlanOpen(true)
          }}
          onRetry={() => void submitAnalysis()}
          onManualCreateNode={() => openCreate({ title: utterance.trim() })}
          onManualCreateDomain={openDomainPlanner}
        />
      ) : null}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-fg">我的领域</h2>
          <span className="text-[11px] text-fg-muted">{state.domains.length} 个领域</span>
        </div>

        {state.domains.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="还没有领域"
            description="让 AI 规划一个领域，或从示例技能库快速开始。"
            action={
              <div className="flex items-center gap-2">
                <Button variant="primary" onClick={openDomainPlanner}>
                  <Sparkles className="h-4 w-4" />
                  AI 规划领域
                </Button>
                {emptyLibrary ? (
                  <Button onClick={() => void loadSample()} disabled={loadingSample}>
                    {loadingSample ? '载入中…' : '载入示例技能库'}
                  </Button>
                ) : null}
              </div>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {state.domains.map((domain) => (
              <DomainCard
                key={domain.id}
                domain={domain}
                nodes={state.nodes.filter((node) => node.domainId === domain.id)}
                onOpen={(domainId) => navigate(`/domains/${domainId}`)}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-fg">最近点亮</h2>
          <span className="text-[11px] text-fg-muted">{state.activity.length} 次记录</span>
        </div>

        {recent.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-xs text-fg-subtle">
            点亮第一个节点，开始记录你的成长。
          </p>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {recent.map((event) => {
              const node = state.nodes.find((item) => item.id === event.nodeId)
              return (
                <button
                  key={event.id}
                  type="button"
                  disabled={!node}
                  onClick={() => node && setDrawerNodeId(node.id)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition enabled:hover:bg-surface-hover disabled:cursor-default"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-accent-line bg-accent-soft text-accent">
                    <Zap className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-fg-secondary">
                      {event.nodeTitleSnapshot}
                    </span>
                    <span className="block text-[10px] text-fg-subtle">
                      {formatShortDate(event.at)}
                      {node ? '' : ' · 节点已删除'}
                    </span>
                  </span>
                  <span className="text-[11px] font-medium text-accent-text">
                    +{event.xpDelta} XP
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <DomainEditorDialog
        open={domainEditorOpen}
        onOpenChange={setDomainEditorOpen}
        onCreated={(domainId) => navigate(`/domains/${domainId}`)}
      />

      <DomainPlanPreviewDialog
        open={domainPlanOpen}
        onOpenChange={(open) => {
          setDomainPlanOpen(open)
          if (!open) {
            setDomainPlanAction(null)
            setDomainPlanAnalysisId(undefined)
          }
        }}
        state={state}
        initialAction={domainPlanAction}
        initialAnalysisId={domainPlanAnalysisId}
        onApplied={(result, domainId) => {
          setData(result.state)
          if (domainPlanAction) markApplied(domainPlanAction.actionId)
          if (domainId) navigate(`/domains/${domainId}`)
        }}
        onManualFallback={() => setDomainEditorOpen(true)}
      />

      <NodeEditorDialog
        open={editorOpen}
        onOpenChange={(open) => {
          setEditorOpen(open)
          if (!open) setNodeEditorProposal(null)
        }}
        node={editorNode}
        defaultDomainId={state.profile.lastActiveDomainId}
        prefill={prefill}
        proposal={nodeEditorProposal}
        onApplied={(result) => {
          setData(result.state)
          if (nodeEditorProposal) markApplied(nodeEditorProposal.action.actionId)
        }}
        onSaved={(createdNodeId, alreadyLit) => {
          if (nodeEditorProposal) markApplied(nodeEditorProposal.action.actionId)
          if (createdNodeId && !alreadyLit) setConfirmNodeId(createdNodeId)
        }}
      />

      <ConfirmLightUpDialog
        node={confirmNode}
        open={confirmNode !== null}
        proposal={confirmProposal}
        onApplied={() => {
          if (confirmProposal) markApplied(confirmProposal.action.actionId)
        }}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmProposal(null)
            setConfirmNodeId(null)
          }
        }}
      />

      <NodeDetailDrawer
        nodeId={drawerNodeId}
        onOpenChange={(open) => {
          if (!open) setDrawerNodeId(null)
        }}
        onOpenNode={setDrawerNodeId}
        onRequestLight={(node) => setConfirmNodeId(node.id)}
        onEdit={openEdit}
      />
    </div>
  )
}

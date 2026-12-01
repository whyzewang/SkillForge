import { useState } from 'react'
import type { SkillNode } from '@shared/schema/data'
import type { LightExistingAction } from '@shared/schema/analysis'
import type { ProposalApplyResult } from '@shared/schema/ipc'
import { Crown, Sparkles, Zap } from 'lucide-react'
import { unlitPrerequisites } from '@shared/domain/progress'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { bridge, errorMessage, unwrap } from '../../lib/api'
import { buildCelebration } from '../../lib/reward'
import { cn, DIFFICULTY_LABELS, stageLabel } from '../../lib/format'
import { iconFor } from '../../lib/icons'
import { useAppStore } from '../../stores/appStore'
import { toastError, toastSuccess, useUiStore } from '../../stores/uiStore'

export function ConfirmLightUpDialog({
  node,
  open,
  onOpenChange,
  proposal = null,
  onApplied
}: {
  node: SkillNode | null
  open: boolean
  onOpenChange: (open: boolean) => void
  proposal?: { analysisId: string; action: LightExistingAction } | null
  onApplied?: (result: ProposalApplyResult) => void
}): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const config = useAppStore((store) => store.config)
  const setData = useAppStore((store) => store.setData)
  const showCelebration = useUiStore((store) => store.showCelebration)
  const [pending, setPending] = useState(false)

  if (!node || !state) {
    return <Modal open={false} onOpenChange={onOpenChange} title="点亮节点">{null}</Modal>
  }

  const domain = state.domains.find((item) => item.id === node.domainId)
  const prerequisites = unlitPrerequisites(node.id, state.nodes, state.edges)
  const Icon = iconFor(node.icon)
  const boss = node.difficulty === 'boss'

  const confirm = async (): Promise<void> => {
    setPending(true)
    try {
      if (proposal) {
        const applied = await unwrap(
          bridge.applyProposal({
            analysisId: proposal.analysisId,
            action: proposal.action
          })
        )
        setData(applied.state)
        const light = applied.lightUp
        if (!light || light.alreadyApplied || applied.alreadyApplied) {
          toastSuccess('这个节点已经点亮过了', '不会重复获得经验。')
        } else {
          showCelebration(buildCelebration(light, config))
          toastSuccess(
            boss ? 'BOSS 点亮！' : '节点已点亮',
            `${node.title} · +${light.xpAwarded} XP`
          )
        }
        onApplied?.(applied)
        onOpenChange(false)
        return
      }

      const result = await unwrap(bridge.lightConfirm({ nodeId: node.id }))
      setData(result.state)

      if (result.alreadyApplied) {
        toastSuccess('这个节点已经点亮过了', '不会重复获得经验。')
      } else {
        showCelebration(buildCelebration(result, config))
        toastSuccess(
          boss ? 'BOSS 点亮！' : '节点已点亮',
          `${node.title} · +${result.xpAwarded} XP`
        )
      }
      onOpenChange(false)
    } catch (error) {
      toastError('点亮失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={boss ? '确认点亮 BOSS 节点' : '确认点亮节点'}
      description="点亮后获得节点经验；同一个节点不会重复获得经验。"
      width="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </Button>
          <Button variant="primary" onClick={() => void confirm()} disabled={pending}>
            <Sparkles className="h-4 w-4" />
            {pending ? '点亮中…' : '点亮节点'}
          </Button>
        </>
      }
    >
      <div
        className={cn(
          'flex items-center gap-4 rounded-2xl border p-4',
          boss
            ? 'border-accent-line bg-accent-soft'
            : 'border-line bg-surface-hover'
        )}
      >
        <div
          className={cn(
            'grid h-12 w-12 shrink-0 place-items-center rounded-xl border',
            boss
              ? 'border-accent-line bg-accent-soft text-accent-text'
              : 'border-line bg-surface-hover text-fg-secondary'
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-base font-semibold text-fg">{node.title}</p>
            {boss ? <Crown className="h-4 w-4 text-accent" /> : null}
          </div>
          <p className="mt-0.5 text-xs text-fg-secondary">
            {domain?.title ?? '未知领域'} · {stageLabel(node.stage)} ·{' '}
            {DIFFICULTY_LABELS[node.difficulty]}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1 text-lg font-semibold text-accent-text">
          <Zap className="h-4 w-4" />+{node.xp}
        </div>
      </div>

      {prerequisites.length > 0 ? (
        <div className="mt-4 rounded-xl border border-warning-line bg-warning-soft px-4 py-3">
          <p className="text-xs font-medium text-accent-text">建议先完成前置节点</p>
          <p className="mt-1 text-xs leading-5 text-fg-secondary">
            {prerequisites.map((item) => item.title).join('、')}
            。这只是建议，你仍然可以直接点亮。
          </p>
        </div>
      ) : (
        <p className="mt-4 text-xs leading-5 text-fg-muted">
          前置节点已完成或没有前置，放心点亮吧。
        </p>
      )}
    </Modal>
  )
}

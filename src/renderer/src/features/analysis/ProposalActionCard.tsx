import type { GameConfig } from '@shared/schema/config'
import type { DataFile } from '@shared/schema/data'
import type {
  CreateDomainAction,
  CreateNodeAction,
  LightExistingAction,
  ProposalAction
} from '@shared/schema/analysis'
import {
  AlertTriangle,
  Check,
  Crown,
  FolderPlus,
  Plus,
  Sparkles
} from 'lucide-react'
import { Button } from '../../components/common/Button'
import { cn, DIFFICULTY_LABELS, stageLabel } from '../../lib/format'

export function ProposalActionCard({
  action,
  state,
  config,
  applied,
  onLightExisting,
  onEditCreateNode,
  onCreateDomain
}: {
  action: ProposalAction
  state: DataFile
  config: GameConfig
  applied: boolean
  onLightExisting: (action: LightExistingAction) => void
  onEditCreateNode: (action: CreateNodeAction) => void
  onCreateDomain: (action: CreateDomainAction) => void
}): React.JSX.Element {
  if (action.type === 'light_existing') {
    const node = state.nodes.find((item) => item.id === action.nodeId)
    const domain = node
      ? state.domains.find((item) => item.id === node.domainId)
      : null
    if (!node || !domain) {
      return <StaleCard label="这个节点已不存在，请重新分析。" />
    }
    const lit = node.litAt !== null
    return (
      <ActionCard
        icon={<Sparkles className="h-4 w-4" />}
        title={node.title}
        meta={`${domain.title} · ${DIFFICULTY_LABELS[node.difficulty]} · +${node.xp} XP`}
        reason={action.reason || 'AI 认为这条记录对应这个节点'}
        tone={lit ? 'success' : 'accent'}
        applied={applied}
        footer={
          <Button
            variant="primary"
            size="sm"
            disabled={applied || lit}
            onClick={() => onLightExisting(action)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {applied ? '已执行' : lit ? '已点亮' : '确认点亮'}
          </Button>
        }
      >
        <span className="text-[10px] text-fg-subtle">
          置信度 {Math.round(action.confidence * 100)}%
        </span>
        {node.difficulty === 'boss' ? (
          <Crown className="h-3.5 w-3.5 text-accent" />
        ) : null}
        {lit ? <Check className="h-3.5 w-3.5 text-success" /> : null}
      </ActionCard>
    )
  }

  if (action.type === 'create_node') {
    const domain = state.domains.find((item) => item.id === action.domainId)
    if (!domain) {
      return <StaleCard label="目标领域已不存在，请重新分析。" />
    }
    const xp = action.node.xp ?? config.xpPresets[action.node.difficulty]
    return (
      <ActionCard
        icon={<Plus className="h-4 w-4" />}
        title={`新建「${action.node.title}」`}
        meta={`${domain.title} · ${DIFFICULTY_LABELS[action.node.difficulty]} · ${xp} XP · ${stageLabel(action.node.stage)}`}
        reason={action.reason || 'AI 建议在现有领域中补充这个节点'}
        tone="info"
        applied={applied}
        footer={
          <Button
            variant="primary"
            size="sm"
            disabled={applied}
            onClick={() => onEditCreateNode(action)}
          >
            {applied ? '已执行' : action.lightAfterCreate ? '编辑并点亮' : '编辑并创建'}
          </Button>
        }
      >
        {action.node.aliases.length > 0 ? (
          <span className="truncate text-[10px] text-fg-subtle">
            别名：{action.node.aliases.join('、')}
          </span>
        ) : null}
        {action.links.length > 0 ? (
          <span className="text-[10px] text-info">
            建议关联 {action.links.length} 个节点
          </span>
        ) : null}
      </ActionCard>
    )
  }

  return (
    <ActionCard
      icon={<FolderPlus className="h-4 w-4" />}
      title={`规划新领域「${action.domain.title}」`}
      meta={`${action.nodes.length} 个节点 · ${action.edges.length} 条关系`}
      reason={action.reason || '现有领域都不太合适，AI 建议新建一个领域'}
      tone="violet"
      applied={applied}
      footer={
        <Button
          variant="primary"
          size="sm"
          disabled={applied}
          onClick={() => onCreateDomain(action)}
        >
          {applied ? '已执行' : '预览并创建'}
        </Button>
      }
    >
      <span className="text-[10px] text-fg-subtle">{action.domain.description}</span>
    </ActionCard>
  )
}

function StaleCard({ label }: { label: string }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-warning-line bg-warning-soft px-4 py-3 text-xs text-warning">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      {label}
    </div>
  )
}

function ActionCard({
  icon,
  title,
  meta,
  reason,
  tone,
  applied,
  footer,
  children
}: {
  icon: React.ReactNode
  title: string
  meta: string
  reason: string
  tone: 'accent' | 'info' | 'violet' | 'success'
  applied: boolean
  footer: React.ReactNode
  children?: React.ReactNode
}): React.JSX.Element {
  const toneClass = {
    accent: 'border-accent-line bg-accent-soft text-accent-text',
    info: 'border-info-line bg-info-soft text-info',
    violet: 'border-violet-line bg-violet-soft text-violet',
    success: 'border-success-line bg-success-soft text-success'
  }[tone]

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border px-4 py-3.5',
        applied ? 'border-line bg-surface' : 'border-line bg-surface-raised'
      )}
    >
      <div className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg border', toneClass)}>
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-sm font-medium text-fg">{title}</p>
          {applied ? (
            <span className="rounded-md border border-success-line bg-success-soft px-1.5 py-0.5 text-[10px] text-success">
              已执行
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-[11px] text-fg-muted">{meta}</p>
        <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-fg-subtle">{reason}</p>
        {children ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">{children}</div>
        ) : null}
      </div>

      <div className="shrink-0 self-center">{footer}</div>
    </div>
  )
}

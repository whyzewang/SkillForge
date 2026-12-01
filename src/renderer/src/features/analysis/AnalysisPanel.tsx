import type { GameConfig } from '@shared/schema/config'
import type { DataFile } from '@shared/schema/data'
import type {
  AnalysisResult,
  CreateDomainAction,
  CreateNodeAction,
  LightExistingAction
} from '@shared/schema/analysis'
import { Brain, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { cn } from '../../lib/format'
import { ProposalActionCard } from './ProposalActionCard'

export function AnalysisPanel({
  analysis,
  state,
  config,
  appliedActionIds,
  onLightExisting,
  onEditCreateNode,
  onCreateDomain,
  onRetry,
  onManualCreateNode,
  onManualCreateDomain
}: {
  analysis: AnalysisResult
  state: DataFile
  config: GameConfig
  appliedActionIds: Set<string>
  onLightExisting: (action: LightExistingAction) => void
  onEditCreateNode: (action: CreateNodeAction) => void
  onCreateDomain: (action: CreateDomainAction) => void
  onRetry: () => void
  onManualCreateNode: () => void
  onManualCreateDomain: () => void
}): React.JSX.Element {
  const isAi = analysis.source === 'ai'

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Brain className="h-4 w-4 text-info" />
        <h2 className="text-sm font-semibold text-fg">AI 理解</h2>
        <span
          className={cn(
            'rounded-md border px-1.5 py-0.5 text-[10px]',
            isAi
              ? 'border-info-line bg-info-soft text-info'
              : 'border-warning-line bg-warning-soft text-warning'
          )}
        >
          {isAi ? 'AI' : '本地模式'}
        </span>
        <span className="text-[11px] text-fg-subtle">
          {analysis.elapsedMs > 0 ? `${(analysis.elapsedMs / 1000).toFixed(1)}s` : ''}
        </span>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          重新分析
        </Button>
      </div>

      {analysis.aiError ? (
        <div className="rounded-xl border border-warning-line bg-warning-soft px-3 py-2 text-[11px] leading-5 text-warning">
          {analysis.aiError}
        </div>
      ) : null}

      <div className="rounded-2xl border border-line bg-surface p-4">
        <p className="text-sm leading-6 text-fg">{analysis.summary}</p>
        {analysis.concepts.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {analysis.concepts.map((concept) => (
              <span
                key={concept}
                className="rounded-md border border-line bg-surface-hover px-2 py-0.5 text-[11px] text-fg-secondary"
              >
                {concept}
              </span>
            ))}
          </div>
        ) : null}
        {analysis.advice ? (
          <p className="mt-3 rounded-xl border border-info-line bg-info-soft px-3 py-2 text-[11px] leading-5 text-info">
            {analysis.advice}
          </p>
        ) : null}
      </div>

      {analysis.actions.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-medium text-fg-secondary">推荐操作</p>
          {analysis.actions.map((action) => (
            <ProposalActionCard
              key={action.actionId}
              action={action}
              state={state}
              config={config}
              applied={appliedActionIds.has(action.actionId)}
              onLightExisting={onLightExisting}
              onEditCreateNode={onEditCreateNode}
              onCreateDomain={onCreateDomain}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line px-4 py-4 text-center text-xs text-fg-subtle">
          这次没有生成可执行的动作。可以手动新建节点或领域。
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onManualCreateNode}>
          <Plus className="h-3.5 w-3.5" />
          手动新建节点
        </Button>
        <Button size="sm" onClick={onManualCreateDomain}>
          <Sparkles className="h-3.5 w-3.5" />
          手动新建领域
        </Button>
        <span className="text-[11px] text-fg-subtle">
          AI 只提供建议；每个动作都需要你确认后才会写入。
        </span>
      </div>
    </section>
  )
}

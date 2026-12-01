import type { StudySuggestion } from '@shared/suggestions/localSuggestions'
import { ArrowRight, Compass, Lightbulb, RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { cn } from '../../lib/format'

const KIND_LABELS = {
  consolidate: '巩固',
  deepen: '深化',
  adjacent: '拓展'
} as const

export function SuggestionPanel({
  suggestion,
  loading,
  aiState,
  aiError,
  onOpenNode,
  onRetryAi
}: {
  suggestion: StudySuggestion | null
  loading: boolean
  aiState: 'idle' | 'loading' | 'done' | 'error'
  aiError?: string | null
  onOpenNode: (nodeId: string) => void
  onRetryAi?: () => void
}): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-center gap-2">
        <Compass className="h-4 w-4 text-info" />
        <h3 className="text-sm font-semibold text-fg">学习建议</h3>
        {suggestion?.source === 'ai' ? (
          <span className="rounded-md border border-info-line bg-info-soft px-1.5 py-0.5 text-[10px] text-info">
            AI
          </span>
        ) : (
          <span className="rounded-md border border-line bg-surface-hover px-1.5 py-0.5 text-[10px] text-fg-muted">
            本地
          </span>
        )}
        {aiState === 'loading' ? (
          <span className="ml-auto flex items-center gap-1 text-[11px] text-info">
            <RefreshCw className="h-3 w-3 animate-spin" /> AI 生成中
          </span>
        ) : null}
      </div>

      {loading ? (
        <p className="text-xs text-fg-muted">正在生成建议…</p>
      ) : suggestion ? (
        <>
          <p className="text-xs leading-5 text-fg-secondary">{suggestion.overview}</p>

          {suggestion.nextNodes.length > 0 ? (
            <div className="mt-3 space-y-1.5">
              {suggestion.nextNodes.map((item) => (
                <button
                  key={item.nodeId}
                  type="button"
                  onClick={() => onOpenNode(item.nodeId)}
                  className="group flex w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left transition hover:border-accent-line hover:bg-accent-soft"
                >
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-1.5 py-0.5 text-[10px]',
                      item.kind === 'deepen'
                        ? 'bg-accent-soft text-accent-text'
                        : item.kind === 'consolidate'
                          ? 'bg-success-soft text-success'
                          : 'bg-info-soft text-info'
                    )}
                  >
                    {KIND_LABELS[item.kind]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-fg">
                      {item.title}
                    </span>
                    <span className="block truncate text-[11px] text-fg-muted">
                      {item.reason}
                    </span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-fg-subtle transition group-hover:text-accent" />
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-fg-muted">暂时没有可推荐的后续节点。</p>
          )}

          <div className="mt-4 space-y-3">
            <AdviceList title="巩固" items={suggestion.advice.consolidate} tone="emerald" />
            <AdviceList title="深化" items={suggestion.advice.deepen} tone="amber" />
            <AdviceList title="注意" items={suggestion.advice.pitfalls} tone="rose" />
          </div>
        </>
      ) : (
        <p className="text-xs text-fg-muted">暂无建议。</p>
      )}

      {aiState === 'error' ? (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-fg-muted">
          <span>{aiError ? `AI 建议不可用：${aiError}` : 'AI 建议不可用，已使用本地建议。'}</span>
          {onRetryAi ? (
            <button
              type="button"
              onClick={onRetryAi}
              className="text-info underline-offset-2 hover:underline"
            >
              重试
            </button>
          ) : null}
        </div>
      ) : null}

      {aiState === 'idle' && onRetryAi ? (
        <Button variant="ghost" size="sm" className="mt-3" onClick={onRetryAi}>
          <Sparkles className="h-3.5 w-3.5" />
          用 AI 生成建议
        </Button>
      ) : null}
    </section>
  )
}

function AdviceList({
  title,
  items,
  tone
}: {
  title: string
  items: string[]
  tone: 'emerald' | 'amber' | 'rose'
}): React.JSX.Element | null {
  if (items.length === 0) return null
  const toneClass = {
    emerald: 'text-success',
    amber: 'text-accent',
    rose: 'text-danger/80'
  }[tone]

  return (
    <div>
      <p className={cn('mb-1 flex items-center gap-1 text-[11px] font-medium', toneClass)}>
        <Lightbulb className="h-3 w-3" />
        {title}
      </p>
      <ul className="space-y-1">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="text-[11px] leading-5 text-fg-muted">
            · {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

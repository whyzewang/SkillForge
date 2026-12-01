import type { SkillNode } from '@shared/schema/data'
import { CheckCircle2, Crown } from 'lucide-react'
import { cn, DIFFICULTY_LABELS, DIFFICULTY_TONE, stageLabel } from '../../lib/format'
import { iconFor } from '../../lib/icons'

export function NodeCard({
  node,
  onOpen
}: {
  node: SkillNode
  onOpen: (nodeId: string) => void
}): React.JSX.Element {
  const Icon = iconFor(node.icon)
  const lit = node.litAt !== null
  const boss = node.difficulty === 'boss'

  return (
    <button
      type="button"
      onClick={() => onOpen(node.id)}
      className={cn(
        'group relative flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
        lit
          ? 'border-accent-line bg-accent-soft hover:border-accent-line hover:bg-accent-soft'
          : 'border-line bg-surface hover:border-line-strong hover:bg-surface-hover'
      )}
    >
      <div
        className={cn(
          'grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
          lit
            ? 'border-accent-line bg-accent-soft text-accent-text'
            : 'border-line bg-surface-hover text-fg-muted'
        )}
      >
        <Icon className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              'truncate text-sm font-medium',
              lit ? 'text-accent-text' : 'text-fg'
            )}
          >
            {node.title}
          </span>
          {boss ? (
            <Crown className="h-3.5 w-3.5 shrink-0 text-accent" aria-label="BOSS 节点" />
          ) : null}
          {lit ? (
            <CheckCircle2 className="ml-auto h-3.5 w-3.5 shrink-0 text-success" />
          ) : null}
        </div>

        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-fg-muted">
          {node.description || '还没有简介'}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span
            className={cn(
              'rounded-md border px-1.5 py-0.5',
              DIFFICULTY_TONE[node.difficulty]
            )}
          >
            {DIFFICULTY_LABELS[node.difficulty]}
          </span>
          <span className="rounded-md border border-line px-1.5 py-0.5 text-fg-muted">
            {stageLabel(node.stage)}
          </span>
          <span className={lit ? 'text-accent-text' : 'text-fg-subtle'}>
            +{node.xp} XP
          </span>
        </div>
      </div>
    </button>
  )
}

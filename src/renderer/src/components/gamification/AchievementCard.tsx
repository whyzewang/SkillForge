import type { AchievementDefinition } from '@shared/schema/config'
import type { UnlockedAchievement } from '@shared/schema/data'
import { Check, Lock } from 'lucide-react'
import { iconFor } from '../../lib/icons'
import { cn, formatShortDate } from '../../lib/format'

export function AchievementCard({
  definition,
  unlocked,
  progressText
}: {
  definition: AchievementDefinition
  unlocked: UnlockedAchievement | null
  progressText: string
}): React.JSX.Element {
  const Icon = iconFor(definition.icon)
  const isUnlocked = unlocked !== null

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border p-5 transition-colors',
        isUnlocked
          ? 'border-accent-line bg-gradient-to-br from-accent-soft to-transparent'
          : 'border-line bg-surface'
      )}
    >
      {isUnlocked ? (
        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10px] text-success">
          <Check className="h-3 w-3" />
          已解锁
        </div>
      ) : (
        <Lock className="absolute right-4 top-4 h-3.5 w-3.5 text-fg-subtle" />
      )}

      <div
        className={cn(
          'mb-4 grid h-11 w-11 place-items-center rounded-xl border',
          isUnlocked
            ? 'border-accent-line bg-accent-soft text-accent-text'
            : 'border-line bg-surface-hover text-fg-muted'
        )}
      >
        <Icon className="h-5 w-5" />
      </div>

      <p className={cn('text-sm font-semibold', isUnlocked ? 'text-fg' : 'text-fg-secondary')}>
        {definition.title}
      </p>
      <p className="mt-1 min-h-[2.5rem] text-xs leading-5 text-fg-muted">
        {definition.description}
      </p>

      <div className="mt-4 flex items-center justify-between text-[11px]">
        <span className={isUnlocked ? 'text-accent-text' : 'text-fg-subtle'}>{progressText}</span>
        {unlocked ? (
          <span className="text-fg-muted">{formatShortDate(unlocked.unlockedAt)} 解锁</span>
        ) : null}
      </div>
    </div>
  )
}

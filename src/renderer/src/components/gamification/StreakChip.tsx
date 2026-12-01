import { Flame } from 'lucide-react'
import { cn } from '../../lib/format'

export function StreakChip({
  current,
  activeToday
}: {
  current: number
  activeToday: boolean
}): React.JSX.Element {
  const active = current > 0
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors',
        active
          ? 'border-warm-line bg-warm-soft text-warm'
          : 'border-line bg-surface-hover text-fg-muted'
      )}
      title={activeToday ? '今天已学习' : '今天还没有点亮记录'}
    >
      <Flame className={cn('h-3.5 w-3.5', active ? 'text-warm' : 'text-fg-subtle')} />
      <span className="font-medium">{current}</span>
      <span className="opacity-70">天</span>
      <span
        className={cn(
          'ml-0.5 h-1.5 w-1.5 rounded-full',
          activeToday ? 'bg-success' : 'bg-fg-subtle'
        )}
      />
    </div>
  )
}

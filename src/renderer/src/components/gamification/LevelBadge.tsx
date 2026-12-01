import { cn } from '../../lib/format'

export function LevelBadge({
  level,
  size = 'md'
}: {
  level: number
  size?: 'sm' | 'md'
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'relative grid place-items-center rounded-full border border-accent-line bg-gradient-to-br from-accent-soft to-transparent text-accent-text sf-shadow-glow',
        size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-10 w-10 text-xs'
      )}
      title={`等级 ${level}`}
    >
      <span className="font-semibold">{level}</span>
    </div>
  )
}

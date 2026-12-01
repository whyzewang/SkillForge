import { motion } from 'motion/react'
import type { GameConfig } from '@shared/schema/config'
import { levelInfo } from '@shared/domain/level'
import { cn } from '../../lib/format'

export function XpBar({
  totalXp,
  config,
  className
}: {
  totalXp: number
  config: GameConfig
  className?: string
}): React.JSX.Element {
  const info = levelInfo(totalXp, config.levelThresholds)

  return (
    <div className={cn('w-full', className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[11px]">
        <span className="font-semibold tracking-wide text-accent-text">Lv.{info.level}</span>
        <span className="text-fg-muted">
          {info.isMaxLevel
            ? `${totalXp} XP · 满级`
            : `${info.xpIntoLevel} / ${info.xpForNextLevel} XP`}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-hover">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-accent-hover via-accent to-accent-text"
          initial={false}
          animate={{ width: `${Math.round(info.progress * 100)}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  )
}

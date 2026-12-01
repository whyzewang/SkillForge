import { useNavigate } from 'react-router-dom'
import { PenLine } from 'lucide-react'
import { deriveStreak } from '@shared/domain/streak'
import { levelInfo } from '@shared/domain/level'
import { totalXp } from '@shared/domain/xp'
import { LevelBadge } from '../gamification/LevelBadge'
import { StreakChip } from '../gamification/StreakChip'
import { XpBar } from '../gamification/XpBar'
import { Button } from '../common/Button'
import { ThemeToggle } from './ThemeToggle'
import { todayLocalDate } from '../../lib/format'
import { useAppStore } from '../../stores/appStore'

export function TopBar(): React.JSX.Element {
  const navigate = useNavigate()
  const state = useAppStore((store) => store.state)
  const config = useAppStore((store) => store.config)

  if (!state || !config) {
    return <header className="h-[74px] shrink-0 border-b border-line" />
  }

  const xp = totalXp(state)
  const level = levelInfo(xp, config.levelThresholds).level
  const streak = deriveStreak(
    state.activity.map((event) => event.localDate),
    todayLocalDate()
  )

  return (
    <header className="relative z-10 flex h-[74px] shrink-0 items-center justify-between gap-6 border-b border-line bg-surface/50 px-7">
      <div className="flex min-w-0 items-center gap-3">
        <LevelBadge level={level} />
        <div className="w-[230px] max-w-[34vw]">
          <XpBar totalXp={xp} config={config} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <StreakChip current={streak.current} activeToday={streak.activeToday} />
        <ThemeToggle />
        <Button variant="primary" size="sm" onClick={() => navigate('/')}>
          <PenLine className="h-3.5 w-3.5" />
          记录学习
        </Button>
      </div>
    </header>
  )
}

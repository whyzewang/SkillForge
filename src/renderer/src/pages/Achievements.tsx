import { Flag, Flame, Sparkles, Trophy } from 'lucide-react'
import { computeAchievementCounts } from '@shared/domain/achievements'
import { deriveStreak } from '@shared/domain/streak'
import { AchievementCard } from '../components/gamification/AchievementCard'
import { EmptyState } from '../components/common/EmptyState'
import { todayLocalDate } from '../lib/format'
import { useAppStore } from '../stores/appStore'

export function Achievements(): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const config = useAppStore((store) => store.config)

  if (!state || !config) return <></>

  const streak = deriveStreak(
    state.activity.map((event) => event.localDate),
    todayLocalDate()
  )
  const counts = computeAchievementCounts(state, streak.current)
  const unlockedMap = new Map(
    state.achievements.unlocked.map((item) => [item.definitionId, item])
  )

  const progressText = (metric: string, threshold: number): string => {
    if (metric === 'nodesLit') return `已点亮 ${counts.nodesLit} / ${threshold} 个节点`
    if (metric === 'streakDays') return `当前连续 ${streak.current} / ${threshold} 天`
    return `已通关 ${counts.domainsCleared} / ${threshold} 个领域`
  }

  const summary = [
    { label: '点亮节点', value: counts.nodesLit, icon: Sparkles, tone: 'text-accent-text' },
    { label: '当前连续', value: `${streak.current} 天`, icon: Flame, tone: 'text-warm' },
    { label: '最长连续', value: `${streak.longest} 天`, icon: Flame, tone: 'text-danger' },
    { label: '通关领域', value: counts.domainsCleared, icon: Flag, tone: 'text-success' }
  ]

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-fg">
          <Trophy className="h-5 w-5 text-accent" />
          成就
        </h1>
        <p className="mt-1 text-sm text-fg-muted">每一个小里程碑，都值得被看见。</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summary.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.label}
              className="rounded-xl border border-line bg-surface px-4 py-3"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-fg-muted">
                <Icon className={`h-3.5 w-3.5 ${item.tone}`} />
                {item.label}
              </div>
              <p className="mt-1 text-lg font-semibold text-fg">{item.value}</p>
            </div>
          )
        })}
      </div>

      {config.achievements.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="还没有配置成就"
          description="可以在 game-config.json 中添加成就定义。"
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {config.achievements.map((definition) => (
            <AchievementCard
              key={definition.id}
              definition={definition}
              unlocked={unlockedMap.get(definition.id) ?? null}
              progressText={progressText(definition.metric, definition.threshold)}
            />
          ))}
        </div>
      )}

      <p className="text-[11px] leading-5 text-fg-subtle">
        通关状态按当前节点重新计算；如果给已通关领域新增节点，领域会回到进行中，但已解锁的成就会保留。
      </p>
    </div>
  )
}

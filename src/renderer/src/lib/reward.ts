import type { GameConfig } from '@shared/schema/config'
import type { LightUpResult } from '@shared/schema/ipc'

export interface CelebrationAchievement {
  id: string
  title: string
  description: string
  icon: string
}

export interface CelebrationData {
  nodeTitle: string
  domainTitle: string
  xpAwarded: number
  boss: boolean
  domainCleared: boolean
  levelBefore: number
  levelAfter: number
  streakBefore: number
  streakAfter: number
  achievements: CelebrationAchievement[]
  alreadyApplied: boolean
}

export function buildCelebration(
  result: LightUpResult,
  config: GameConfig | null
): CelebrationData {
  const event = result.event
  const node = event ? result.state.nodes.find((item) => item.id === event.nodeId) : null
  const domain = node
    ? result.state.domains.find((item) => item.id === node.domainId)
    : null

  const achievements = result.newlyUnlockedAchievements.map((unlocked) => {
    const definition = config?.achievements.find(
      (item) => item.id === unlocked.definitionId
    )
    return {
      id: unlocked.definitionId,
      title: definition?.title ?? '成就解锁',
      description: definition?.description ?? '',
      icon: definition?.icon ?? 'trophy'
    }
  })

  return {
    nodeTitle: event?.nodeTitleSnapshot ?? node?.title ?? '节点',
    domainTitle: domain?.title ?? '',
    xpAwarded: result.xpAwarded,
    boss: node?.difficulty === 'boss',
    domainCleared: result.domainCleared,
    levelBefore: result.levelBefore,
    levelAfter: result.levelAfter,
    streakBefore: result.streakBefore,
    streakAfter: result.streakAfter,
    achievements,
    alreadyApplied: result.alreadyApplied
  }
}

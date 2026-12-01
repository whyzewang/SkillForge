import type { GameConfig } from '../schema/config'
import type { DataFile, DomainId, UnlockedAchievement } from '../schema/data'
import { domainProgress } from './progress'

export interface AchievementCounts {
  nodesLit: number
  streakDays: number
  domainsCleared: number
}

export function countClearedDomains(data: DataFile): number {
  return data.domains.reduce((count, domain) => {
    return domainProgress(domain.id, data.nodes).cleared ? count + 1 : count
  }, 0)
}

export function computeAchievementCounts(
  data: DataFile,
  streakCurrent: number
): AchievementCounts {
  return {
    nodesLit: data.nodes.filter((node) => node.litAt !== null).length,
    streakDays: streakCurrent,
    domainsCleared: countClearedDomains(data)
  }
}

export function evaluateAchievements(
  data: DataFile,
  config: GameConfig,
  counts: AchievementCounts,
  nowIso: string,
  newlyClearedDomainId: DomainId | null
): UnlockedAchievement[] {
  const unlocked = new Set(data.achievements.unlocked.map((item) => item.definitionId))
  const result: UnlockedAchievement[] = []

  for (const definition of config.achievements) {
    if (unlocked.has(definition.id)) continue
    const value = counts[definition.metric]
    if (value < definition.threshold) continue
    result.push({
      definitionId: definition.id,
      unlockedAt: nowIso,
      ...(definition.metric === 'domainsCleared' && newlyClearedDomainId !== null
        ? { meta: { domainId: newlyClearedDomainId } }
        : {})
    })
  }

  return result
}

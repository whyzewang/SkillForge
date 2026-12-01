import type { ActivityEvent, DataFile, DomainId, UnlockedAchievement } from '../schema/data'
import type { GameConfig } from '../schema/config'
import { computeAchievementCounts, evaluateAchievements } from './achievements'
import { DomainError } from './errors'
import { createId } from './ids'
import { levelInfo } from './level'
import { domainProgress } from './progress'
import { deriveStreak, localDateOf } from './streak'
import { totalXp } from './xp'

export interface LightUpTransition {
  state: DataFile
  alreadyApplied: boolean
  event: ActivityEvent | null
  xpAwarded: number
  totalXp: number
  levelBefore: number
  levelAfter: number
  streakBefore: number
  streakAfter: number
  domainCleared: boolean
  clearedDomainId: DomainId | null
  newlyUnlockedAchievements: UnlockedAchievement[]
}

export function applyLightUp(input: {
  state: DataFile
  nodeId: string
  now: Date
  config: GameConfig
}): LightUpTransition {
  const { state, nodeId, now, config } = input
  const node = state.nodes.find((item) => item.id === nodeId)
  if (!node) throw new DomainError('NODE_NOT_FOUND', '找不到要点亮的节点。')

  const nowIso = now.toISOString()
  const todayLocalDate = localDateOf(now)
  const idempotencyKey = `lit:${nodeId}`
  const existingEvent = state.activity.find((item) => item.idempotencyKey === idempotencyKey)

  const xpBefore = totalXp(state)
  const levelBefore = levelInfo(xpBefore, config.levelThresholds).level
  const streakBefore = deriveStreak(
    state.activity.map((item) => item.localDate),
    todayLocalDate
  ).current

  if (node.litAt !== null || existingEvent) {
    return {
      state,
      alreadyApplied: true,
      event: existingEvent ?? null,
      xpAwarded: 0,
      totalXp: xpBefore,
      levelBefore,
      levelAfter: levelBefore,
      streakBefore,
      streakAfter: streakBefore,
      domainCleared: false,
      clearedDomainId: null,
      newlyUnlockedAchievements: []
    }
  }

  const clearedBefore = domainProgress(node.domainId, state.nodes).cleared

  const event: ActivityEvent = {
    id: createId('act'),
    type: 'node_lit',
    at: nowIso,
    localDate: todayLocalDate,
    utcOffsetMinutes: -now.getTimezoneOffset(),
    nodeId: node.id,
    domainId: node.domainId,
    nodeTitleSnapshot: node.title,
    xpDelta: node.xp,
    idempotencyKey
  }

  const nodes = state.nodes.map((item) =>
    item.id === node.id ? { ...item, litAt: nowIso, updatedAt: nowIso } : item
  )
  const activity = [...state.activity, event]

  let nextState: DataFile = {
    ...state,
    nodes,
    activity,
    revision: state.revision + 1,
    updatedAt: nowIso
  }

  const xpAfter = totalXp(nextState)
  const levelAfter = levelInfo(xpAfter, config.levelThresholds).level
  const streakAfter = deriveStreak(
    activity.map((item) => item.localDate),
    todayLocalDate
  ).current
  const clearedAfter = domainProgress(node.domainId, nodes).cleared
  const domainCleared = !clearedBefore && clearedAfter
  const clearedDomainId = domainCleared ? node.domainId : null

  const counts = computeAchievementCounts(nextState, streakAfter)
  const newlyUnlocked = evaluateAchievements(nextState, config, counts, nowIso, clearedDomainId)

  if (newlyUnlocked.length > 0) {
    nextState = {
      ...nextState,
      achievements: { unlocked: [...nextState.achievements.unlocked, ...newlyUnlocked] }
    }
  }

  return {
    state: nextState,
    alreadyApplied: false,
    event,
    xpAwarded: node.xp,
    totalXp: xpAfter,
    levelBefore,
    levelAfter,
    streakBefore,
    streakAfter,
    domainCleared,
    clearedDomainId,
    newlyUnlockedAchievements: newlyUnlocked
  }
}

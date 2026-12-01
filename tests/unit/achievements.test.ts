import { describe, expect, it } from 'vitest'
import { evaluateAchievements, computeAchievementCounts } from '@shared/domain/achievements'
import { applyLightUp } from '@shared/domain/lightUp'
import { makeConfig, makeDomain, makeNode, makeState, T0 } from '../fixtures/factory'

describe('evaluateAchievements', () => {
  it('unlocks every achievement whose metric is met', () => {
    const state = makeState({ domains: [makeDomain()] })
    const unlocked = evaluateAchievements(
      state,
      makeConfig(),
      { nodesLit: 50, streakDays: 7, domainsCleared: 1 },
      T0,
      'dom_test'
    )
    expect(unlocked.map((item) => item.definitionId).sort()).toEqual(
      ['domain_clear', 'first_light', 'nodes_50', 'streak_7'].sort()
    )
    const domainClear = unlocked.find((item) => item.definitionId === 'domain_clear')
    expect(domainClear?.meta?.domainId).toBe('dom_test')
  })

  it('never unlocks the same achievement twice', () => {
    const config = makeConfig()
    const state = makeState({
      achievements: {
        unlocked: config.achievements.map((item) => ({
          definitionId: item.id,
          unlockedAt: T0
        }))
      }
    })
    const unlocked = evaluateAchievements(
      state,
      config,
      { nodesLit: 100, streakDays: 100, domainsCleared: 10 },
      T0,
      null
    )
    expect(unlocked).toHaveLength(0)
  })

  it('does not unlock before the threshold', () => {
    const state = makeState()
    const unlocked = evaluateAchievements(
      state,
      makeConfig(),
      { nodesLit: 0, streakDays: 6, domainsCleared: 0 },
      T0,
      null
    )
    expect(unlocked).toHaveLength(0)
  })
})

describe('computeAchievementCounts', () => {
  it('counts lit nodes and cleared domains', () => {
    const config = makeConfig()
    let state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_a'), makeNode('node_b')]
    })
    state = applyLightUp({
      state,
      nodeId: 'node_a',
      now: new Date('2026-01-05T10:00:00Z'),
      config
    }).state
    state = applyLightUp({
      state,
      nodeId: 'node_b',
      now: new Date('2026-01-05T10:00:00Z'),
      config
    }).state

    const counts = computeAchievementCounts(state, 1)
    expect(counts.nodesLit).toBe(2)
    expect(counts.domainsCleared).toBe(1)
    expect(counts.streakDays).toBe(1)
  })
})

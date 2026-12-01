import { describe, expect, it } from 'vitest'
import type { DataFile } from '@shared/schema/data'
import { applyLightUp } from '@shared/domain/lightUp'
import { totalXp } from '@shared/domain/xp'
import { makeConfig, makeDomain, makeEdge, makeNode, makeState } from '../fixtures/factory'

const NOW = new Date('2026-01-05T10:00:00Z')
const LATER = new Date('2026-01-05T11:00:00Z')

function baseState(): DataFile {
  return makeState({
    domains: [makeDomain()],
    nodes: [
      makeNode('node_a', 'dom_test', { title: 'A', xp: 10 }),
      makeNode('node_b', 'dom_test', { title: 'B', xp: 25, difficulty: 'medium' }),
      makeNode('node_boss', 'dom_test', { title: 'Boss', xp: 100, difficulty: 'boss' })
    ],
    edges: [makeEdge('edge_ab', 'node_a', 'node_b')]
  })
}

describe('applyLightUp', () => {
  it('awards XP, writes one activity event and lights the node', () => {
    const config = makeConfig()
    const state = baseState()
    const result = applyLightUp({ state, nodeId: 'node_a', now: NOW, config })

    expect(result.alreadyApplied).toBe(false)
    expect(result.xpAwarded).toBe(10)
    expect(result.totalXp).toBe(10)
    expect(result.event?.nodeTitleSnapshot).toBe('A')
    expect(result.event?.xpDelta).toBe(10)
    expect(result.state.nodes.find((node) => node.id === 'node_a')?.litAt).toBe(
      NOW.toISOString()
    )
    expect(result.state.activity).toHaveLength(1)
    expect(result.state.revision).toBe(state.revision + 1)
    expect(result.newlyUnlockedAchievements.map((item) => item.definitionId)).toContain(
      'first_light'
    )
  })

  it('is idempotent: a second confirm awards nothing', () => {
    const config = makeConfig()
    const first = applyLightUp({ state: baseState(), nodeId: 'node_a', now: NOW, config })
    const second = applyLightUp({
      state: first.state,
      nodeId: 'node_a',
      now: LATER,
      config
    })

    expect(second.alreadyApplied).toBe(true)
    expect(second.xpAwarded).toBe(0)
    expect(second.state).toBe(first.state)
    expect(second.totalXp).toBe(10)
    expect(second.state.activity).toHaveLength(1)
  })

  it('levels up when crossing a threshold', () => {
    const config = makeConfig()
    let state = baseState()
    const first = applyLightUp({ state, nodeId: 'node_a', now: NOW, config })
    state = first.state
    const second = applyLightUp({ state, nodeId: 'node_b', now: NOW, config })

    expect(second.levelBefore).toBe(1)
    expect(second.levelAfter).toBe(2)
    expect(second.totalXp).toBe(35)
  })

  it('counts multiple light-ups on the same day once for streak', () => {
    const config = makeConfig()
    let state = baseState()
    const first = applyLightUp({ state, nodeId: 'node_a', now: NOW, config })
    state = first.state
    const second = applyLightUp({ state, nodeId: 'node_b', now: NOW, config })

    expect(first.streakAfter).toBe(1)
    expect(second.streakAfter).toBe(1)
    expect(second.streakBefore).toBe(1)
  })

  it('marks a domain cleared only on the final node, boss included', () => {
    const config = makeConfig()
    let state = baseState()
    const results = []
    for (const nodeId of ['node_a', 'node_b', 'node_boss']) {
      const result = applyLightUp({ state, nodeId, now: NOW, config })
      state = result.state
      results.push(result)
    }

    expect(results[0].domainCleared).toBe(false)
    expect(results[1].domainCleared).toBe(false)
    expect(results[2].domainCleared).toBe(true)
    expect(results[2].clearedDomainId).toBe('dom_test')
    expect(results[2].newlyUnlockedAchievements.map((item) => item.definitionId)).toContain(
      'domain_clear'
    )
  })

  it('does not block lighting when prerequisites are unlit', () => {
    const config = makeConfig()
    const result = applyLightUp({
      state: baseState(),
      nodeId: 'node_b',
      now: NOW,
      config
    })
    expect(result.alreadyApplied).toBe(false)
    expect(result.xpAwarded).toBe(25)
  })

  it('throws for a missing node', () => {
    expect(() =>
      applyLightUp({ state: baseState(), nodeId: 'node_missing', now: NOW, config: makeConfig() })
    ).toThrow()
  })
})

describe('totalXp', () => {
  it('sums the activity ledger only', () => {
    const config = makeConfig()
    let state = baseState()
    state = applyLightUp({ state, nodeId: 'node_a', now: NOW, config }).state
    state = applyLightUp({ state, nodeId: 'node_b', now: NOW, config }).state
    expect(totalXp(state)).toBe(35)
  })
})

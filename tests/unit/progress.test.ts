import { describe, expect, it } from 'vitest'
import { domainProgress, unlitPrerequisites } from '@shared/domain/progress'
import { makeDomain, makeEdge, makeNode, makeState, T0 } from '../fixtures/factory'

describe('domainProgress', () => {
  it('is not cleared for an empty domain', () => {
    const progress = domainProgress('dom_test', [])
    expect(progress.total).toBe(0)
    expect(progress.cleared).toBe(false)
  })

  it('tracks lit nodes, boss state and stages', () => {
    const nodes = [
      makeNode('node_a', 'dom_test', { stage: 'beginner', litAt: T0 }),
      makeNode('node_b', 'dom_test', {
        stage: 'intermediate',
        difficulty: 'hard',
        litAt: T0
      }),
      makeNode('node_boss', 'dom_test', { stage: 'advanced', difficulty: 'boss' })
    ]
    const progress = domainProgress('dom_test', nodes)
    expect(progress.total).toBe(3)
    expect(progress.lit).toBe(2)
    expect(progress.cleared).toBe(false)
    expect(progress.byStage.beginner).toEqual({ total: 1, lit: 1 })
    expect(progress.byStage.intermediate).toEqual({ total: 1, lit: 1 })
    expect(progress.byStage.advanced).toEqual({ total: 1, lit: 0 })
    expect(progress.bossNode?.id).toBe('node_boss')
    expect(progress.bossLit).toBe(false)
  })

  it('clears only when every node is lit', () => {
    const nodes = [
      makeNode('node_a', 'dom_test', { litAt: T0 }),
      makeNode('node_b', 'dom_test', { litAt: T0 })
    ]
    expect(domainProgress('dom_test', nodes).cleared).toBe(true)
    nodes[1] = { ...nodes[1], litAt: null }
    expect(domainProgress('dom_test', nodes).cleared).toBe(false)
  })
})

describe('unlitPrerequisites', () => {
  it('returns only unlit prerequisite sources', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [
        makeNode('node_a', 'dom_test', { litAt: T0 }),
        makeNode('node_b'),
        makeNode('node_c')
      ],
      edges: [
        makeEdge('edge_1', 'node_a', 'node_c'),
        makeEdge('edge_2', 'node_b', 'node_c')
      ]
    })
    const result = unlitPrerequisites('node_c', state.nodes, state.edges)
    expect(result.map((node) => node.id)).toEqual(['node_b'])
  })
})

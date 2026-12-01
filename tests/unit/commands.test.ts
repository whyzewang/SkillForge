import { describe, expect, it } from 'vitest'
import { applyLightUp } from '@shared/domain/lightUp'
import { totalXp } from '@shared/domain/xp'
import {
  createEdge,
  createNode,
  deleteDomain,
  deleteNode,
  updateNode
} from '@shared/domain/commands'
import { DomainError } from '@shared/domain/errors'
import type { NodeUpdateInput } from '@shared/schema/commands'
import { makeConfig, makeDomain, makeEdge, makeNode, makeState } from '../fixtures/factory'

const NOW = new Date('2026-01-05T10:00:00Z')

function twoDomainState() {
  return makeState({
    domains: [makeDomain('dom_a'), makeDomain('dom_b', { title: '领域 B', sortOrder: 20 })],
    nodes: [
      makeNode('node_a1', 'dom_a'),
      makeNode('node_a2', 'dom_a'),
      makeNode('node_b1', 'dom_b')
    ],
    edges: [makeEdge('edge_1', 'node_a1', 'node_a2')]
  })
}

describe('graph commands', () => {
  it('rejects an edge that creates a prerequisite cycle', () => {
    const state = twoDomainState()
    expect(() =>
      createEdge(
        state,
        { sourceNodeId: 'node_a2', targetNodeId: 'node_a1', type: 'prerequisite', note: '' },
        NOW
      )
    ).toThrowError(DomainError)
  })

  it('rejects cross-domain edges in v1', () => {
    const state = twoDomainState()
    expect(() =>
      createEdge(
        state,
        { sourceNodeId: 'node_a1', targetNodeId: 'node_b1', type: 'prerequisite', note: '' },
        NOW
      )
    ).toThrowError(/跨领域/)
  })

  it('rejects self edges and duplicate related edges in either direction', () => {
    const state = twoDomainState()
    expect(() =>
      createEdge(
        state,
        { sourceNodeId: 'node_a1', targetNodeId: 'node_a1', type: 'related', note: '' },
        NOW
      )
    ).toThrowError(/自己/)

    const withRelated = createEdge(
      state,
      { sourceNodeId: 'node_a1', targetNodeId: 'node_a2', type: 'related', note: '' },
      NOW
    )
    expect(() =>
      createEdge(
        withRelated,
        { sourceNodeId: 'node_a2', targetNodeId: 'node_a1', type: 'related', note: '' },
        NOW
      )
    ).toThrowError(/已经存在/)
  })

  it('allows only one boss per domain and fills XP from presets', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_boss', 'dom_test', { difficulty: 'boss' })]
    })
    expect(() =>
      createNode(
        state,
        {
          domainId: 'dom_test',
          title: '另一个 Boss',
          aliases: [],
          description: '',
          icon: null,
          difficulty: 'boss',
          stage: null
        },
        makeConfig(),
        NOW
      )
    ).toThrowError(/Boss/)

    const next = createNode(
      state,
      {
        domainId: 'dom_test',
        title: '中等节点',
        aliases: [],
        description: '',
        icon: null,
        difficulty: 'medium',
        stage: null
      },
      makeConfig(),
      NOW
    )
    const created = next.nodes.find((node) => node.title === '中等节点')
    expect(created?.xp).toBe(25)
  })
})

describe('lit node mutation rules', () => {
  it('rejects changing difficulty or XP after lighting', () => {
    const config = makeConfig()
    const lit = applyLightUp({
      state: makeState({ domains: [makeDomain()], nodes: [makeNode('node_a')] }),
      nodeId: 'node_a',
      now: NOW,
      config
    }).state
    const node = lit.nodes[0]
    const input: NodeUpdateInput = {
      id: node.id,
      title: node.title,
      aliases: node.aliases,
      description: node.description,
      icon: node.icon,
      difficulty: 'boss',
      xp: 100,
      stage: node.stage
    }
    expect(() => updateNode(lit, input, NOW)).toThrowError(/已点亮/)
  })

  it('keeps historical XP when a lit node is deleted', () => {
    const config = makeConfig()
    const lit = applyLightUp({
      state: makeState({ domains: [makeDomain()], nodes: [makeNode('node_a')] }),
      nodeId: 'node_a',
      now: NOW,
      config
    }).state
    const next = deleteNode(lit, 'node_a', NOW)
    expect(next.nodes).toHaveLength(0)
    expect(next.activity).toHaveLength(1)
    expect(totalXp(next)).toBe(10)
  })

  it('cascades nodes and edges when a domain is deleted but keeps XP', () => {
    const config = makeConfig()
    const state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_a'), makeNode('node_b')],
      edges: [makeEdge('edge_1', 'node_a', 'node_b')]
    })
    const lit = applyLightUp({ state, nodeId: 'node_a', now: NOW, config }).state
    const next = deleteDomain(lit, 'dom_test', NOW)
    expect(next.domains).toHaveLength(0)
    expect(next.nodes).toHaveLength(0)
    expect(next.edges).toHaveLength(0)
    expect(totalXp(next)).toBe(10)
  })
})

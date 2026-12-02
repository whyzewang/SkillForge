import { describe, expect, it } from 'vitest'
import type {
  CreateDomainAction,
  CreateNodeAction
} from '@shared/schema/analysis'
import { applyProposalAction } from '@shared/domain/proposals'
import { totalXp } from '@shared/domain/xp'
import {
  makeConfig,
  makeDomain,
  makeEdge,
  makeNode,
  makeState
} from '../fixtures/factory'

const NOW = new Date('2026-01-05T10:00:00Z')
const config = makeConfig()

function baseState() {
  return makeState({
    domains: [makeDomain()],
    nodes: [makeNode('node_a'), makeNode('node_b')],
    edges: [makeEdge('edge_1', 'node_a', 'node_b')]
  })
}

function nodeAction(overrides: Partial<CreateNodeAction> = {}): CreateNodeAction {
  return {
    actionId: 'act_node_1',
    type: 'create_node',
    domainId: 'dom_test',
    node: {
      title: '新节点',
      aliases: ['别名'],
      description: '由 AI 推荐',
      icon: null,
      difficulty: 'medium',
      xp: null,
      stage: 'beginner'
    },
    links: [{ nodeId: 'node_a', type: 'prerequisite', direction: 'in' }],
    lightAfterCreate: true,
    confidence: 0.8,
    reason: '测试',
    ...overrides
  }
}

function domainAction(overrides: Partial<CreateDomainAction> = {}): CreateDomainAction {
  return {
    actionId: 'act_domain_1',
    type: 'create_domain',
    domain: {
      title: '新领域',
      description: '测试领域规划',
      icon: 'book',
      color: '#5B9BD5'
    },
    nodes: Array.from({ length: 8 }, (_, index) => ({
      tempId: `tmp_node_${index + 1}`,
      title: `节点 ${index + 1}`,
      aliases: [],
      description: '',
      icon: null,
      difficulty: index === 0 ? 'boss' : 'easy',
      xp: null,
      stage: 'beginner'
    })),
    edges: [
      {
        tempId: 'tmp_edge_1',
        sourceTempId: 'tmp_node_1',
        targetTempId: 'tmp_node_2',
        type: 'prerequisite',
        note: ''
      }
    ],
    confidence: 0.7,
    reason: '测试',
    ...overrides
  }
}

describe('applyProposalAction: light_existing', () => {
  it('lights an existing node and returns the transition', () => {
    const outcome = applyProposalAction({
      state: baseState(),
      action: {
        actionId: 'act_light_1',
        type: 'light_existing',
        nodeId: 'node_a',
        confidence: 0.9,
        reason: '匹配'
      },
      config,
      now: NOW
    })
    expect(outcome.lightUp?.alreadyApplied).toBe(false)
    expect(outcome.lightUp?.xpAwarded).toBe(10)
    expect(outcome.state.nodes.find((node) => node.id === 'node_a')?.litAt).not.toBeNull()
    expect(outcome.createdNodeIds).toEqual([])
  })

  it('reports already applied for an already lit node', () => {
    const first = applyProposalAction({
      state: baseState(),
      action: {
        actionId: 'act_light_1',
        type: 'light_existing',
        nodeId: 'node_a',
        confidence: 1,
        reason: ''
      },
      config,
      now: NOW
    })
    const second = applyProposalAction({
      state: first.state,
      action: {
        actionId: 'act_light_2',
        type: 'light_existing',
        nodeId: 'node_a',
        confidence: 1,
        reason: ''
      },
      config,
      now: NOW
    })
    expect(second.lightUp?.alreadyApplied).toBe(true)
    expect(second.lightUp?.xpAwarded).toBe(0)
  })
})

describe('applyProposalAction: create_node', () => {
  it('creates the node, links it, and lights it atomically', () => {
    const state = baseState()
    const outcome = applyProposalAction({
      state,
      action: nodeAction(),
      config,
      now: NOW
    })

    expect(outcome.createdNodeIds).toHaveLength(1)
    const created = outcome.state.nodes.find(
      (node) => node.id === outcome.createdNodeIds[0]
    )
    expect(created?.title).toBe('新节点')
    expect(created?.xp).toBe(25)
    expect(created?.litAt).not.toBeNull()
    expect(outcome.createdEdgeIds).toHaveLength(1)
    expect(outcome.lightUp?.xpAwarded).toBe(25)
    expect(totalXp(outcome.state)).toBe(25)

    const edge = outcome.state.edges.find(
      (item) => item.id === outcome.createdEdgeIds[0]
    )
    expect(edge?.sourceNodeId).toBe('node_a')
    expect(edge?.targetNodeId).toBe(created?.id)
    expect(edge?.type).toBe('prerequisite')

    expect(state.nodes).toHaveLength(2)
    expect(state.activity).toHaveLength(0)
  })

  it('can create without lighting', () => {
    const outcome = applyProposalAction({
      state: baseState(),
      action: nodeAction({ lightAfterCreate: false, links: [] }),
      config,
      now: NOW
    })
    expect(outcome.lightUp).toBeNull()
    expect(totalXp(outcome.state)).toBe(0)
  })

  it('rejects duplicate node titles in the same domain', () => {
    const outcome = () =>
      applyProposalAction({
        state: baseState(),
        action: nodeAction({
          node: {
            ...nodeAction().node,
            title: '节点 node_a'
          }
        }),
        config,
        now: NOW
      })
    expect(outcome).toThrowError(/同名/)
  })

  it('rejects links to missing or cross-domain nodes', () => {
    expect(() =>
      applyProposalAction({
        state: baseState(),
        action: nodeAction({
          links: [{ nodeId: 'node_x', type: 'related', direction: 'out' }]
        }),
        config,
        now: NOW
      })
    ).toThrowError(/不存在/)
  })
})

describe('applyProposalAction: create_domain', () => {
  it('creates a domain with temp-id mapped nodes and edges', () => {
    const outcome = applyProposalAction({
      state: baseState(),
      action: domainAction(),
      config,
      now: NOW
    })

    expect(outcome.createdDomainIds).toHaveLength(1)
    const domainId = outcome.createdDomainIds[0]
    expect(outcome.state.domains.find((item) => item.id === domainId)?.title).toBe(
      '新领域'
    )
    expect(outcome.createdNodeIds).toHaveLength(8)
    expect(outcome.createdEdgeIds).toHaveLength(1)

    const domainNodes = outcome.state.nodes.filter(
      (node) => node.domainId === domainId
    )
    expect(domainNodes).toHaveLength(8)
    const edge = outcome.state.edges.find(
      (item) => item.id === outcome.createdEdgeIds[0]
    )
    const source = outcome.state.nodes.find((node) => node.id === edge?.sourceNodeId)
    const target = outcome.state.nodes.find((node) => node.id === edge?.targetNodeId)
    expect(source?.title).toBe('节点 1')
    expect(target?.title).toBe('节点 2')
    expect(outcome.lightUp).toBeNull()
    expect(totalXp(outcome.state)).toBe(0)
  })

  it('rejects duplicate domain titles', () => {
    expect(() =>
      applyProposalAction({
        state: baseState(),
        action: domainAction({
          domain: { ...domainAction().domain, title: '测试领域' }
        }),
        config,
        now: NOW
      })
    ).toThrowError(/同名领域/)
  })

  it('rejects cycles, multiple bosses, and duplicate temp ids', () => {
    const cycle = domainAction()
    cycle.edges = [
      ...cycle.edges,
      {
        tempId: 'tmp_edge_2',
        sourceTempId: 'tmp_node_2',
        targetTempId: 'tmp_node_1',
        type: 'prerequisite',
        note: ''
      }
    ]
    expect(() =>
      applyProposalAction({ state: baseState(), action: cycle, config, now: NOW })
    ).toThrowError(/环/)

    const bosses = domainAction()
    bosses.nodes[1] = { ...bosses.nodes[1], difficulty: 'boss' }
    expect(() =>
      applyProposalAction({ state: baseState(), action: bosses, config, now: NOW })
    ).toThrowError(/Boss/)

    const duplicate = domainAction()
    duplicate.nodes[1] = { ...duplicate.nodes[1], tempId: 'tmp_node_1' }
    expect(() =>
      applyProposalAction({ state: baseState(), action: duplicate, config, now: NOW })
    ).toThrowError(/临时节点 ID 重复/)
  })

  it('rejects stale domains and node plans outside the supported range', () => {
    expect(() =>
      applyProposalAction({
        state: baseState(),
        action: nodeAction({ domainId: 'dom_missing' }),
        config,
        now: NOW
      })
    ).toThrowError(/领域/)

    const shortPlan = domainAction()
    shortPlan.nodes = shortPlan.nodes.slice(0, 7)
    expect(() =>
      applyProposalAction({ state: baseState(), action: shortPlan, config, now: NOW })
    ).toThrowError(/8–24/)
  })
})

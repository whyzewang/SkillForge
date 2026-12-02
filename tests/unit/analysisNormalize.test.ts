import { describe, expect, it } from 'vitest'
import type {
  RawAnalysisResponse,
  RawDomainPlan,
  RawNodeDraftResponse
} from '@shared/analysis/normalize'
import {
  buildLocalAnalysis,
  normalizeAnalysisResponse,
  normalizeDomainPlan,
  normalizeNodeDraft
} from '@shared/analysis/normalize'
import { makeConfig, makeDomain, makeNode, makeState } from '../fixtures/factory'

function baseState() {
  return makeState({
    domains: [makeDomain()],
    nodes: [
      makeNode('node_a', 'dom_test', { title: '函数与极限', aliases: ['极限'] }),
      makeNode('node_b', 'dom_test', { title: '导数' })
    ]
  })
}

function rawPlan(nodeCount = 12, title = '量子力学'): RawDomainPlan {
  return {
    title,
    description: '测试领域',
    icon: 'book',
    color: '#5B9BD5',
    nodes: Array.from({ length: nodeCount }, (_, index) => ({
      tempId: `tmp_node_${index + 1}`,
      title: `量子节点 ${index + 1}`,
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
    ]
  }
}

function rawAnalysis(overrides: Partial<RawAnalysisResponse> = {}): RawAnalysisResponse {
  return {
    summary: '学习了极限',
    concepts: ['极限'],
    advice: '继续练习',
    matches: [
      { nodeId: 'node_a', confidence: 1.4, reason: '别名匹配' },
      { nodeId: 'node_missing', confidence: 0.9, reason: '不存在' },
      { nodeId: 'node_a', confidence: 0.5, reason: '重复' }
    ],
    createNode: null,
    createDomain: null,
    ...overrides
  }
}

describe('normalizeAnalysisResponse', () => {
  it('filters unknown ids, dedupes and clamps matches', () => {
    const result = normalizeAnalysisResponse({
      raw: rawAnalysis(),
      state: baseState(),
      config: makeConfig(),
      analysisId: 'ana_test',
      elapsedMs: 12
    })
    expect(result.source).toBe('ai')
    expect(result.actions).toHaveLength(1)
    const action = result.actions[0]
    expect(action.type).toBe('light_existing')
    if (action.type === 'light_existing') {
      expect(action.nodeId).toBe('node_a')
      expect(action.confidence).toBe(1)
    }
  })

  it('resolves a missing domain and drops invalid links', () => {
    const result = normalizeAnalysisResponse({
      raw: rawAnalysis({
        matches: [],
        createNode: {
          domainId: 'dom_missing',
          title: '新节点',
          aliases: ['别名', '别名'],
          description: '',
          icon: null,
          difficulty: 'medium',
          xp: null,
          stage: null,
          links: [
            { nodeId: 'node_a', type: 'prerequisite', direction: 'in' },
            { nodeId: 'node_missing', type: 'related', direction: 'out' }
          ],
          lightAfterCreate: true
        }
      }),
      state: baseState(),
      config: makeConfig(),
      analysisId: 'ana_test',
      elapsedMs: 12
    })
    const action = result.actions[0]
    expect(action.type).toBe('create_node')
    if (action.type === 'create_node') {
      expect(action.domainId).toBe('dom_test')
      expect(action.node.aliases).toEqual(['别名'])
      expect(action.links).toHaveLength(1)
      expect(action.links[0].nodeId).toBe('node_a')
    }
  })

  it('accepts valid domain plans and drops invalid ones', () => {
    const valid = normalizeAnalysisResponse({
      raw: rawAnalysis({ matches: [], createDomain: rawPlan() }),
      state: baseState(),
      config: makeConfig(),
      analysisId: 'ana_test',
      elapsedMs: 12
    })
    expect(valid.actions[0].type).toBe('create_domain')

    const tooShort = normalizeAnalysisResponse({
      raw: rawAnalysis({ matches: [], createDomain: rawPlan(7) }),
      state: baseState(),
      config: makeConfig(),
      analysisId: 'ana_test',
      elapsedMs: 12
    })
    expect(tooShort.actions).toHaveLength(0)

    const duplicateDomain = normalizeAnalysisResponse({
      raw: rawAnalysis({ matches: [], createDomain: rawPlan(8, '测试领域') }),
      state: baseState(),
      config: makeConfig(),
      analysisId: 'ana_test',
      elapsedMs: 12
    })
    expect(duplicateDomain.actions).toHaveLength(0)
  })

  it('keeps source and aiError for local fallback', () => {
    const result = buildLocalAnalysis({
      text: '今天学了极限',
      state: baseState(),
      config: makeConfig(),
      analysisId: 'ana_local',
      elapsedMs: 1,
      aiError: 'AI 未启用'
    })
    expect(result.source).toBe('local')
    expect(result.aiError).toBe('AI 未启用')
    expect(result.actions.some((action) => action.type === 'light_existing')).toBe(true)
  })

  it('prepares a manual create-node draft when local match is weak', () => {
    const result = buildLocalAnalysis({
      text: '量子纠缠',
      state: baseState(),
      config: makeConfig(),
      analysisId: 'ana_local',
      elapsedMs: 1,
      aiError: 'AI 超时'
    })
    const create = result.actions.find((action) => action.type === 'create_node')
    expect(create).toBeTruthy()
    if (create && create.type === 'create_node') {
      expect(create.lightAfterCreate).toBe(false)
      expect(create.domainId).toBe('dom_test')
    }
  })
})

describe('normalizeNodeDraft', () => {
  it('normalizes aliases and filters cross-domain links', () => {
    const raw: RawNodeDraftResponse = {
      title: '新节点',
      aliases: ['别名', '别名'],
      description: '',
      icon: null,
      difficulty: 'medium',
      xp: null,
      stage: 'beginner',
      links: [
        { nodeId: 'node_a', type: 'prerequisite', direction: 'in' },
        { nodeId: 'node_missing', type: 'related', direction: 'out' }
      ]
    }
    const result = normalizeNodeDraft({
      raw,
      state: baseState(),
      domainId: 'dom_test'
    })
    expect(result.draft.aliases).toEqual(['别名'])
    expect(result.links).toHaveLength(1)
    expect(result.links[0].nodeId).toBe('node_a')
  })
})

describe('normalizeDomainPlan', () => {
  it('returns a valid plan', () => {
    const result = normalizeDomainPlan({ raw: rawPlan(), state: baseState() })
    expect(result.nodes).toHaveLength(12)
    expect(result.edges).toHaveLength(1)
  })

  it('rejects invalid node counts and duplicate domain titles', () => {
    expect(() =>
      normalizeDomainPlan({ raw: rawPlan(7), state: baseState() })
    ).toThrow()
    expect(() =>
      normalizeDomainPlan({ raw: rawPlan(8, '测试领域'), state: baseState() })
    ).toThrow()
  })
})

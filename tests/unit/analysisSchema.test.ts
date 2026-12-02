import { describe, expect, it } from 'vitest'
import {
  analysisRequestSchema,
  createDomainActionSchema,
  createNodeActionSchema,
  learningInputSchema,
  proposalApplyInputSchema,
  proposalActionSchema
} from '@shared/schema/analysis'

const nodeDraft = {
  title: '新节点',
  aliases: [],
  description: '',
  icon: null,
  difficulty: 'medium',
  xp: null,
  stage: 'beginner'
}

describe('learningInputSchema', () => {
  it('accepts text input', () => {
    const parsed = learningInputSchema.parse({ kind: 'text', text: '今天学了极限' })
    expect(parsed.text).toBe('今天学了极限')
  })

  it('rejects unknown input kinds and empty text', () => {
    expect(learningInputSchema.safeParse({ kind: 'video', url: 'x' }).success).toBe(false)
    expect(learningInputSchema.safeParse({ kind: 'text', text: '   ' }).success).toBe(false)
  })

  it('accepts analysis requests wrapping an input', () => {
    const parsed = analysisRequestSchema.parse({
      input: { kind: 'text', text: '学习导数' }
    })
    expect(parsed.input.kind).toBe('text')
  })
})

describe('proposalActionSchema', () => {
  it('accepts a light_existing action', () => {
    const parsed = proposalActionSchema.parse({
      actionId: 'act_1',
      type: 'light_existing',
      nodeId: 'node_a',
      confidence: 0.9,
      reason: '匹配'
    })
    expect(parsed.type).toBe('light_existing')
  })

  it('accepts a create_node action with links', () => {
    const parsed = createNodeActionSchema.parse({
      actionId: 'act_2',
      type: 'create_node',
      domainId: 'dom_test',
      node: nodeDraft,
      links: [{ nodeId: 'node_a', type: 'prerequisite', direction: 'in' }],
      lightAfterCreate: true,
      confidence: 0.7,
      reason: '推荐'
    })
    expect(parsed.links).toHaveLength(1)
  })

  it('rejects too many links and invalid direction', () => {
    const tooMany = Array.from({ length: 6 }, (_, index) => ({
      nodeId: `node_${index}`,
      type: 'related',
      direction: 'out'
    }))
    expect(
      createNodeActionSchema.safeParse({
        actionId: 'act_3',
        type: 'create_node',
        domainId: 'dom_test',
        node: nodeDraft,
        links: tooMany,
        lightAfterCreate: true,
        confidence: 0.5,
        reason: ''
      }).success
    ).toBe(false)

    expect(
      createNodeActionSchema.safeParse({
        actionId: 'act_4',
        type: 'create_node',
        domainId: 'dom_test',
        node: nodeDraft,
        links: [{ nodeId: 'node_a', type: 'related', direction: 'sideways' }],
        lightAfterCreate: true,
        confidence: 0.5,
        reason: ''
      }).success
    ).toBe(false)
  })

  it('rejects create_domain plans outside 8–24 nodes', () => {
    const base = {
      actionId: 'act_5',
      type: 'create_domain',
      domain: { title: '领域', description: '', icon: null, color: '#D89B3C' },
      edges: [],
      confidence: 0.5,
      reason: ''
    }
    const makeNodes = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        tempId: `tmp_node_${index + 1}`,
        ...nodeDraft,
        title: `节点 ${index + 1}`
      }))

    expect(createDomainActionSchema.safeParse({ ...base, nodes: makeNodes(7) }).success).toBe(
      false
    )
    expect(createDomainActionSchema.safeParse({ ...base, nodes: makeNodes(25) }).success).toBe(
      false
    )
    expect(createDomainActionSchema.safeParse({ ...base, nodes: makeNodes(8) }).success).toBe(
      true
    )
    expect(createDomainActionSchema.safeParse({ ...base, nodes: makeNodes(24) }).success).toBe(
      true
    )
  })

  it('rejects malformed ids', () => {
    expect(
      proposalApplyInputSchema.safeParse({
        analysisId: 'bad id',
        action: {
          actionId: 'act_1',
          type: 'light_existing',
          nodeId: 'node_a',
          confidence: 1,
          reason: ''
        }
      }).success
    ).toBe(false)

    expect(
      createDomainActionSchema.safeParse({
        actionId: 'act_6',
        type: 'create_domain',
        domain: { title: '领域', description: '', icon: null, color: '#D89B3C' },
        nodes: Array.from({ length: 5 }, (_, index) => ({
          tempId: `bad_${index}`,
          ...nodeDraft,
          title: `节点 ${index}`
        })),
        edges: [],
        confidence: 0.5,
        reason: ''
      }).success
    ).toBe(false)
  })
})

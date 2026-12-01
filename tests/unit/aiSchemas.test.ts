import { describe, expect, it } from 'vitest'
import {
  aiMatchResponseSchema,
  aiSuggestionResponseSchema,
  extractFirstJsonObject
} from '@main/services/aiSchemas'

describe('extractFirstJsonObject', () => {
  it('parses plain JSON', () => {
    expect(extractFirstJsonObject('{"ok":true}')).toEqual({ ok: true })
  })

  it('parses fenced JSON', () => {
    const value = extractFirstJsonObject('```json\n{"matches":[],"createNew":null}\n```')
    expect(value).toEqual({ matches: [], createNew: null })
  })

  it('ignores prose around the JSON', () => {
    expect(extractFirstJsonObject('好的，结果如下：{"a":1} 希望有帮助')).toEqual({ a: 1 })
  })

  it('handles braces inside strings', () => {
    expect(extractFirstJsonObject('{"reason":"包含 { 和 } 的字符串"}')).toEqual({
      reason: '包含 { 和 } 的字符串'
    })
  })

  it('throws on incomplete JSON', () => {
    expect(() => extractFirstJsonObject('{"a":1')).toThrow()
  })
})

describe('aiMatchResponseSchema', () => {
  it('applies defaults for missing fields', () => {
    const parsed = aiMatchResponseSchema.parse({})
    expect(parsed.matches).toEqual([])
    expect(parsed.createNew).toBeNull()
  })

  it('rejects out-of-range confidence', () => {
    const result = aiMatchResponseSchema.safeParse({
      matches: [{ nodeId: 'node_a', confidence: 2, reason: 'x' }],
      createNew: null
    })
    expect(result.success).toBe(false)
  })

  it('accepts a createNew suggestion', () => {
    const parsed = aiMatchResponseSchema.parse({
      matches: [],
      createNew: {
        title: '泰勒展开',
        domainId: 'dom_calc',
        difficulty: 'medium',
        stage: 'intermediate',
        reason: '目录中没有'
      }
    })
    expect(parsed.createNew?.title).toBe('泰勒展开')
  })
})

describe('aiSuggestionResponseSchema', () => {
  it('applies defaults for empty advice', () => {
    const parsed = aiSuggestionResponseSchema.parse({ overview: '继续加油' })
    expect(parsed.nextNodes).toEqual([])
    expect(parsed.advice.consolidate).toEqual([])
  })

  it('rejects a fourth next node', () => {
    const result = aiSuggestionResponseSchema.safeParse({
      overview: 'x',
      nextNodes: [
        { nodeId: 'node_1', reason: '', kind: 'deepen' },
        { nodeId: 'node_2', reason: '', kind: 'deepen' },
        { nodeId: 'node_3', reason: '', kind: 'deepen' },
        { nodeId: 'node_4', reason: '', kind: 'deepen' }
      ],
      advice: { consolidate: [], deepen: [], pitfalls: [] }
    })
    expect(result.success).toBe(false)
  })
})

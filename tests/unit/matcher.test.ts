import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { DataFile } from '@shared/schema/data'
import { applySampleLibrary } from '@shared/domain/commands'
import { createInitialData } from '@shared/domain/defaults'
import { parseSampleLibrary } from '@shared/domain/validateGraph'
import { localMatch } from '@shared/matching/localMatcher'
import { normalizeText } from '@shared/matching/normalize'
import { makeConfig, makeDomain, makeNode, makeState, T0 } from '../fixtures/factory'

function sampleState(): DataFile {
  const raw = JSON.parse(readFileSync(resolve('resources/sample-library.json'), 'utf8')) as unknown
  const parsed = parseSampleLibrary(raw)
  if (!parsed.ok) throw new Error(parsed.errors.join('; '))
  return applySampleLibrary(createInitialData(new Date(T0)), parsed.data, new Date(T0))
}

describe('normalizeText', () => {
  it('strips conversational noise and normalizes punctuation', () => {
    const normalized = normalizeText('今天看了同济大学高等数学第一章！！')
    expect(normalized.compact).toBe('同济大学高等数学第一章')
  })

  it('handles full-width characters', () => {
    const normalized = normalizeText('ＰＹＴＨＯＮ　函数')
    expect(normalized.compact).toContain('python')
    expect(normalized.compact).toContain('函数')
  })
})

describe('localMatch', () => {
  const config = makeConfig()
  const configMatching = config.matching

  it("matches the user's example sentence to 函数与极限", () => {
    const result = localMatch(
      '今天看了同济大学高等数学第一章',
      sampleState(),
      configMatching
    )
    expect(result.candidates[0]?.nodeId).toBe('node_calc_limits')
    expect(result.candidates[0]?.confidence).toBe('strong')
    expect(result.candidates[0]?.score).toBeGreaterThanOrEqual(0.88)
    expect(result.suggestCreateOnly).toBe(false)
  })

  it('matches a review sentence to multiple Python nodes', () => {
    const result = localMatch('复习了 Python 函数与列表', sampleState(), configMatching)
    const ids = result.candidates.map((candidate) => candidate.nodeId)
    expect(ids).toContain('node_py_functions')
    expect(ids).toContain('node_py_collections')
  })

  it('offers creation for an unrelated sentence', () => {
    const result = localMatch('今天天气不错', sampleState(), configMatching)
    expect(result.suggestCreateOnly).toBe(true)
    expect(result.candidates.every((candidate) => candidate.confidence !== 'strong')).toBe(true)
  })

  it('does not let a single-character title over-match', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_one', 'dom_test', { title: '数' })]
    })
    const result = localMatch('今天天气不错', state, configMatching)
    expect(result.candidates).toHaveLength(0)
  })

  it('marks candidates that are already lit', () => {
    const result = localMatch(
      '今天看了同济大学高等数学第一章',
      sampleState(),
      configMatching
    )
    expect(result.candidates[0]?.lit).toBe(false)
  })
})

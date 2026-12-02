import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { applySampleLibrary } from '@shared/domain/commands'
import { createInitialData } from '@shared/domain/defaults'
import {
  parseDataFile,
  parseSampleLibrary,
  validateDataIntegrity
} from '@shared/domain/validateGraph'
import { migrateData } from '@main/storage/migrations'
import {
  makeDomain,
  makeEdge,
  makeNode,
  makeState,
  T0
} from '../fixtures/factory'

function readSample(): unknown {
  return JSON.parse(readFileSync(resolve('resources/sample-library.json'), 'utf8')) as unknown
}

describe('sample library', () => {
  it('parses and passes integrity checks', () => {
    const parsed = parseSampleLibrary(readSample())
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.data.domains).toHaveLength(3)
    expect(parsed.data.nodes).toHaveLength(39)
    const bosses = parsed.data.nodes.filter((node) => node.difficulty === 'boss')
    expect(bosses).toHaveLength(3)
    const domainsWithBoss = new Set(bosses.map((node) => node.domainId))
    expect(domainsWithBoss.size).toBe(3)
  })

  it('seeds an empty data file without creating XP', () => {
    const parsed = parseSampleLibrary(readSample())
    if (!parsed.ok) throw new Error(parsed.errors.join('; '))
    const now = new Date(T0)
    const state = applySampleLibrary(
      createInitialData(now),
      parsed.data,
      now
    )
    expect(state.nodes).toHaveLength(39)
    expect(state.activity).toHaveLength(0)
    expect(state.nodes.every((node) => node.litAt === null)).toBe(true)
    expect(parseDataFile(state).ok).toBe(true)
  })
})

describe('integrity validation', () => {
  it('rejects dangling edges', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_a')],
      edges: [makeEdge('edge_1', 'node_a', 'node_missing')]
    })
    expect(validateDataIntegrity(state).join(' ')).toMatch(/不存在/)
  })

  it('rejects cross-domain edges', () => {
    const state = makeState({
      domains: [makeDomain('dom_a'), makeDomain('dom_b')],
      nodes: [makeNode('node_a', 'dom_a'), makeNode('node_b', 'dom_b')],
      edges: [makeEdge('edge_1', 'node_a', 'node_b')]
    })
    expect(validateDataIntegrity(state).join(' ')).toMatch(/跨越领域/)
  })

  it('rejects duplicate and self edges', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_a'), makeNode('node_b')],
      edges: [
        makeEdge('edge_1', 'node_a', 'node_b'),
        makeEdge('edge_2', 'node_a', 'node_b'),
        makeEdge('edge_3', 'node_a', 'node_a')
      ]
    })
    const errors = validateDataIntegrity(state).join(' ')
    expect(errors).toMatch(/关系重复/)
    expect(errors).toMatch(/自己/)
  })

  it('rejects multiple bosses in one domain', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [
        makeNode('node_boss_1', 'dom_test', { difficulty: 'boss' }),
        makeNode('node_boss_2', 'dom_test', { difficulty: 'boss' })
      ]
    })
    expect(validateDataIntegrity(state).join(' ')).toMatch(/Boss/)
  })

  it('rejects prerequisite cycles', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_a'), makeNode('node_b')],
      edges: [
        makeEdge('edge_1', 'node_a', 'node_b'),
        makeEdge('edge_2', 'node_b', 'node_a')
      ]
    })
    expect(validateDataIntegrity(state).join(' ')).toMatch(/环/)
  })

  it('rejects a lit node without an XP record', () => {
    const state = makeState({
      domains: [makeDomain()],
      nodes: [makeNode('node_a', 'dom_test', { litAt: T0 })]
    })
    expect(parseDataFile(state).ok).toBe(false)
  })

  it('rejects malformed data shapes', () => {
    const result = parseDataFile({ kind: 'skillforge-data' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.length).toBeGreaterThan(0)
  })
})

describe('migrations', () => {
  it('rejects future schema versions', () => {
    const result = migrateData({ kind: 'skillforge-data', schemaVersion: 2 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/高于/)
  })

  it('passes through current schema versions', () => {
    const result = migrateData({ kind: 'skillforge-data', schemaVersion: 1 })
    expect(result.ok).toBe(true)
  })

  it('rejects non-data inputs', () => {
    expect(migrateData(null).ok).toBe(false)
    expect(migrateData([]).ok).toBe(false)
    expect(migrateData({ kind: 'other' }).ok).toBe(false)
  })
})

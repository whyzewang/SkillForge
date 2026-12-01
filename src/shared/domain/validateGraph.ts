import type { DataFile, Edge, SampleLibrary } from '../schema/data'
import { sampleLibrarySchema, dataFileSchema } from '../schema/data'

export type ParseResult<T> = { ok: true; data: T } | { ok: false; errors: string[] }

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value)
    seen.add(value)
  }
  return Array.from(duplicates)
}

export function hasPrerequisiteCycle(
  edges: Pick<Edge, 'sourceNodeId' | 'targetNodeId' | 'type'>[]
): boolean {
  const adjacency = new Map<string, string[]>()
  for (const edge of edges) {
    if (edge.type !== 'prerequisite') continue
    const list = adjacency.get(edge.sourceNodeId)
    if (list) list.push(edge.targetNodeId)
    else adjacency.set(edge.sourceNodeId, [edge.targetNodeId])
  }

  const state = new Map<string, 1 | 2>()

  const visit = (id: string): boolean => {
    const current = state.get(id)
    if (current === 1) return true
    if (current === 2) return false
    state.set(id, 1)
    for (const next of adjacency.get(id) ?? []) {
      if (visit(next)) return true
    }
    state.set(id, 2)
    return false
  }

  for (const id of adjacency.keys()) {
    if (visit(id)) return true
  }
  return false
}

export function validateDataIntegrity(data: DataFile): string[] {
  const errors: string[] = []

  for (const id of findDuplicates(data.domains.map((item) => item.id))) {
    errors.push(`领域 ID 重复：${id}`)
  }
  for (const id of findDuplicates(data.nodes.map((item) => item.id))) {
    errors.push(`节点 ID 重复：${id}`)
  }
  for (const id of findDuplicates(data.edges.map((item) => item.id))) {
    errors.push(`关系 ID 重复：${id}`)
  }
  for (const id of findDuplicates(data.activity.map((item) => item.id))) {
    errors.push(`记录 ID 重复：${id}`)
  }
  for (const key of findDuplicates(data.activity.map((item) => item.idempotencyKey))) {
    errors.push(`点亮记录幂等键重复：${key}`)
  }

  const domainIds = new Set(data.domains.map((item) => item.id))
  const nodeById = new Map(data.nodes.map((item) => [item.id, item]))
  const activityKeys = new Set(data.activity.map((item) => item.idempotencyKey))

  for (const node of data.nodes) {
    if (!domainIds.has(node.domainId)) {
      errors.push(`节点「${node.title}」指向不存在的领域：${node.domainId}`)
    }
    if (node.litAt !== null && !activityKeys.has(`lit:${node.id}`)) {
      errors.push(`节点「${node.title}」已点亮但缺少经验记录`)
    }
  }

  const bossesByDomain = new Map<string, number>()
  for (const node of data.nodes) {
    if (node.difficulty !== 'boss') continue
    bossesByDomain.set(node.domainId, (bossesByDomain.get(node.domainId) ?? 0) + 1)
  }
  for (const [domainId, count] of bossesByDomain) {
    if (count > 1) errors.push(`领域 ${domainId} 存在 ${count} 个 Boss 节点`)
  }

  const edgeKeys = new Set<string>()
  for (const edge of data.edges) {
    const source = nodeById.get(edge.sourceNodeId)
    const target = nodeById.get(edge.targetNodeId)
    if (!source) errors.push(`关系指向不存在的起始节点：${edge.sourceNodeId}`)
    if (!target) errors.push(`关系指向不存在的目标节点：${edge.targetNodeId}`)
    if (!source || !target) continue
    if (source.domainId !== target.domainId) {
      errors.push(`关系跨越领域：${source.title} → ${target.title}`)
    }
    if (source.id === target.id) {
      errors.push(`节点不能与自己建立关系：${source.title}`)
    }
    const key =
      edge.type === 'related'
        ? `related:${[source.id, target.id].sort().join('|')}`
        : `prerequisite:${source.id}->${target.id}`
    if (edgeKeys.has(key)) errors.push(`关系重复：${source.title} → ${target.title}`)
    edgeKeys.add(key)
  }

  if (hasPrerequisiteCycle(data.edges)) {
    errors.push('前置关系存在环')
  }

  for (const event of data.activity) {
    const node = nodeById.get(event.nodeId)
    if (!node) continue
    if (event.idempotencyKey !== `lit:${node.id}`) {
      errors.push(`节点「${node.title}」的经验记录幂等键不正确`)
    }
    if (event.domainId !== node.domainId) {
      errors.push(`节点「${node.title}」的经验记录领域不一致`)
    }
    if (node.litAt === null) {
      errors.push(`节点「${node.title}」有经验记录但未标记为点亮`)
    }
  }

  return errors
}

export function parseDataFile(value: unknown): ParseResult<DataFile> {
  const parsed = dataFileSchema.safeParse(value)
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(
        (issue) => `${issue.path.join('.') || '数据'}: ${issue.message}`
      )
    }
  }
  const errors = validateDataIntegrity(parsed.data)
  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, data: parsed.data }
}

export function parseSampleLibrary(value: unknown): ParseResult<SampleLibrary> {
  const parsed = sampleLibrarySchema.safeParse(value)
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(
        (issue) => `${issue.path.join('.') || '示例库'}: ${issue.message}`
      )
    }
  }

  const iso = new Date(0).toISOString()
  const asData: DataFile = {
    kind: 'skillforge-data',
    schemaVersion: 1,
    revision: 0,
    createdAt: iso,
    updatedAt: iso,
    profile: {
      displayName: '示例',
      createdAt: iso,
      onboardingCompleted: true,
      lastActiveDomainId: null
    },
    domains: parsed.data.domains.map((domain) => ({ ...domain, createdAt: iso, updatedAt: iso })),
    nodes: parsed.data.nodes.map((node) => ({
      ...node,
      litAt: null,
      createdAt: iso,
      updatedAt: iso
    })),
    edges: parsed.data.edges.map((edge) => ({ ...edge, createdAt: iso })),
    activity: [],
    achievements: { unlocked: [] }
  }

  const errors = validateDataIntegrity(asData)
  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, data: parsed.data }
}

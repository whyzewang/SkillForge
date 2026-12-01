import { CURRENT_DATA_SCHEMA_VERSION } from '@shared/schema/data'

export type MigrationResult =
  | { ok: true; value: unknown }
  | { ok: false; error: string }

/**
 * Sequential migrations live here. v1 has none, but the infrastructure must exist
 * from day one so future versions do not need to special-case startup or import.
 */
export function migrateData(raw: unknown): MigrationResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: '数据文件不是有效的 JSON 对象。' }
  }

  const record = raw as Record<string, unknown>
  if (record.kind !== 'skillforge-data') {
    return { ok: false, error: '不是 SkillForge 数据文件。' }
  }

  const version = record.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: '数据文件缺少有效的 schemaVersion。' }
  }

  if (version > CURRENT_DATA_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `数据版本 v${version} 高于当前应用支持的 v${CURRENT_DATA_SCHEMA_VERSION}，请升级 SkillForge。`
    }
  }

  let value: unknown = raw
  for (let current = version; current < CURRENT_DATA_SCHEMA_VERSION; current += 1) {
    // Empty registry in v1. Each future migration will be a pure function here.
    value = value
  }

  return { ok: true, value }
}

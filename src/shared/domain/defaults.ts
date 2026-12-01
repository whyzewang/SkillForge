import type { DataFile } from '../schema/data'
import { CURRENT_DATA_SCHEMA_VERSION } from '../schema/data'

export function createInitialData(now: Date): DataFile {
  const iso = now.toISOString()
  return {
    kind: 'skillforge-data',
    schemaVersion: CURRENT_DATA_SCHEMA_VERSION,
    revision: 0,
    createdAt: iso,
    updatedAt: iso,
    profile: {
      displayName: '学习者',
      createdAt: iso,
      onboardingCompleted: false,
      lastActiveDomainId: null
    },
    domains: [],
    nodes: [],
    edges: [],
    activity: [],
    achievements: { unlocked: [] }
  }
}

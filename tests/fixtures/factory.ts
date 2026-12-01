import type { GameConfig } from '@shared/schema/config'
import type { DataFile, Domain, Edge, SkillNode } from '@shared/schema/data'
import { createInitialData } from '@shared/domain/defaults'

export const T0 = '2026-01-01T00:00:00.000Z'

export function makeConfig(overrides: Partial<GameConfig> = {}): GameConfig {
  return {
    schemaVersion: 1,
    xpPresets: { easy: 10, medium: 25, hard: 50, boss: 100 },
    levelThresholds: [0, 30, 60, 100],
    achievements: [
      {
        id: 'first_light',
        title: '第一束光',
        description: '点亮第 1 个节点',
        metric: 'nodesLit',
        threshold: 1,
        icon: 'sparkles'
      },
      {
        id: 'streak_7',
        title: '七日不辍',
        description: '连续学习 7 天',
        metric: 'streakDays',
        threshold: 7,
        icon: 'flame'
      },
      {
        id: 'domain_clear',
        title: '章节通关',
        description: '通关任意一个领域',
        metric: 'domainsCleared',
        threshold: 1,
        icon: 'flag'
      },
      {
        id: 'nodes_50',
        title: '积少成多',
        description: '累计点亮 50 个节点',
        metric: 'nodesLit',
        threshold: 50,
        icon: 'trophy'
      }
    ],
    matching: {
      candidateLimit: 3,
      strongScore: 0.75,
      possibleScore: 0.45,
      noMatchBelow: 0.3
    },
    ...overrides
  }
}

export function makeDomain(id = 'dom_test', overrides: Partial<Domain> = {}): Domain {
  return {
    id,
    title: '测试领域',
    description: '',
    icon: 'book',
    color: '#D89B3C',
    sortOrder: 10,
    createdAt: T0,
    updatedAt: T0,
    ...overrides
  }
}

export function makeNode(
  id: string,
  domainId = 'dom_test',
  overrides: Partial<SkillNode> = {}
): SkillNode {
  return {
    id,
    domainId,
    title: `节点 ${id}`,
    aliases: [],
    description: '',
    icon: null,
    difficulty: 'easy',
    xp: 10,
    stage: 'beginner',
    litAt: null,
    createdAt: T0,
    updatedAt: T0,
    ...overrides
  }
}

export function makeEdge(
  id: string,
  sourceNodeId: string,
  targetNodeId: string,
  type: Edge['type'] = 'prerequisite'
): Edge {
  return { id, sourceNodeId, targetNodeId, type, note: '', createdAt: T0 }
}

export function makeState(overrides: Partial<DataFile> = {}): DataFile {
  const base = createInitialData(new Date(T0))
  return {
    ...base,
    profile: { ...base.profile, onboardingCompleted: true },
    ...overrides
  }
}

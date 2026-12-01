import { z } from 'zod'

export const CURRENT_DATA_SCHEMA_VERSION = 1

export const isoDateTimeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, '需要 ISO UTC 时间')

export const localDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '需要 YYYY-MM-DD 日期')

export const domainIdSchema = z.string().regex(/^dom_[A-Za-z0-9_-]+$/, '领域 ID 格式不正确')

export const nodeIdSchema = z.string().regex(/^node_[A-Za-z0-9_-]+$/, '节点 ID 格式不正确')

export const edgeIdSchema = z.string().regex(/^edge_[A-Za-z0-9_-]+$/, '关系 ID 格式不正确')

export const activityIdSchema = z.string().regex(/^act_[A-Za-z0-9_-]+$/, '记录 ID 格式不正确')

export const difficultySchema = z.enum(['easy', 'medium', 'hard', 'boss'])
export const stageSchema = z.enum(['beginner', 'elementary', 'intermediate', 'advanced'])
export const edgeTypeSchema = z.enum(['prerequisite', 'related'])

export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(40),
  createdAt: isoDateTimeSchema,
  onboardingCompleted: z.boolean(),
  lastActiveDomainId: domainIdSchema.nullable()
})

export const domainSchema = z.object({
  id: domainIdSchema,
  title: z.string().trim().min(1).max(60),
  description: z.string().max(500),
  icon: z.string().max(40).nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, '颜色需要 #RRGGBB 格式'),
  sortOrder: z.number().int().min(0).max(1_000_000),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
})

export const skillNodeSchema = z.object({
  id: nodeIdSchema,
  domainId: domainIdSchema,
  title: z.string().trim().min(1).max(80),
  aliases: z.array(z.string().trim().min(1).max(40)).max(8),
  description: z.string().max(1000),
  icon: z.string().max(40).nullable(),
  difficulty: difficultySchema,
  xp: z.number().int().min(1).max(10_000),
  stage: stageSchema.nullable(),
  litAt: isoDateTimeSchema.nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
})

export const edgeSchema = z.object({
  id: edgeIdSchema,
  sourceNodeId: nodeIdSchema,
  targetNodeId: nodeIdSchema,
  type: edgeTypeSchema,
  note: z.string().max(300),
  createdAt: isoDateTimeSchema
})

export const activityEventSchema = z.object({
  id: activityIdSchema,
  type: z.literal('node_lit'),
  at: isoDateTimeSchema,
  localDate: localDateSchema,
  utcOffsetMinutes: z.number().int().min(-840).max(840),
  nodeId: nodeIdSchema,
  domainId: domainIdSchema,
  nodeTitleSnapshot: z.string().trim().min(1).max(80),
  xpDelta: z.number().int().min(1).max(10_000),
  idempotencyKey: z.string().min(1).max(120)
})

export const unlockedAchievementSchema = z.object({
  definitionId: z.string().min(1).max(80),
  unlockedAt: isoDateTimeSchema,
  meta: z
    .object({
      domainId: domainIdSchema.optional()
    })
    .optional()
})

export const dataFileSchema = z.object({
  kind: z.literal('skillforge-data'),
  schemaVersion: z.literal(CURRENT_DATA_SCHEMA_VERSION),
  revision: z.number().int().min(0),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  profile: profileSchema,
  domains: z.array(domainSchema).max(200),
  nodes: z.array(skillNodeSchema).max(5000),
  edges: z.array(edgeSchema).max(30_000),
  activity: z.array(activityEventSchema).max(100_000),
  achievements: z.object({
    unlocked: z.array(unlockedAchievementSchema).max(1000)
  })
})

export const sampleDomainSchema = domainSchema.omit({ createdAt: true, updatedAt: true })
export const sampleNodeSchema = skillNodeSchema.omit({
  createdAt: true,
  updatedAt: true,
  litAt: true
})
export const sampleEdgeSchema = edgeSchema.omit({ createdAt: true })

export const sampleLibrarySchema = z.object({
  schemaVersion: z.literal(1),
  domains: z.array(sampleDomainSchema).max(100),
  nodes: z.array(sampleNodeSchema).max(3000),
  edges: z.array(sampleEdgeSchema).max(20_000)
})

export type DomainId = z.infer<typeof domainIdSchema>
export type NodeId = z.infer<typeof nodeIdSchema>
export type EdgeId = z.infer<typeof edgeIdSchema>
export type ActivityId = z.infer<typeof activityIdSchema>
export type Difficulty = z.infer<typeof difficultySchema>
export type Stage = z.infer<typeof stageSchema>
export type EdgeType = z.infer<typeof edgeTypeSchema>
export type Domain = z.infer<typeof domainSchema>
export type SkillNode = z.infer<typeof skillNodeSchema>
export type Edge = z.infer<typeof edgeSchema>
export type ActivityEvent = z.infer<typeof activityEventSchema>
export type UnlockedAchievement = z.infer<typeof unlockedAchievementSchema>
export type DataFile = z.infer<typeof dataFileSchema>
export type SampleLibrary = z.infer<typeof sampleLibrarySchema>
export type Profile = z.infer<typeof profileSchema>

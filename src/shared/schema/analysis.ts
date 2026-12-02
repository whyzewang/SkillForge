import { z } from 'zod'
import {
  difficultySchema,
  domainIdSchema,
  nodeIdSchema,
  stageSchema
} from './data'

export const DOMAIN_PLAN_MIN_NODES = 8
export const DOMAIN_PLAN_MAX_NODES = 24
export const DOMAIN_PLAN_TARGET_MIN = 12
export const DOMAIN_PLAN_TARGET_MAX = 16
export const DOMAIN_PLAN_MAX_EDGES = 30
export const DOMAIN_PLAN_MIN_OUTPUT_TOKENS = 4000
export const ANALYSIS_MIN_OUTPUT_TOKENS = 4000

export const learningInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('text'),
    text: z.string().trim().min(1).max(1000)
  })
])

export type LearningInput = z.infer<typeof learningInputSchema>

export function learningInputText(input: LearningInput): string {
  return input.text
}

export const analysisIdSchema = z
  .string()
  .regex(/^(ana|draft)_[A-Za-z0-9_-]{1,80}$/, '分析 ID 格式不正确')

export const actionIdSchema = z
  .string()
  .regex(/^act_[A-Za-z0-9_-]{1,80}$/, '动作 ID 格式不正确')

export const tempNodeIdSchema = z
  .string()
  .regex(/^tmp_node_[A-Za-z0-9_-]{1,40}$/, '临时节点 ID 格式不正确')

export const tempEdgeIdSchema = z
  .string()
  .regex(/^tmp_edge_[A-Za-z0-9_-]{1,40}$/, '临时关系 ID 格式不正确')

export const nodeDraftSchema = z.object({
  title: z.string().trim().min(1).max(80),
  aliases: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  description: z.string().trim().max(1000).default(''),
  icon: z.string().max(40).nullable().default(null),
  difficulty: difficultySchema.default('medium'),
  xp: z.number().int().min(1).max(10_000).nullable().default(null),
  stage: stageSchema.nullable().default(null)
})

export const nodeLinkSchema = z.object({
  nodeId: nodeIdSchema,
  type: z.enum(['prerequisite', 'related']),
  direction: z.enum(['in', 'out'])
})

export const domainDraftSchema = z.object({
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(500).default(''),
  icon: z.string().max(40).nullable().default(null),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#D89B3C')
})

export const tempNodeDraftSchema = nodeDraftSchema.extend({
  tempId: tempNodeIdSchema
})

export const tempEdgeDraftSchema = z.object({
  tempId: tempEdgeIdSchema,
  sourceTempId: tempNodeIdSchema,
  targetTempId: tempNodeIdSchema,
  type: z.enum(['prerequisite', 'related']),
  note: z.string().max(160).default('')
})

export const lightExistingActionSchema = z.object({
  actionId: actionIdSchema,
  type: z.literal('light_existing'),
  nodeId: nodeIdSchema,
  confidence: z.number().min(0).max(1).default(0.5),
  reason: z.string().max(300).default('')
})

export const createNodeActionSchema = z.object({
  actionId: actionIdSchema,
  type: z.literal('create_node'),
  domainId: domainIdSchema,
  node: nodeDraftSchema,
  links: z.array(nodeLinkSchema).max(5).default([]),
  lightAfterCreate: z.boolean().default(true),
  confidence: z.number().min(0).max(1).default(0.5),
  reason: z.string().max(300).default('')
})

export const createDomainActionSchema = z.object({
  actionId: actionIdSchema,
  type: z.literal('create_domain'),
  domain: domainDraftSchema,
  nodes: z
    .array(tempNodeDraftSchema)
    .min(DOMAIN_PLAN_MIN_NODES)
    .max(DOMAIN_PLAN_MAX_NODES),
  edges: z.array(tempEdgeDraftSchema).max(DOMAIN_PLAN_MAX_EDGES).default([]),
  confidence: z.number().min(0).max(1).default(0.5),
  reason: z.string().max(300).default('')
})

export const proposalActionSchema = z.discriminatedUnion('type', [
  lightExistingActionSchema,
  createNodeActionSchema,
  createDomainActionSchema
])

export type NodeDraft = z.infer<typeof nodeDraftSchema>
export type NodeLink = z.infer<typeof nodeLinkSchema>
export type DomainDraft = z.infer<typeof domainDraftSchema>
export type TempNodeDraft = z.infer<typeof tempNodeDraftSchema>
export type TempEdgeDraft = z.infer<typeof tempEdgeDraftSchema>
export type LightExistingAction = z.infer<typeof lightExistingActionSchema>
export type CreateNodeAction = z.infer<typeof createNodeActionSchema>
export type CreateDomainAction = z.infer<typeof createDomainActionSchema>
export type ProposalAction = z.infer<typeof proposalActionSchema>

export interface AnalysisResult {
  analysisId: string
  source: 'ai' | 'local'
  summary: string
  concepts: string[]
  advice: string
  actions: ProposalAction[]
  aiError?: string
  elapsedMs: number
}

export interface NodeDraftResult {
  source: 'ai' | 'local'
  draft: NodeDraft
  links: NodeLink[]
  aiError?: string
}

export interface DomainPlanResult {
  domain: DomainDraft
  nodes: TempNodeDraft[]
  edges: TempEdgeDraft[]
}

export const analysisRequestSchema = z.object({
  input: learningInputSchema
})

export const nodeDraftRequestSchema = z.object({
  input: learningInputSchema,
  domainId: domainIdSchema.nullable().optional(),
  titleHint: z.string().trim().max(80).optional()
})

export const domainPlanRequestSchema = z.object({
  input: learningInputSchema
})

export const proposalApplyInputSchema = z.object({
  analysisId: analysisIdSchema,
  action: proposalActionSchema
})

export type AnalysisRequestInput = z.infer<typeof analysisRequestSchema>
export type NodeDraftRequestInput = z.infer<typeof nodeDraftRequestSchema>
export type DomainPlanRequestInput = z.infer<typeof domainPlanRequestSchema>
export type ProposalApplyInput = z.infer<typeof proposalApplyInputSchema>

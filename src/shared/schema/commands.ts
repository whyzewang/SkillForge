import { z } from 'zod'
import {
  difficultySchema,
  domainIdSchema,
  edgeIdSchema,
  edgeTypeSchema,
  nodeIdSchema,
  stageSchema
} from './data'

const titleSchema = z.string().trim().min(1).max(80)
const descriptionSchema = z.string().max(1000)
const iconSchema = z.string().max(40).nullable()
const aliasesSchema = z.array(z.string().trim().min(1).max(40)).max(8)
const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const domainCreateInputSchema = z.object({
  title: z.string().trim().min(1).max(60),
  description: z.string().max(500).default(''),
  icon: iconSchema.default(null),
  color: colorSchema.default('#D89B3C'),
  sortOrder: z.number().int().min(0).max(1_000_000).optional()
})

export const domainUpdateInputSchema = z.object({
  id: domainIdSchema,
  title: z.string().trim().min(1).max(60),
  description: z.string().max(500),
  icon: iconSchema,
  color: colorSchema
})

export const nodeCreateInputSchema = z.object({
  domainId: domainIdSchema,
  title: titleSchema,
  aliases: aliasesSchema.default([]),
  description: descriptionSchema.default(''),
  icon: iconSchema.default(null),
  difficulty: difficultySchema,
  xp: z.number().int().min(1).max(10_000).optional(),
  stage: stageSchema.nullable().default(null)
})

export const nodeUpdateInputSchema = z.object({
  id: nodeIdSchema,
  title: titleSchema,
  aliases: aliasesSchema,
  description: descriptionSchema,
  icon: iconSchema,
  difficulty: difficultySchema,
  xp: z.number().int().min(1).max(10_000),
  stage: stageSchema.nullable()
})

export const edgeCreateInputSchema = z.object({
  sourceNodeId: nodeIdSchema,
  targetNodeId: nodeIdSchema,
  type: edgeTypeSchema,
  note: z.string().max(300).default('')
})

export const edgeUpdateInputSchema = z.object({
  id: edgeIdSchema,
  sourceNodeId: nodeIdSchema,
  targetNodeId: nodeIdSchema,
  type: edgeTypeSchema,
  note: z.string().max(300)
})

export const idInputSchema = z.object({ id: z.string().min(1).max(120) })

export const lightConfirmInputSchema = z.object({ nodeId: nodeIdSchema })

export const matchInputSchema = z.object({
  utterance: z.string().trim().min(1).max(500)
})

export const suggestInputSchema = z.object({ nodeId: nodeIdSchema })

export const profileUpdateInputSchema = z.object({
  displayName: z.string().trim().min(1).max(40)
})

export const importApplyInputSchema = z.object({ token: z.string().min(1).max(200) })

export type DomainCreateInput = z.infer<typeof domainCreateInputSchema>
export type DomainUpdateInput = z.infer<typeof domainUpdateInputSchema>
export type NodeCreateInput = z.infer<typeof nodeCreateInputSchema>
export type NodeUpdateInput = z.infer<typeof nodeUpdateInputSchema>
export type EdgeCreateInput = z.infer<typeof edgeCreateInputSchema>
export type EdgeUpdateInput = z.infer<typeof edgeUpdateInputSchema>

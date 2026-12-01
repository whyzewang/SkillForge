import type { GameConfig } from './config'
import type {
  ActivityEvent,
  DataFile,
  Difficulty,
  DomainId,
  EdgeId,
  NodeId,
  Stage,
  UnlockedAchievement
} from './data'
import type { PublicSettings, SettingsUpdateInput } from './settings'
import type {
  AnalysisRequestInput,
  AnalysisResult,
  DomainPlanRequestInput,
  DomainPlanResult,
  NodeDraftRequestInput,
  NodeDraftResult,
  ProposalApplyInput
} from './analysis'
import type {
  DomainCreateInput,
  DomainUpdateInput,
  EdgeCreateInput,
  EdgeUpdateInput,
  NodeCreateInput,
  NodeUpdateInput
} from './commands'
import type { LocalMatchResult, MatchCandidate } from '../matching/localMatcher'
import type { StudySuggestion } from '../suggestions/localSuggestions'

export interface ApiError {
  code: string
  message: string
  fieldErrors?: Record<string, string>
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError }

export interface LightUpResult {
  state: DataFile
  alreadyApplied: boolean
  event: ActivityEvent | null
  xpAwarded: number
  totalXp: number
  levelBefore: number
  levelAfter: number
  streakBefore: number
  streakAfter: number
  domainCleared: boolean
  clearedDomainId: DomainId | null
  newlyUnlockedAchievements: UnlockedAchievement[]
}

export interface AiCreateSuggestion {
  title: string
  domainId: DomainId | null
  difficulty: Difficulty
  stage: Stage | null
  reason: string
}

export interface AiMatchResult {
  source: 'ai'
  candidates: MatchCandidate[]
  createNew: AiCreateSuggestion | null
  elapsedMs: number
}

export interface ProposalApplyResult {
  state: DataFile
  alreadyApplied: boolean
  createdDomainIds: DomainId[]
  createdNodeIds: NodeId[]
  createdEdgeIds: EdgeId[]
  lightUp: LightUpResult | null
}

export interface BootstrapData {
  state: DataFile | null
  status: 'ok' | 'recovered' | 'corrupt'
  dataPath: string
  appVersion: string
  config: GameConfig
  settings: PublicSettings
  error?: string
}

export interface ExportResult {
  canceled: boolean
  filePath?: string
}

export interface ImportSummary {
  domains: number
  nodes: number
  litNodes: number
  activity: number
  achievements: number
}

export type ImportInspection =
  | { canceled: true }
  | {
      canceled: false
      token: string
      fileName: string
      schemaVersion: number
      summary: ImportSummary
      warnings: string[]
    }

export const CHANNELS = {
  bootstrap: 'app:bootstrap',
  domainCreate: 'domain:create',
  domainUpdate: 'domain:update',
  domainDelete: 'domain:delete',
  nodeCreate: 'node:create',
  nodeUpdate: 'node:update',
  nodeDelete: 'node:delete',
  edgeCreate: 'edge:create',
  edgeUpdate: 'edge:update',
  edgeDelete: 'edge:delete',
  profileUpdate: 'profile:update',
  onboardingComplete: 'onboarding:complete',
  lightConfirm: 'light:confirm',
  matchLocal: 'match:local',
  matchAi: 'match:ai',
  suggestionsLocal: 'suggestions:local',
  suggestionsAi: 'suggestions:ai',
  analyzeLearning: 'analysis:run',
  applyProposal: 'analysis:apply',
  aiDraftNode: 'ai:draft-node',
  aiPlanDomain: 'ai:plan-domain',
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  aiTestConnection: 'ai:test-connection',
  dataExport: 'data:export',
  dataInspectImport: 'data:inspect-import',
  dataApplyImport: 'data:apply-import',
  dataReset: 'data:reset',
  dataOpenFolder: 'data:open-folder',
  loadSample: 'library:load-sample'
} as const

export interface SkillForgeBridge {
  bootstrap(): Promise<ApiResult<BootstrapData>>

  domainCreate(input: DomainCreateInput): Promise<ApiResult<DataFile>>
  domainUpdate(input: DomainUpdateInput): Promise<ApiResult<DataFile>>
  domainDelete(input: { id: string }): Promise<ApiResult<DataFile>>

  nodeCreate(input: NodeCreateInput): Promise<ApiResult<DataFile>>
  nodeUpdate(input: NodeUpdateInput): Promise<ApiResult<DataFile>>
  nodeDelete(input: { id: string }): Promise<ApiResult<DataFile>>

  edgeCreate(input: EdgeCreateInput): Promise<ApiResult<DataFile>>
  edgeUpdate(input: EdgeUpdateInput): Promise<ApiResult<DataFile>>
  edgeDelete(input: { id: string }): Promise<ApiResult<DataFile>>

  profileUpdate(input: { displayName: string }): Promise<ApiResult<DataFile>>
  onboardingComplete(): Promise<ApiResult<DataFile>>

  lightConfirm(input: { nodeId: string }): Promise<ApiResult<LightUpResult>>
  matchLocal(input: { utterance: string }): Promise<ApiResult<LocalMatchResult>>
  matchAi(input: { utterance: string }): Promise<ApiResult<AiMatchResult>>
  suggestionsLocal(input: { nodeId: string }): Promise<ApiResult<StudySuggestion>>
  suggestionsAi(input: { nodeId: string }): Promise<ApiResult<StudySuggestion>>

  analyzeLearning(input: AnalysisRequestInput): Promise<ApiResult<AnalysisResult>>
  applyProposal(input: ProposalApplyInput): Promise<ApiResult<ProposalApplyResult>>
  aiDraftNode(input: NodeDraftRequestInput): Promise<ApiResult<NodeDraftResult>>
  aiPlanDomain(input: DomainPlanRequestInput): Promise<ApiResult<DomainPlanResult>>

  settingsGet(): Promise<ApiResult<PublicSettings>>
  settingsUpdate(input: SettingsUpdateInput): Promise<ApiResult<PublicSettings>>
  aiTestConnection(): Promise<ApiResult<{ message: string }>>

  dataExport(): Promise<ApiResult<ExportResult>>
  dataInspectImport(): Promise<ApiResult<ImportInspection>>
  dataApplyImport(input: { token: string }): Promise<ApiResult<DataFile>>
  dataReset(): Promise<ApiResult<DataFile>>
  dataOpenFolder(): Promise<ApiResult<null>>
  loadSample(): Promise<ApiResult<DataFile>>
}

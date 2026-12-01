import { dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import type { GameConfig } from '@shared/schema/config'
import type { DataFile, SampleLibrary } from '@shared/schema/data'
import type { BootstrapData, ApiError } from '@shared/schema/ipc'
import { CHANNELS } from '@shared/schema/ipc'
import type { PublicSettings } from '@shared/schema/settings'
import {
  domainCreateInputSchema,
  domainUpdateInputSchema,
  edgeCreateInputSchema,
  edgeUpdateInputSchema,
  idInputSchema,
  importApplyInputSchema,
  lightConfirmInputSchema,
  matchInputSchema,
  nodeCreateInputSchema,
  nodeUpdateInputSchema,
  profileUpdateInputSchema,
  suggestInputSchema
} from '@shared/schema/commands'
import { settingsUpdateInputSchema } from '@shared/schema/settings'
import {
  analysisRequestSchema,
  domainPlanRequestSchema,
  nodeDraftRequestSchema,
  proposalApplyInputSchema
} from '@shared/schema/analysis'
import {
  applySampleLibrary,
  completeOnboarding,
  createDomain,
  createEdge,
  createNode,
  deleteDomain,
  deleteEdge,
  deleteNode,
  updateDomain,
  updateEdge,
  updateNode,
  updateProfile
} from '@shared/domain/commands'
import { DomainError } from '@shared/domain/errors'
import { applyLightUp } from '@shared/domain/lightUp'
import { localMatch } from '@shared/matching/localMatcher'
import { localSuggestions } from '@shared/suggestions/localSuggestions'
import { dataDir, dataFilePath } from './paths'
import type { DataStore } from './storage/dataStore'
import type { SettingsStore } from './storage/settingsStore'
import type { ExportImportService } from './services/exportImport'
import { AiError, chatCompletion, requireApiKey } from './services/aiClient'
import { aiMatch } from './services/aiMatch'
import { aiSuggestions } from './services/aiSuggestions'
import { aiDraftNode, aiPlanDomain, analyzeLearning } from './services/aiAnalysis'
import type { ProposalApplyService } from './services/proposalApply'
import { loadSampleLibrary } from './services/sampleLibrary'
import { applyThemeToWindow, getMainWindow } from './window'

export interface IpcDeps {
  store: DataStore
  settings: SettingsStore
  config: GameConfig
  exportImport: ExportImportService
  proposalApply: ProposalApplyService
  appVersion: string
}

function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value)
  if (result.success) return result.data

  const fieldErrors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || '_'
    if (!fieldErrors[key]) fieldErrors[key] = issue.message
  }
  throw new DomainError('INVALID_INPUT', '输入内容不合法。', fieldErrors)
}

function toApiError(error: unknown): ApiError {
  if (error instanceof DomainError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {})
    }
  }
  if (error instanceof AiError) {
    return { code: error.code, message: error.message }
  }
  console.error('[SkillForge] IPC error:', error)
  return { code: 'INTERNAL', message: '操作失败，请重试。' }
}

function handle(
  channel: string,
  fn: (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown> | unknown
): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return { ok: true, data: await fn(event, ...args) }
    } catch (error) {
      return { ok: false, error: toApiError(error) }
    }
  })
}

export function registerIpcHandlers(deps: IpcDeps): void {
  const { store, settings, config } = deps

  const applyCommand = async (fn: (state: DataFile, now: Date) => DataFile) => {
    const result = await store.mutate((state, now) => {
      const next = fn(state, now)
      return { next, result: next }
    })
    return result.state
  }

  handle(CHANNELS.bootstrap, () => {
    const snapshot = store.getSnapshot()
    const payload: BootstrapData = {
      state: snapshot.state,
      status: snapshot.status,
      dataPath: dataFilePath(),
      appVersion: deps.appVersion,
      config,
      settings: settings.getPublic(),
      ...(snapshot.error ? { error: snapshot.error } : {})
    }
    return payload
  })

  handle(CHANNELS.domainCreate, (_event, raw) => {
    const input = parseInput(domainCreateInputSchema, raw)
    return applyCommand((state, now) => createDomain(state, input, now))
  })

  handle(CHANNELS.domainUpdate, (_event, raw) => {
    const input = parseInput(domainUpdateInputSchema, raw)
    return applyCommand((state, now) => updateDomain(state, input, now))
  })

  handle(CHANNELS.domainDelete, (_event, raw) => {
    const input = parseInput(idInputSchema, raw)
    return applyCommand((state, now) => deleteDomain(state, input.id, now))
  })

  handle(CHANNELS.nodeCreate, (_event, raw) => {
    const input = parseInput(nodeCreateInputSchema, raw)
    return applyCommand((state, now) => createNode(state, input, config, now))
  })

  handle(CHANNELS.nodeUpdate, (_event, raw) => {
    const input = parseInput(nodeUpdateInputSchema, raw)
    return applyCommand((state, now) => updateNode(state, input, now))
  })

  handle(CHANNELS.nodeDelete, (_event, raw) => {
    const input = parseInput(idInputSchema, raw)
    return applyCommand((state, now) => deleteNode(state, input.id, now))
  })

  handle(CHANNELS.edgeCreate, (_event, raw) => {
    const input = parseInput(edgeCreateInputSchema, raw)
    return applyCommand((state, now) => createEdge(state, input, now))
  })

  handle(CHANNELS.edgeUpdate, (_event, raw) => {
    const input = parseInput(edgeUpdateInputSchema, raw)
    return applyCommand((state, now) => updateEdge(state, input, now))
  })

  handle(CHANNELS.edgeDelete, (_event, raw) => {
    const input = parseInput(idInputSchema, raw)
    return applyCommand((state, now) => deleteEdge(state, input.id, now))
  })

  handle(CHANNELS.profileUpdate, (_event, raw) => {
    const input = parseInput(profileUpdateInputSchema, raw)
    return applyCommand((state, now) => updateProfile(state, input.displayName, now))
  })

  handle(CHANNELS.onboardingComplete, () =>
    applyCommand((state, now) => completeOnboarding(state, now))
  )

  handle(CHANNELS.lightConfirm, async (_event, raw) => {
    const input = parseInput(lightConfirmInputSchema, raw)
    const { state, result } = await store.mutate((current, now) => {
      const transition = applyLightUp({
        state: current,
        nodeId: input.nodeId,
        now,
        config
      })
      return { next: transition.state, result: transition }
    })
    return { ...result, state }
  })

  handle(CHANNELS.matchLocal, (_event, raw) => {
    const input = parseInput(matchInputSchema, raw)
    return localMatch(input.utterance, store.getState(), config.matching)
  })

  handle(CHANNELS.matchAi, async (_event, raw) => {
    const input = parseInput(matchInputSchema, raw)
    const currentSettings = settings.get()
    if (!currentSettings.ai.enabled) {
      throw new AiError('AI_DISABLED', 'AI 未启用，当前使用本地匹配。')
    }
    const apiKey = requireApiKey(currentSettings.ai, settings.getApiKey())
    return aiMatch({
      utterance: input.utterance,
      state: store.getState(),
      config,
      settings: currentSettings.ai,
      apiKey
    })
  })

  handle(CHANNELS.suggestionsLocal, (_event, raw) => {
    const input = parseInput(suggestInputSchema, raw)
    return localSuggestions(store.getState(), input.nodeId)
  })

  handle(CHANNELS.suggestionsAi, async (_event, raw) => {
    const input = parseInput(suggestInputSchema, raw)
    const currentSettings = settings.get()
    if (!currentSettings.ai.enabled) {
      throw new AiError('AI_DISABLED', 'AI 未启用，当前使用本地建议。')
    }
    const apiKey = requireApiKey(currentSettings.ai, settings.getApiKey())
    return aiSuggestions({
      nodeId: input.nodeId,
      state: store.getState(),
      settings: currentSettings.ai,
      apiKey
    })
  })

  handle(CHANNELS.analyzeLearning, async (_event, raw) => {
    const input = parseInput(analysisRequestSchema, raw)
    const currentSettings = settings.get().ai
    return analyzeLearning({
      input: input.input,
      state: store.getState(),
      config,
      settings: currentSettings,
      apiKey: settings.getApiKey()
    })
  })

  handle(CHANNELS.applyProposal, async (_event, raw) => {
    const input = parseInput(proposalApplyInputSchema, raw)
    return deps.proposalApply.apply(input.analysisId, input.action)
  })

  handle(CHANNELS.aiDraftNode, async (_event, raw) => {
    const input = parseInput(nodeDraftRequestSchema, raw)
    return aiDraftNode({
      input: input.input,
      state: store.getState(),
      settings: settings.get().ai,
      apiKey: settings.getApiKey(),
      domainId: input.domainId ?? null,
      titleHint: input.titleHint
    })
  })

  handle(CHANNELS.aiPlanDomain, async (_event, raw) => {
    const input = parseInput(domainPlanRequestSchema, raw)
    return aiPlanDomain({
      input: input.input,
      state: store.getState(),
      settings: settings.get().ai,
      apiKey: settings.getApiKey()
    })
  })

  handle(CHANNELS.settingsGet, (): PublicSettings => settings.getPublic())

  handle(CHANNELS.settingsUpdate, async (_event, raw) => {
    const input = parseInput(settingsUpdateInputSchema, raw)
    const next = await settings.update(input)
    applyThemeToWindow(next.ui.theme)
    return next
  })

  handle(CHANNELS.aiTestConnection, async () => {
    const currentSettings = settings.get().ai
    const apiKey = requireApiKey(currentSettings, settings.getApiKey())
    const reply = await chatCompletion({
      settings: currentSettings,
      apiKey,
      maxTokens: 50,
      messages: [
        { role: 'system', content: 'You reply with JSON only.' },
        { role: 'user', content: '只输出 JSON：{"ok":true}' }
      ]
    })
    return { message: `连接成功：${reply.trim().slice(0, 80)}` }
  })

  handle(CHANNELS.dataExport, () => deps.exportImport.exportData(getMainWindow()))

  handle(CHANNELS.dataInspectImport, () => deps.exportImport.inspectImport(getMainWindow()))

  handle(CHANNELS.dataApplyImport, async (_event, raw) => {
    const input = parseInput(importApplyInputSchema, raw)
    const state = await deps.exportImport.applyImport(input.token)
    deps.proposalApply.clear()
    return state
  })

  handle(CHANNELS.dataReset, async () => {
    const state = await store.reset()
    deps.proposalApply.clear()
    return state
  })

  handle(CHANNELS.dataOpenFolder, async () => {
    const message = await shell.openPath(dataDir())
    if (message) {
      throw new DomainError('OPEN_FOLDER_FAILED', `无法打开数据文件夹：${message}`)
    }
    return null
  })

  handle(CHANNELS.loadSample, async () => {
    let sample: SampleLibrary
    try {
      sample = await loadSampleLibrary()
    } catch (error) {
      throw new DomainError(
        'SAMPLE_LIBRARY_INVALID',
        error instanceof Error ? error.message : '示例技能库无法读取。'
      )
    }

    const result = await store.mutate((state, now) => {
      const next = applySampleLibrary(state, sample, now)
      return { next, result: next }
    })
    return result.state
  })
}

/** Kept for potential future use from the renderer. */
export function showErrorBox(title: string, message: string): void {
  dialog.showErrorBox(title, message)
}

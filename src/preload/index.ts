import { contextBridge, ipcRenderer } from 'electron'
import { CHANNELS, type SkillForgeBridge } from '@shared/schema/ipc'

function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  return ipcRenderer.invoke(channel, ...args) as Promise<T>
}

const bridge: SkillForgeBridge = {
  bootstrap: () => invoke(CHANNELS.bootstrap),

  domainCreate: (input) => invoke(CHANNELS.domainCreate, input),
  domainUpdate: (input) => invoke(CHANNELS.domainUpdate, input),
  domainDelete: (input) => invoke(CHANNELS.domainDelete, input),

  nodeCreate: (input) => invoke(CHANNELS.nodeCreate, input),
  nodeUpdate: (input) => invoke(CHANNELS.nodeUpdate, input),
  nodeDelete: (input) => invoke(CHANNELS.nodeDelete, input),

  edgeCreate: (input) => invoke(CHANNELS.edgeCreate, input),
  edgeUpdate: (input) => invoke(CHANNELS.edgeUpdate, input),
  edgeDelete: (input) => invoke(CHANNELS.edgeDelete, input),

  profileUpdate: (input) => invoke(CHANNELS.profileUpdate, input),
  onboardingComplete: () => invoke(CHANNELS.onboardingComplete),

  lightConfirm: (input) => invoke(CHANNELS.lightConfirm, input),
  matchLocal: (input) => invoke(CHANNELS.matchLocal, input),
  matchAi: (input) => invoke(CHANNELS.matchAi, input),
  suggestionsLocal: (input) => invoke(CHANNELS.suggestionsLocal, input),
  suggestionsAi: (input) => invoke(CHANNELS.suggestionsAi, input),

  analyzeLearning: (input) => invoke(CHANNELS.analyzeLearning, input),
  applyProposal: (input) => invoke(CHANNELS.applyProposal, input),
  aiDraftNode: (input) => invoke(CHANNELS.aiDraftNode, input),
  aiPlanDomain: (input) => invoke(CHANNELS.aiPlanDomain, input),

  settingsGet: () => invoke(CHANNELS.settingsGet),
  settingsUpdate: (input) => invoke(CHANNELS.settingsUpdate, input),
  aiTestConnection: () => invoke(CHANNELS.aiTestConnection),

  dataExport: () => invoke(CHANNELS.dataExport),
  dataInspectImport: () => invoke(CHANNELS.dataInspectImport),
  dataApplyImport: (input) => invoke(CHANNELS.dataApplyImport, input),
  dataReset: () => invoke(CHANNELS.dataReset),
  dataOpenFolder: () => invoke(CHANNELS.dataOpenFolder),
  loadSample: () => invoke(CHANNELS.loadSample)
}

contextBridge.exposeInMainWorld('skillforge', bridge)

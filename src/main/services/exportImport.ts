import { basename } from 'node:path'
import { dialog, type BrowserWindow } from 'electron'
import { DomainError } from '@shared/domain/errors'
import type { DataFile } from '@shared/schema/data'
import type { ExportResult, ImportInspection } from '@shared/schema/ipc'
import { parseDataFile } from '@shared/domain/validateGraph'
import { dataFilePath } from '../paths'
import type { DataStore } from '../storage/dataStore'
import { readJsonFile, writeJsonAtomic } from '../storage/jsonFile'
import { migrateData } from '../storage/migrations'

interface PendingImport {
  data: DataFile
  fileName: string
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
}

function unwrapBackup(raw: unknown): unknown {
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>
    if (record.kind === 'skillforge-backup') return record.data
  }
  return raw
}

export class ExportImportService {
  private pending = new Map<string, PendingImport>()

  constructor(
    private readonly store: DataStore,
    private readonly appVersion: string
  ) {}

  async exportData(win: BrowserWindow | null): Promise<ExportResult> {
    const options = {
      title: '导出 SkillForge 数据',
      defaultPath: `skillforge-backup-${stamp()}.json`,
      filters: [{ name: 'JSON 备份', extensions: ['json'] }]
    }
    const result = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return { canceled: true }

    const envelope = {
      kind: 'skillforge-backup',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      appVersion: this.appVersion,
      data: this.store.getState()
    }
    await writeJsonAtomic(result.filePath, envelope)
    return { canceled: false, filePath: result.filePath }
  }

  async inspectImport(win: BrowserWindow | null): Promise<ImportInspection> {
    const options = {
      title: '选择 SkillForge 备份文件',
      properties: ['openFile' as const],
      filters: [{ name: 'JSON 备份', extensions: ['json'] }]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return { canceled: true }

    const filePath = result.filePaths[0]
    const raw = await readJsonFile(filePath)
    if (raw === null) {
      throw new DomainError('IMPORT_READ_FAILED', '无法读取所选文件。')
    }

    const migrated = migrateData(unwrapBackup(raw))
    if (!migrated.ok) {
      throw new DomainError('IMPORT_INVALID', migrated.error)
    }

    const parsed = parseDataFile(migrated.value)
    if (!parsed.ok) {
      throw new DomainError(
        'IMPORT_INVALID',
        `备份文件校验失败：${parsed.errors.slice(0, 5).join('；')}`
      )
    }

    this.pending.clear()
    const token = globalThis.crypto.randomUUID()
    this.pending.set(token, { data: parsed.data, fileName: basename(filePath) })

    return {
      canceled: false,
      token,
      fileName: basename(filePath),
      schemaVersion: parsed.data.schemaVersion,
      summary: {
        domains: parsed.data.domains.length,
        nodes: parsed.data.nodes.length,
        litNodes: parsed.data.nodes.filter((node) => node.litAt !== null).length,
        activity: parsed.data.activity.length,
        achievements: parsed.data.achievements.unlocked.length
      },
      warnings: parsed.data.activity.length > 0 ? ['导入后将覆盖当前全部学习记录。'] : []
    }
  }

  async applyImport(token: string): Promise<DataFile> {
    const pending = this.pending.get(token)
    if (!pending) {
      throw new DomainError('IMPORT_TOKEN_INVALID', '导入会话已过期，请重新选择文件。')
    }

    const backupPath = `${dataFilePath()}.pre-import-${stamp()}.json`
    await this.store.backupCurrentTo(backupPath)
    const state = await this.store.replace(pending.data)
    this.pending.delete(token)
    return state
  }
}

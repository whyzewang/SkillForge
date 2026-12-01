import type { DataFile } from '@shared/schema/data'
import { createInitialData } from '@shared/domain/defaults'
import { DomainError } from '@shared/domain/errors'
import { parseDataFile } from '@shared/domain/validateGraph'
import { backupFilePath, dataFilePath } from '../paths'
import {
  copyFileIfExists,
  readJsonFile,
  renameIfExists,
  writeJsonAtomic
} from './jsonFile'
import { migrateData } from './migrations'

export type DataStatus = 'ok' | 'recovered' | 'corrupt'

export interface StoreSnapshot {
  state: DataFile | null
  status: DataStatus
  error: string | null
}

function timestampForFile(): string {
  return new Date().toISOString().replace(/[:.]/g, '-')
}

function loadData(raw: unknown): { ok: true; data: DataFile } | { ok: false; reason: string } {
  const migrated = migrateData(raw)
  if (!migrated.ok) return { ok: false, reason: migrated.error }

  const parsed = parseDataFile(migrated.value)
  if (!parsed.ok) {
    return { ok: false, reason: parsed.errors.slice(0, 6).join('；') }
  }
  return { ok: true, data: parsed.data }
}

export class DataStore {
  private state: DataFile | null = null
  private status: DataStatus = 'ok'
  private error: string | null = null
  private queue: Promise<unknown> = Promise.resolve()

  async init(): Promise<void> {
    const primary = dataFilePath()
    const backup = backupFilePath()

    const raw = await readJsonFile(primary)
    if (raw !== null) {
      const loaded = loadData(raw)
      if (loaded.ok) {
        this.state = loaded.data
        return
      }

      await renameIfExists(primary, `${primary}.corrupt-${timestampForFile()}.json`)

      const rawBackup = await readJsonFile(backup)
      if (rawBackup !== null) {
        const recovered = loadData(rawBackup)
        if (recovered.ok) {
          await writeJsonAtomic(primary, recovered.data)
          this.state = recovered.data
          this.status = 'recovered'
          this.error = loaded.reason
          return
        }
      }

      this.state = null
      this.status = 'corrupt'
      this.error = loaded.reason
      return
    }

    const rawBackup = await readJsonFile(backup)
    if (rawBackup !== null) {
      const recovered = loadData(rawBackup)
      if (recovered.ok) {
        await writeJsonAtomic(primary, recovered.data)
        this.state = recovered.data
        this.status = 'recovered'
        this.error = '主数据文件缺失，已从备份恢复。'
        return
      }
    }

    const initial = createInitialData(new Date())
    await writeJsonAtomic(primary, initial)
    this.state = initial
  }

  getSnapshot(): StoreSnapshot {
    return { state: this.state, status: this.status, error: this.error }
  }

  getState(): DataFile {
    if (!this.state) {
      throw new DomainError('DATA_UNAVAILABLE', '数据不可用，请先恢复或新建数据。')
    }
    return this.state
  }

  hasState(): boolean {
    return this.state !== null
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn)
    this.queue = run.then(
      () => undefined,
      () => undefined
    )
    return run
  }

  async mutate<T>(
    fn: (state: DataFile, now: Date) => { next: DataFile; result: T }
  ): Promise<{ state: DataFile; result: T }> {
    return this.enqueue(async () => {
      const current = this.state
      if (!current) {
        throw new DomainError('DATA_UNAVAILABLE', '数据不可用，请先恢复或新建数据。')
      }

      const { next, result } = fn(current, new Date())
      if (next === current) return { state: current, result }

      const parsed = parseDataFile(next)
      if (!parsed.ok) {
        throw new DomainError(
          'DATA_INVALID',
          `数据校验失败：${parsed.errors.slice(0, 5).join('；')}`
        )
      }

      await writeJsonAtomic(backupFilePath(), current)
      await writeJsonAtomic(dataFilePath(), parsed.data)
      this.state = parsed.data
      return { state: parsed.data, result }
    })
  }

  async replace(next: DataFile): Promise<DataFile> {
    return this.enqueue(async () => {
      const parsed = parseDataFile(next)
      if (!parsed.ok) {
        throw new DomainError(
          'DATA_INVALID',
          `导入数据校验失败：${parsed.errors.slice(0, 5).join('；')}`
        )
      }
      const current = this.state
      if (current) await writeJsonAtomic(backupFilePath(), current)
      await writeJsonAtomic(dataFilePath(), parsed.data)
      this.state = parsed.data
      this.status = 'ok'
      this.error = null
      return parsed.data
    })
  }

  async backupCurrentTo(target: string): Promise<boolean> {
    return copyFileIfExists(dataFilePath(), target)
  }

  async reset(): Promise<DataFile> {
    return this.enqueue(async () => {
      const stamp = timestampForFile()
      const primary = dataFilePath()
      const backup = backupFilePath()
      await renameIfExists(primary, `${primary}.corrupt-${stamp}.json`)
      await renameIfExists(backup, `${backup}.corrupt-${stamp}.json`)

      const initial = createInitialData(new Date())
      await writeJsonAtomic(primary, initial)
      this.state = initial
      this.status = 'ok'
      this.error = null
      return initial
    })
  }
}

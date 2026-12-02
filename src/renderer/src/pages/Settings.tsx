import { useEffect, useState } from 'react'
import type { DataFile } from '@shared/schema/data'
import type { ImportInspection } from '@shared/schema/ipc'
import type { ThemeMode } from '@shared/schema/settings'
import { Check, Database, FolderOpen, Upload, Download, Sparkles } from 'lucide-react'
import { Button } from '../components/common/Button'
import { Field, Select } from '../components/common/Form'
import { AiSettingsForm } from '../features/settings/AiSettingsForm'
import { SoundSection } from '../features/settings/SoundSection'
import { ImportPreviewDialog } from '../features/data/ImportPreviewDialog'
import { bridge, errorMessage, unwrap } from '../lib/api'
import { buildSettingsUpdate } from '../lib/theme'
import { cn } from '../lib/format'
import { useAppStore } from '../stores/appStore'
import { toastError, toastSuccess } from '../stores/uiStore'

type ReduceMotion = 'system' | 'reduce' | 'full'

export function Settings(): React.JSX.Element {
  const settings = useAppStore((store) => store.settings)
  const appVersion = useAppStore((store) => store.appVersion)
  const dataPath = useAppStore((store) => store.dataPath)
  const setData = useAppStore((store) => store.setData)
  const setStatus = useAppStore((store) => store.setStatus)

  const [importOpen, setImportOpen] = useState(false)
  const [inspection, setInspection] = useState<
    Extract<ImportInspection, { canceled: false }> | null
  >(null)
  const [busy, setBusy] = useState(false)

  if (!settings) return <></>

  const exportData = async (): Promise<void> => {
    setBusy(true)
    try {
      const result = await unwrap(bridge.dataExport())
      if (!result.canceled && result.filePath) {
        toastSuccess('数据已导出', result.filePath)
      }
    } catch (error) {
      toastError('导出失败', errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const inspectImport = async (): Promise<void> => {
    setBusy(true)
    try {
      const result = await unwrap(bridge.dataInspectImport())
      if (result.canceled) return
      setInspection(result)
      setImportOpen(true)
    } catch (error) {
      toastError('无法读取备份', errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const openFolder = async (): Promise<void> => {
    try {
      await unwrap(bridge.dataOpenFolder())
    } catch (error) {
      toastError('打开失败', errorMessage(error))
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-fg">
          <Sparkles className="h-5 w-5 text-accent" />
          设置
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          AI 主导分析与手动模式可以随时切换；关闭 AI 后仍可离线使用本地匹配。
        </p>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-sm font-semibold text-fg">AI 主导</h2>
        <p className="mt-0.5 text-xs text-fg-muted">
          使用 OpenAI 兼容接口分析学习记录、匹配节点、规划领域与生成学习建议。
        </p>
        <div className="mt-4">
          <AiSettingsForm />
        </div>
      </section>

      <ThemeSection />

      <SoundSection />

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
          <Database className="h-4 w-4 text-info" />
          数据
        </h2>
        <p className="mt-0.5 text-xs text-fg-muted">
          所有学习数据保存在本机 JSON 文件中，可随时导出或导入。
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface-inset px-3 py-2">
          <code className="min-w-0 flex-1 truncate text-[11px] text-fg-secondary">{dataPath}</code>
          <Button variant="ghost" size="sm" onClick={() => void openFolder()}>
            <FolderOpen className="h-3.5 w-3.5" />
            打开文件夹
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void exportData()} disabled={busy}>
            <Download className="h-4 w-4" />
            导出数据
          </Button>
          <Button onClick={() => void inspectImport()} disabled={busy}>
            <Upload className="h-4 w-4" />
            导入数据
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-sm font-semibold text-fg">关于</h2>
        <div className="mt-2 space-y-1 text-xs leading-6 text-fg-muted">
          <p>SkillForge v{appVersion || '—'} · 本地优先的开源技能点亮工具</p>
          <p>数据只保存在本机；没有账号、没有云同步。</p>
          <p className="flex items-center gap-1 text-fg-subtle">
            <Check className="h-3.5 w-3.5 text-success" />
            所有修改都会立即写入本地文件，并保留上一份备份
          </p>
        </div>
      </section>

      <ImportPreviewDialog
        inspection={inspection}
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={(next: DataFile) => {
          setData(next)
          setStatus('ok')
        }}
      />
    </div>
  )
}

function ThemeSection(): React.JSX.Element {
  const settings = useAppStore((store) => store.settings)
  const setSettings = useAppStore((store) => store.setSettings)
  const [pending, setPending] = useState(false)
  const [reduceMotion, setReduceMotion] = useState<ReduceMotion>('system')

  useEffect(() => {
    if (settings) setReduceMotion(settings.ui.reduceMotion)
  }, [settings?.ui.reduceMotion])

  if (!settings) return <></>

  const save = async (patch: { theme?: ThemeMode; reduceMotion?: ReduceMotion }): Promise<void> => {
    setPending(true)
    try {
      const next = await unwrap(
        bridge.settingsUpdate(buildSettingsUpdate(settings, patch))
      )
      setSettings(next)
    } catch (error) {
      toastError('保存外观设置失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  const options: Array<{ value: ThemeMode; label: string }> = [
    { value: 'system', label: '跟随系统' },
    { value: 'light', label: '浅色' },
    { value: 'dark', label: '深色' }
  ]

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-sm font-semibold text-fg">外观</h2>
      <p className="mt-0.5 text-xs text-fg-muted">日间与夜间模式即时生效。</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium text-fg-secondary">主题</p>
          <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface-inset p-1">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={pending}
                onClick={() => void save({ theme: option.value })}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs transition',
                  settings.ui.theme === option.value
                    ? 'bg-accent text-accent-ink'
                    : 'text-fg-muted hover:bg-surface-hover hover:text-fg'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="动效">
          <Select
            value={reduceMotion}
            disabled={pending}
            onChange={(event) => {
              const value = event.target.value as ReduceMotion
              setReduceMotion(value)
              void save({ reduceMotion: value })
            }}
          >
            <option value="system">跟随系统</option>
            <option value="reduce">减少动效</option>
            <option value="full">完整动效</option>
          </Select>
        </Field>
      </div>
    </section>
  )
}

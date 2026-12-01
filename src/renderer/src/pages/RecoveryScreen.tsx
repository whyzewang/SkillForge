import { useState } from 'react'
import type { DataFile } from '@shared/schema/data'
import type { ImportInspection } from '@shared/schema/ipc'
import { AlertTriangle, FolderOpen, RotateCcw, Upload } from 'lucide-react'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { ImportPreviewDialog } from '../features/data/ImportPreviewDialog'
import { bridge, errorMessage, unwrap } from '../lib/api'
import { useAppStore } from '../stores/appStore'
import { toastError, toastSuccess } from '../stores/uiStore'

export function RecoveryScreen(): React.JSX.Element {
  const bootError = useAppStore((store) => store.bootError)
  const dataPath = useAppStore((store) => store.dataPath)
  const setData = useAppStore((store) => store.setData)
  const setStatus = useAppStore((store) => store.setStatus)

  const [confirmReset, setConfirmReset] = useState(false)
  const [pending, setPending] = useState(false)
  const [busy, setBusy] = useState(false)
  const [inspection, setInspection] = useState<
    Extract<ImportInspection, { canceled: false }> | null
  >(null)
  const [importOpen, setImportOpen] = useState(false)

  const openFolder = async (): Promise<void> => {
    try {
      await unwrap(bridge.dataOpenFolder())
    } catch (error) {
      toastError('打开失败', errorMessage(error))
    }
  }

  const reset = async (): Promise<void> => {
    setPending(true)
    try {
      const next = await unwrap(bridge.dataReset())
      setData(next)
      setStatus('ok')
      setConfirmReset(false)
      toastSuccess('已新建空数据', '损坏的文件仍保留在数据目录中。')
    } catch (error) {
      toastError('操作失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  const startImport = async (): Promise<void> => {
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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-y-auto bg-canvas px-6 py-10">
      <div className="sf-ambient-recovery pointer-events-none absolute inset-0" />

      <div className="relative w-full max-w-xl rounded-3xl border border-danger-line bg-surface p-7 shadow-2xl">
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-danger-line bg-danger-soft text-danger">
          <AlertTriangle className="h-5 w-5" />
        </div>

        <h1 className="text-xl font-semibold text-fg">数据文件需要恢复</h1>
        <p className="mt-2 text-sm leading-6 text-fg-secondary">
          应用无法读取主数据文件，也没有找到可用的备份。为了避免覆盖数据，应用没有自动新建空文件。
        </p>

        {bootError ? (
          <p className="mt-3 rounded-xl border border-line bg-surface-inset px-3 py-2 text-[11px] leading-5 text-fg-muted">
            {bootError}
          </p>
        ) : null}

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface-inset px-3 py-2">
          <code className="min-w-0 flex-1 truncate text-[11px] text-fg-secondary">{dataPath}</code>
          <Button variant="ghost" size="sm" onClick={() => void openFolder()}>
            <FolderOpen className="h-3.5 w-3.5" />
            打开
          </Button>
        </div>

        <div className="mt-6 space-y-2.5">
          <Button className="w-full" onClick={() => void startImport()} disabled={busy}>
            <Upload className="h-4 w-4" />
            {busy ? '读取中…' : '导入备份恢复'}
          </Button>
          <Button
            className="w-full"
            variant="ghost"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw className="h-4 w-4" />
            新建空数据（损坏文件会保留）
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="新建空数据？"
        description="当前损坏的数据文件会被重命名保留在数据目录中，不会直接删除。之后你可以从备份导入。"
        confirmLabel="新建空数据"
        danger
        pending={pending}
        onConfirm={reset}
      />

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

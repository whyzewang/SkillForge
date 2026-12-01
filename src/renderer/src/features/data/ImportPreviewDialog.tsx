import { useState } from 'react'
import type { DataFile } from '@shared/schema/data'
import type { ImportInspection } from '@shared/schema/ipc'
import { AlertTriangle, Database, FileJson } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { bridge, errorMessage, unwrap } from '../../lib/api'
import { toastError, toastSuccess } from '../../stores/uiStore'

export function ImportPreviewDialog({
  inspection,
  open,
  onOpenChange,
  onImported
}: {
  inspection: Extract<ImportInspection, { canceled: false }> | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: (state: DataFile) => void
}): React.JSX.Element {
  const [pending, setPending] = useState(false)

  if (!inspection) return <></>

  const apply = async (): Promise<void> => {
    setPending(true)
    try {
      const next = await unwrap(bridge.dataApplyImport({ token: inspection.token }))
      onImported(next)
      toastSuccess('数据导入成功', inspection.fileName)
      onOpenChange(false)
    } catch (error) {
      toastError('导入失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  const items = [
    ['领域', inspection.summary.domains],
    ['节点', inspection.summary.nodes],
    ['已点亮', inspection.summary.litNodes],
    ['经验记录', inspection.summary.activity],
    ['成就', inspection.summary.achievements]
  ] as const

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="导入备份预览"
      description="导入会替换当前全部学习数据，请确认无误后再继续。"
      width="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </Button>
          <Button variant="danger" onClick={() => void apply()} disabled={pending}>
            {pending ? '导入中…' : '导入并替换'}
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-hover px-4 py-3">
        <FileJson className="h-4 w-4 text-accent" />
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-fg">{inspection.fileName}</p>
          <p className="text-[11px] text-fg-muted">
            数据版本 v{inspection.schemaVersion}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {items.map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg border border-line bg-surface px-2.5 py-2 text-center"
          >
            <p className="text-base font-semibold text-fg">{value}</p>
            <p className="text-[10px] text-fg-muted">{label}</p>
          </div>
        ))}
      </div>

      {inspection.warnings.length > 0 ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-warning-line bg-warning-soft px-3 py-2.5">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
          <div className="space-y-1">
            {inspection.warnings.map((warning) => (
              <p key={warning} className="text-[11px] leading-5 text-accent-text">
                {warning}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-fg-muted">
        <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        导入前会自动生成一份带时间戳的备份文件，放在数据目录中。
      </div>
    </Modal>
  )
}

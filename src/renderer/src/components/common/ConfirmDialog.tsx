import type { ReactNode } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = '确认',
  danger = false,
  pending = false,
  onConfirm,
  children
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmLabel?: string
  danger?: boolean
  pending?: boolean
  onConfirm: () => void | Promise<void>
  children?: ReactNode
}): React.JSX.Element {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      width="sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => void onConfirm()}
            disabled={pending}
          >
            {pending ? '处理中…' : confirmLabel}
          </Button>
        </>
      }
    >
      {children ?? <p className="text-sm text-fg-secondary">此操作无法撤销，请确认。</p>}
    </Modal>
  )
}

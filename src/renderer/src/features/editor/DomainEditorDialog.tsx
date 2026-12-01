import { useEffect, useState } from 'react'
import type { Domain } from '@shared/schema/data'
import { Button } from '../../components/common/Button'
import { Field, TextArea, TextInput } from '../../components/common/Form'
import { Modal } from '../../components/common/Modal'
import { bridge, errorMessage, isBridgeError, unwrap } from '../../lib/api'
import { cn } from '../../lib/format'
import { ICON_KEYS, iconFor } from '../../lib/icons'
import { useAppStore } from '../../stores/appStore'
import { toastError, toastSuccess } from '../../stores/uiStore'

const COLORS = [
  '#D89B3C',
  '#5B9BD5',
  '#7FB069',
  '#B07AA1',
  '#E15759',
  '#56B4E9',
  '#F28E2B',
  '#76B7B2'
]

export function DomainEditorDialog({
  open,
  onOpenChange,
  domain = null,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  domain?: Domain | null
  onCreated?: (domainId: string) => void
}): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const setData = useAppStore((store) => store.setData)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState<string | null>(null)
  const [color, setColor] = useState(COLORS[0])
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    setTitle(domain?.title ?? '')
    setDescription(domain?.description ?? '')
    setIcon(domain?.icon ?? 'book')
    setColor(domain?.color ?? COLORS[0])
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (): Promise<void> => {
    if (!title.trim()) {
      setErrors({ title: '请填写领域名称' })
      return
    }

    setPending(true)
    const beforeIds = new Set(state?.domains.map((item) => item.id) ?? [])
    try {
      if (domain) {
        const next = await unwrap(
          bridge.domainUpdate({
            id: domain.id,
            title: title.trim(),
            description: description.trim(),
            icon,
            color
          })
        )
        setData(next)
        toastSuccess('领域已更新', title.trim())
      } else {
        const next = await unwrap(
          bridge.domainCreate({
            title: title.trim(),
            description: description.trim(),
            icon,
            color
          })
        )
        const created = next.domains.find((item) => !beforeIds.has(item.id))
        setData(next)
        toastSuccess('领域已创建', title.trim())
        if (created) onCreated?.(created.id)
      }
      onOpenChange(false)
    } catch (error) {
      if (isBridgeError(error) && error.fieldErrors) setErrors(error.fieldErrors)
      toastError('保存失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={domain ? '编辑领域' : '新建领域'}
      description="领域是技能树的章节，全部节点点亮即通关。"
      width="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </Button>
          <Button variant="primary" onClick={() => void save()} disabled={pending}>
            {pending ? '保存中…' : domain ? '保存修改' : '创建领域'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="领域名称" error={errors.title}>
          <TextInput
            value={title}
            maxLength={60}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：高等数学"
            autoFocus
          />
        </Field>

        <Field label="简介">
          <TextArea
            rows={2}
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="这个领域覆盖什么内容？"
          />
        </Field>

        <div>
          <p className="mb-2 text-xs font-medium text-fg-secondary">图标</p>
          <div className="flex flex-wrap gap-2">
            {ICON_KEYS.map((key) => {
              const Icon = iconFor(key)
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIcon(key)}
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-lg border transition',
                    icon === key
                      ? 'border-accent-line bg-accent-soft text-accent-text'
                      : 'border-line bg-surface-hover text-fg-secondary hover:bg-surface-hover'
                  )}
                  aria-label={key}
                >
                  <Icon className="h-4 w-4" />
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-fg-secondary">颜色</p>
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setColor(value)}
                className={cn(
                  'h-8 w-8 rounded-lg border-2 transition',
                  color === value ? 'border-fg' : 'border-transparent'
                )}
                style={{ backgroundColor: value }}
                aria-label={`颜色 ${value}`}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              className="h-8 w-10 cursor-pointer rounded-lg border border-line bg-transparent"
              aria-label="自定义颜色"
            />
          </div>
        </div>
      </div>
    </Modal>
  )
}

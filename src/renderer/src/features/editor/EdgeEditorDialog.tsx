import { useEffect, useState } from 'react'
import type { Edge, EdgeType } from '@shared/schema/data'
import { Button } from '../../components/common/Button'
import { Field, Select, TextInput } from '../../components/common/Form'
import { Modal } from '../../components/common/Modal'
import { bridge, errorMessage, isBridgeError, unwrap } from '../../lib/api'
import { useAppStore } from '../../stores/appStore'
import { toastError, toastSuccess } from '../../stores/uiStore'

export function EdgeEditorDialog({
  open,
  onOpenChange,
  domainId,
  edge = null
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  domainId: string
  edge?: Edge | null
}): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const setData = useAppStore((store) => store.setData)

  const [sourceNodeId, setSourceNodeId] = useState('')
  const [targetNodeId, setTargetNodeId] = useState('')
  const [type, setType] = useState<EdgeType>('prerequisite')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const domainNodes = state?.nodes.filter((node) => node.domainId === domainId) ?? []

  useEffect(() => {
    if (!open) return
    setErrors({})
    setSourceNodeId(edge?.sourceNodeId ?? domainNodes[0]?.id ?? '')
    setTargetNodeId(edge?.targetNodeId ?? domainNodes[1]?.id ?? '')
    setType(edge?.type ?? 'prerequisite')
    setNote(edge?.note ?? '')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (): Promise<void> => {
    const nextErrors: Record<string, string> = {}
    if (!sourceNodeId) nextErrors.sourceNodeId = '请选择起始节点'
    if (!targetNodeId) nextErrors.targetNodeId = '请选择目标节点'
    if (sourceNodeId && sourceNodeId === targetNodeId) nextErrors.targetNodeId = '不能连接自己'
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setPending(true)
    try {
      const payload = { sourceNodeId, targetNodeId, type, note: note.trim() }
      const next = edge
        ? await unwrap(bridge.edgeUpdate({ id: edge.id, ...payload }))
        : await unwrap(bridge.edgeCreate(payload))
      setData(next)
      toastSuccess(edge ? '关系已更新' : '关系已创建')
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
      title={edge ? '编辑关系' : '新建关系'}
      description="前置关系用于规划学习顺序，必须无环；关联关系用于横向推荐。"
      width="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </Button>
          <Button variant="primary" onClick={() => void save()} disabled={pending}>
            {pending ? '保存中…' : '保存关系'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="起始节点" error={errors.sourceNodeId}>
          <Select
            value={sourceNodeId}
            onChange={(event) => setSourceNodeId(event.target.value)}
          >
            <option value="">选择节点</option>
            {domainNodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.title}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="目标节点" error={errors.targetNodeId}>
          <Select
            value={targetNodeId}
            onChange={(event) => setTargetNodeId(event.target.value)}
          >
            <option value="">选择节点</option>
            {domainNodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.title}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="关系类型">
          <Select value={type} onChange={(event) => setType(event.target.value as EdgeType)}>
            <option value="prerequisite">前置关系</option>
            <option value="related">关联关系</option>
          </Select>
        </Field>

        <Field label="备注" hint="可选">
          <TextInput
            value={note}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
            placeholder="例如：先掌握极限再学导数"
          />
        </Field>
      </div>
    </Modal>
  )
}

import { useEffect, useRef, useState } from 'react'
import type { Difficulty, SkillNode, Stage } from '@shared/schema/data'
import type { CreateNodeAction, NodeLink } from '@shared/schema/analysis'
import type { ProposalApplyResult } from '@shared/schema/ipc'
import { Sparkles, X } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Checkbox, Field, Select, TextArea, TextInput } from '../../components/common/Form'
import { Modal } from '../../components/common/Modal'
import { bridge, errorMessage, isBridgeError, unwrap } from '../../lib/api'
import { DIFFICULTY_LABELS, STAGE_LABELS, cn } from '../../lib/format'
import { ICON_KEYS, iconFor } from '../../lib/icons'
import { buildCelebration } from '../../lib/reward'
import { useAppStore } from '../../stores/appStore'
import { toastError, toastSuccess, useUiStore } from '../../stores/uiStore'

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'boss']
const STAGES: Stage[] = ['beginner', 'elementary', 'intermediate', 'advanced']

function randomId(prefix: 'draft' | 'act'): string {
  return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
}

export interface NodePrefill {
  title?: string
  domainId?: string | null
  difficulty?: Difficulty
  stage?: Stage | null
  description?: string
  aliases?: string[]
}

export function NodeEditorDialog({
  open,
  onOpenChange,
  node = null,
  defaultDomainId = null,
  prefill,
  proposal = null,
  onSaved,
  onApplied
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  node?: SkillNode | null
  defaultDomainId?: string | null
  prefill?: NodePrefill
  proposal?: { analysisId: string; action: CreateNodeAction } | null
  onSaved?: (createdNodeId: string | null, alreadyLit: boolean) => void
  onApplied?: (result: ProposalApplyResult) => void
}): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const config = useAppStore((store) => store.config)
  const setData = useAppStore((store) => store.setData)
  const showCelebration = useUiStore((store) => store.showCelebration)

  const [domainId, setDomainId] = useState('')
  const [title, setTitle] = useState('')
  const [aliasesText, setAliasesText] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState<string | null>(null)
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [xp, setXp] = useState(10)
  const [stage, setStage] = useState<Stage | ''>('')
  const [links, setLinks] = useState<NodeLink[]>([])
  const [lightAfterCreate, setLightAfterCreate] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)
  const [aiDrafting, setAiDrafting] = useState(false)

  const analysisIdRef = useRef(randomId('draft'))
  const actionIdRef = useRef(randomId('act'))

  useEffect(() => {
    if (!open) return
    setErrors({})
    setLinks([])
    setLightAfterCreate(false)
    initIds()

    if (node) {
      setDomainId(node.domainId)
      setTitle(node.title)
      setAliasesText(node.aliases.join('、'))
      setDescription(node.description)
      setIcon(node.icon)
      setDifficulty(node.difficulty)
      setXp(node.xp)
      setStage(node.stage ?? '')
      return
    }

    if (proposal) {
      const action = proposal.action
      setDomainId(action.domainId)
      setTitle(action.node.title)
      setAliasesText(action.node.aliases.join('、'))
      setDescription(action.node.description)
      setIcon(action.node.icon)
      setDifficulty(action.node.difficulty)
      setXp(action.node.xp ?? config?.xpPresets[action.node.difficulty] ?? 10)
      setStage(action.node.stage ?? '')
      setLinks(action.links)
      setLightAfterCreate(action.lightAfterCreate)
      return
    }

    const nextDifficulty = prefill?.difficulty ?? 'easy'
    setDomainId(prefill?.domainId ?? defaultDomainId ?? state?.domains[0]?.id ?? '')
    setTitle(prefill?.title ?? '')
    setAliasesText(prefill?.aliases?.join('、') ?? '')
    setDescription(prefill?.description ?? '')
    setIcon(null)
    setDifficulty(nextDifficulty)
    setXp(config?.xpPresets[nextDifficulty] ?? 10)
    setStage(prefill?.stage ?? '')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  function initIds(): void {
    if (proposal) {
      analysisIdRef.current = proposal.analysisId
      actionIdRef.current = proposal.action.actionId
    } else {
      analysisIdRef.current = randomId('draft')
      actionIdRef.current = randomId('act')
    }
  }

  const lit = node !== null && node.litAt !== null

  const changeDifficulty = (value: Difficulty): void => {
    setDifficulty(value)
    setXp(config?.xpPresets[value] ?? xp)
  }

  const runAiDraft = async (): Promise<void> => {
    if (!domainId) {
      setErrors({ domainId: '请先选择所属领域' })
      return
    }
    const text = title.trim() || description.trim() || prefill?.title || '新节点'
    setAiDrafting(true)
    try {
      const result = await unwrap(
        bridge.aiDraftNode({
          input: { kind: 'text', text },
          domainId,
          titleHint: title.trim() || prefill?.title
        })
      )
      setTitle(result.draft.title)
      setAliasesText(result.draft.aliases.join('、'))
      setDescription(result.draft.description)
      setIcon(result.draft.icon)
      setDifficulty(result.draft.difficulty)
      setXp(result.draft.xp ?? config?.xpPresets[result.draft.difficulty] ?? 25)
      setStage(result.draft.stage ?? '')
      setLinks(result.links)
      if (result.aiError) {
        toastError('AI 不可用，已生成基础草稿', result.aiError)
      } else {
        toastSuccess('AI 已填充草稿', '字段都可以继续修改。')
      }
    } catch (error) {
      toastError('AI 填充失败', errorMessage(error))
    } finally {
      setAiDrafting(false)
    }
  }

  const save = async (): Promise<void> => {
    const nextErrors: Record<string, string> = {}
    if (!title.trim()) nextErrors.title = '请填写节点标题'
    if (!domainId) nextErrors.domainId = '请选择所属领域'
    if (!Number.isInteger(xp) || xp < 1 || xp > 10_000) {
      nextErrors.xp = 'XP 需要是 1–10000 的整数'
    }
    const aliases = Array.from(
      new Set(
        aliasesText
          .split(/[,，、;；\n]/)
          .map((item) => item.trim())
          .filter(Boolean)
      )
    ).slice(0, 8)
    if (aliases.length === 0 && aliasesText.trim() !== '') {
      nextErrors.aliases = '别名格式不正确'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setPending(true)
    try {
      if (node) {
        const nextState = await unwrap(
          bridge.nodeUpdate({
            id: node.id,
            title: title.trim(),
            aliases,
            description: description.trim(),
            icon,
            difficulty,
            xp,
            stage: stage === '' ? null : stage
          })
        )
        setData(nextState)
        toastSuccess('节点已更新', title.trim())
        onSaved?.(null, false)
        onOpenChange(false)
        return
      }

      const action: CreateNodeAction = {
        actionId: actionIdRef.current,
        type: 'create_node',
        domainId,
        node: {
          title: title.trim(),
          aliases,
          description: description.trim(),
          icon,
          difficulty,
          xp,
          stage: stage === '' ? null : stage
        },
        links,
        lightAfterCreate,
        confidence: proposal?.action.confidence ?? 0.5,
        reason: proposal?.action.reason ?? '手动创建节点'
      }

      const result = await unwrap(
        bridge.applyProposal({
          analysisId: analysisIdRef.current,
          action
        })
      )
      setData(result.state)
      const createdNodeId = result.createdNodeIds[0] ?? null
      const alreadyLit = result.lightUp !== null && !result.lightUp.alreadyApplied

      if (result.lightUp && !result.lightUp.alreadyApplied && config) {
        showCelebration(buildCelebration(result.lightUp, config))
        toastSuccess('节点已创建并点亮', title.trim())
      } else if (result.alreadyApplied) {
        toastSuccess('这个动作已经执行过了', title.trim())
      } else {
        toastSuccess('节点已创建', '现在可以确认点亮它。')
      }

      onApplied?.(result)
      onSaved?.(createdNodeId, alreadyLit)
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
      title={node ? '编辑节点' : '新建技能节点'}
      description={
        node
          ? '已点亮节点只能修改标题、简介、别名、图标与阶段。'
          : 'AI 可以先帮你填写草稿；创建与点亮仍由你确认。'
      }
      width="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </Button>
          <Button variant="primary" onClick={() => void save()} disabled={pending}>
            {pending
              ? '保存中…'
              : node
                ? '保存修改'
                : lightAfterCreate
                  ? '创建并点亮'
                  : '创建节点'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="节点标题" error={errors.title} className="sm:col-span-2">
          <TextInput
            value={title}
            maxLength={80}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：函数与极限"
            autoFocus
          />
        </Field>

        {!node ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info-line bg-info-soft px-3 py-2.5 sm:col-span-2">
            <div>
              <p className="text-xs font-medium text-info">不知道怎么填写？</p>
              <p className="mt-0.5 text-[11px] text-fg-muted">
                输入标题或简短描述，让 AI 生成可编辑的节点草稿与建议关联。
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => void runAiDraft()}
              disabled={aiDrafting || pending}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiDrafting ? '生成中…' : 'AI 帮我填充'}
            </Button>
          </div>
        ) : null}

        <Field label="所属领域" error={errors.domainId}>
          <Select
            value={domainId}
            onChange={(event) => {
              setDomainId(event.target.value)
              setLinks([])
            }}
            disabled={Boolean(node)}
          >
            <option value="">选择领域</option>
            {state?.domains.map((domain) => (
              <option key={domain.id} value={domain.id}>
                {domain.title}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="阶段" hint="可选">
          <Select
            value={stage}
            onChange={(event) => setStage(event.target.value as Stage | '')}
          >
            <option value="">未分阶段</option>
            {STAGES.map((value) => (
              <option key={value} value={value}>
                {STAGE_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="难度" hint={lit ? '已点亮不可修改' : undefined}>
          <Select
            value={difficulty}
            onChange={(event) => changeDifficulty(event.target.value as Difficulty)}
            disabled={lit}
          >
            {DIFFICULTIES.map((value) => (
              <option key={value} value={value}>
                {DIFFICULTY_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="经验值 XP" hint="可手动调整" error={errors.xp}>
          <TextInput
            type="number"
            min={1}
            max={10000}
            value={xp}
            onChange={(event) => setXp(Number(event.target.value))}
            disabled={lit}
          />
        </Field>

        <Field label="别名" hint="用顿号或逗号分隔" error={errors.aliases} className="sm:col-span-2">
          <TextInput
            value={aliasesText}
            onChange={(event) => setAliasesText(event.target.value)}
            placeholder="例如：极限、高数第一章、同济高数第一章"
          />
        </Field>

        <Field label="简介" className="sm:col-span-2">
          <TextArea
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="这个节点包含哪些内容？"
          />
        </Field>

        {links.length > 0 ? (
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-xs font-medium text-fg-secondary">建议关联</p>
            <div className="space-y-1.5">
              {links.map((link, index) => {
                const target = state?.nodes.find((item) => item.id === link.nodeId)
                if (!target) return null
                const direction =
                  link.type === 'related'
                    ? '关联'
                    : link.direction === 'in'
                      ? '前置：已有 → 新节点'
                      : '后续：新节点 → 已有'
                return (
                  <div
                    key={`${link.nodeId}-${link.type}-${link.direction}-${index}`}
                    className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5"
                  >
                    <span className="rounded-md border border-info-line bg-info-soft px-1.5 py-0.5 text-[10px] text-info">
                      {direction}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs text-fg-secondary">
                      {target.title}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLinks((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index)
                        )
                      }
                      className="rounded-md p-0.5 text-fg-muted hover:bg-danger-soft hover:text-danger"
                      aria-label="移除建议关联"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}

        {!node ? (
          <label className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              checked={lightAfterCreate}
              onChange={(event) => setLightAfterCreate(event.target.checked)}
            />
            <span className="text-xs text-fg-secondary">创建后立即点亮</span>
            <span className="text-[11px] text-fg-subtle">（仍会获得经验与庆祝反馈）</span>
          </label>
        ) : null}

        <div className="sm:col-span-2">
          <p className="mb-2 text-xs font-medium text-fg-secondary">图标</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIcon(null)}
              className={cn(
                'grid h-9 w-9 place-items-center rounded-lg border text-xs transition',
                icon === null
                  ? 'border-accent-line bg-accent-soft text-accent-text'
                  : 'border-line bg-surface-hover text-fg-muted hover:bg-surface-hover'
              )}
              aria-label="无图标"
            >
              无
            </button>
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
      </div>
    </Modal>
  )
}

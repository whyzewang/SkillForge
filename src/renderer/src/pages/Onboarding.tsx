import { useState } from 'react'
import type { DataFile } from '@shared/schema/data'
import type { ImportInspection } from '@shared/schema/ipc'
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Layers,
  Sparkles,
  Upload,
  Wand2
} from 'lucide-react'
import { AiSettingsForm } from '../features/settings/AiSettingsForm'
import { DomainPlanPreviewDialog } from '../features/analysis/DomainPlanPreviewDialog'
import { ImportPreviewDialog } from '../features/data/ImportPreviewDialog'
import { bridge, errorMessage, unwrap } from '../lib/api'
import { cn } from '../lib/format'
import { useAppStore } from '../stores/appStore'
import { toastError } from '../stores/uiStore'

const LOOP_STEPS = [
  {
    icon: BookOpen,
    title: '记录',
    text: '用一句话写下今天学的内容。'
  },
  {
    icon: Wand2,
    title: '确认',
    text: 'AI 分析候选，你确认后才点亮。'
  },
  {
    icon: Layers,
    title: '积累',
    text: '获得 XP、等级、连续天数与成就。'
  }
]

export function Onboarding(): React.JSX.Element {
  const state = useAppStore((store) => store.state)
  const settings = useAppStore((store) => store.settings)
  const setData = useAppStore((store) => store.setData)
  const setStatus = useAppStore((store) => store.setStatus)

  const [step, setStep] = useState<'ai' | 'start'>(() =>
    settings?.ai.enabled ? 'start' : 'ai'
  )
  const [displayName, setDisplayName] = useState(state?.profile.displayName ?? '学习者')
  const [busy, setBusy] = useState<'sample' | 'blank' | 'import' | null>(null)
  const [inspection, setInspection] = useState<
    Extract<ImportInspection, { canceled: false }> | null
  >(null)
  const [importOpen, setImportOpen] = useState(false)
  const [domainPlanOpen, setDomainPlanOpen] = useState(false)

  if (!state) return <></>

  const aiReady = Boolean(
    settings?.ai.enabled &&
      (settings.ai.provider === 'ollama' || settings.ai.hasApiKey)
  )

  const finish = async (): Promise<void> => {
    const current = useAppStore.getState().state
    const name = displayName.trim() || '学习者'
    if (current && name !== current.profile.displayName) {
      const updated = await unwrap(bridge.profileUpdate({ displayName: name }))
      setData(updated)
    }
    const next = await unwrap(bridge.onboardingComplete())
    setData(next)
  }

  const startWithSample = async (): Promise<void> => {
    setBusy('sample')
    try {
      const seeded = await unwrap(bridge.loadSample())
      setData(seeded)
      await finish()
    } catch (error) {
      toastError('载入示例失败', errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const startBlank = async (): Promise<void> => {
    setBusy('blank')
    try {
      await finish()
    } catch (error) {
      toastError('初始化失败', errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const startImport = async (): Promise<void> => {
    setBusy('import')
    try {
      const result = await unwrap(bridge.dataInspectImport())
      if (result.canceled) return
      setInspection(result)
      setImportOpen(true)
    } catch (error) {
      toastError('无法读取备份', errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-y-auto bg-canvas px-6 py-10">
      <div className="sf-ambient-onboarding pointer-events-none absolute inset-0" />

      <div className="relative w-full max-w-2xl">
        <div className="text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-accent-line bg-gradient-to-br from-accent-soft to-transparent text-accent-text sf-shadow-accent">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-fg">SkillForge</h1>
          <p className="mt-2 text-sm text-fg-secondary">把今天学到的，变成看得见的成长。</p>
        </div>

        <div className="mt-8 rounded-3xl border border-line bg-surface p-6 shadow-2xl backdrop-blur sm:p-8">
          <div className="mb-5 flex items-center gap-2 text-xs">
            <StepBadge active={step === 'ai'} index={1} label="配置 AI" />
            <span className="h-px w-6 bg-line" />
            <StepBadge active={step === 'start'} index={2} label="选择起点" />
            {step === 'start' ? (
              <button
                type="button"
                onClick={() => setStep('ai')}
                className="ml-auto inline-flex items-center gap-1 text-[11px] text-fg-muted transition hover:text-fg"
              >
                <ChevronLeft className="h-3 w-3" />
                修改 AI 设置
              </button>
            ) : null}
          </div>

          {step === 'ai' ? (
            <div className="space-y-5">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-fg-secondary">
                  怎么称呼你？
                </span>
                <input
                  value={displayName}
                  maxLength={40}
                  onChange={(event) => setDisplayName(event.target.value)}
                  className="w-full rounded-xl border border-line bg-surface-inset px-3.5 py-2.5 text-sm text-fg outline-none transition focus:border-accent-line focus:ring-2 focus:ring-accent-soft"
                  placeholder="学习者"
                />
              </label>

              <div>
                <h2 className="text-sm font-semibold text-fg">让 AI 先了解你的学习</h2>
                <p className="mt-1 text-xs leading-5 text-fg-muted">
                  配置后，AI 会自动分析你的一句话、推荐点亮哪个节点，并在需要时规划完整领域。
                  没有 AI 时仍可使用本地匹配与手动模式。
                </p>
              </div>

              <AiSettingsForm
                mode="onboarding"
                onSaved={() => setStep('start')}
                saveLabel="保存并测试，继续"
              />

              <button
                type="button"
                onClick={() => setStep('start')}
                className="text-xs text-fg-muted underline-offset-2 transition hover:text-fg hover:underline"
              >
                稍后设置，先使用本地模式
              </button>
            </div>
          ) : (
            <div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {LOOP_STEPS.map((stepItem, index) => {
                  const Icon = stepItem.icon
                  return (
                    <div
                      key={stepItem.title}
                      className="rounded-xl border border-line bg-surface px-3.5 py-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="grid h-7 w-7 place-items-center rounded-lg border border-accent-line bg-accent-soft text-accent-text">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-medium text-fg">
                          {index + 1}. {stepItem.title}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-5 text-fg-muted">
                        {stepItem.text}
                      </p>
                    </div>
                  )
                })}
              </div>

              <div className="mt-6 space-y-2.5">
                {aiReady ? (
                  <ChoiceButton
                    primary
                    icon={Sparkles}
                    title="让 AI 规划第一个领域"
                    description="输入一个学习目标，AI 生成 12–24 个日粒度学习单元和前置关系，你可以修改后创建。"
                    busy={false}
                    disabled={busy !== null}
                    onClick={() => setDomainPlanOpen(true)}
                  />
                ) : null}

                <ChoiceButton
                  primary={!aiReady}
                  icon={Sparkles}
                  title="载入示例技能库"
                  description="包含高等数学、Python 编程、英语写作三个领域，立即体验完整闭环。"
                  busy={busy === 'sample'}
                  disabled={busy !== null}
                  onClick={() => void startWithSample()}
                />
                <ChoiceButton
                  icon={Layers}
                  title="从空白开始"
                  description="先创建空数据，之后可以让 AI 规划领域，或手动搭建。"
                  busy={busy === 'blank'}
                  disabled={busy !== null}
                  onClick={() => void startBlank()}
                />
                <ChoiceButton
                  icon={Upload}
                  title="导入已有备份"
                  description="从之前导出的 SkillForge JSON 备份继续。"
                  busy={busy === 'import'}
                  disabled={busy !== null}
                  onClick={() => void startImport()}
                />
              </div>

              <p className="mt-6 text-center text-[11px] leading-5 text-fg-subtle">
                {aiReady
                  ? 'AI 只提供建议；每次创建与点亮都需要你确认。'
                  : '尚未配置 AI。你可以返回上一步配置，或先使用本地/手动模式。'}
                <br />
                所有数据保存在你的电脑上。
              </p>
            </div>
          )}
        </div>
      </div>

      <DomainPlanPreviewDialog
        open={domainPlanOpen}
        onOpenChange={setDomainPlanOpen}
        state={state}
        onApplied={(result) => {
          setData(result.state)
          setStatus('ok')
          void finish()
        }}
      />

      <ImportPreviewDialog
        inspection={inspection}
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={(next: DataFile) => {
          setData(next)
          setStatus('ok')
          void finish()
        }}
      />
    </div>
  )
}

function StepBadge({
  active,
  index,
  label
}: {
  active: boolean
  index: number
  label: string
}): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          'grid h-5 w-5 place-items-center rounded-full border text-[10px]',
          active
            ? 'border-accent-line bg-accent text-accent-ink'
            : 'border-line bg-surface-hover text-fg-muted'
        )}
      >
        {index}
      </span>
      <span className={active ? 'text-fg' : 'text-fg-muted'}>{label}</span>
    </span>
  )
}

function ChoiceButton({
  icon: Icon,
  title,
  description,
  onClick,
  busy,
  disabled,
  primary = false
}: {
  icon: typeof Sparkles
  title: string
  description: string
  onClick: () => void
  busy: boolean
  disabled: boolean
  primary?: boolean
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={
        primary
          ? 'group flex w-full items-center gap-3 rounded-xl border border-accent-line bg-accent-soft px-4 py-3.5 text-left transition hover:bg-accent-soft disabled:opacity-50'
          : 'group flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-left transition hover:border-line-strong hover:bg-surface-hover disabled:opacity-50'
      }
    >
      <span
        className={
          primary
            ? 'grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-accent-line bg-accent-soft text-accent-text'
            : 'grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-hover text-fg-secondary'
        }
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-fg">
          {busy ? '处理中…' : title}
        </span>
        <span className="mt-0.5 block text-[11px] leading-5 text-fg-muted">
          {description}
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-fg-subtle transition group-hover:text-accent" />
    </button>
  )
}

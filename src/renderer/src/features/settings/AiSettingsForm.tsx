import { useEffect, useState } from 'react'
import type {
  AiProvider,
  PublicSettings,
  SettingsUpdateInput
} from '@shared/schema/settings'
import { AI_PROVIDER_PRESETS } from '@shared/schema/settings'
import { KeyRound, PlugZap, Save } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Field, Select, TextInput } from '../../components/common/Form'
import { bridge, errorMessage, unwrap } from '../../lib/api'
import { buildSettingsUpdate } from '../../lib/theme'
import { cn } from '../../lib/format'
import { useAppStore } from '../../stores/appStore'
import { toastError, toastSuccess } from '../../stores/uiStore'

export function AiSettingsForm({
  mode = 'page',
  saveLabel,
  onSaved
}: {
  mode?: 'page' | 'onboarding'
  saveLabel?: string
  onSaved?: (settings: PublicSettings) => void
}): React.JSX.Element | null {
  const settings = useAppStore((store) => store.settings)
  const setSettings = useAppStore((store) => store.setSettings)

  const [enabled, setEnabled] = useState(false)
  const [provider, setProvider] = useState<AiProvider>('deepseek')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [timeoutMs, setTimeoutMs] = useState('20000')
  const [maxOutputTokens, setMaxOutputTokens] = useState('2400')
  const [keyInput, setKeyInput] = useState('')
  const [clearKey, setClearKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (!settings) return
    setEnabled(settings.ai.enabled)
    setProvider(settings.ai.provider)
    setBaseUrl(settings.ai.baseUrl)
    setModel(settings.ai.model)
    setTimeoutMs(String(settings.ai.timeoutMs))
    setMaxOutputTokens(String(settings.ai.maxOutputTokens))
    setKeyInput('')
    setClearKey(false)
  }, [settings])

  if (!settings) return null

  const effectiveEnabled = mode === 'onboarding' ? true : enabled
  const preset = provider !== 'custom' ? AI_PROVIDER_PRESETS[provider] : null
  const hasKey = settings.ai.hasApiKey && !clearKey

  const changeProvider = (value: AiProvider): void => {
    setProvider(value)
    if (value !== 'custom') {
      const nextPreset = AI_PROVIDER_PRESETS[value]
      setBaseUrl(nextPreset.baseUrl)
      setModel(nextPreset.model)
    }
  }

  const buildInput = (): SettingsUpdateInput => {
    const apiKey = clearKey
      ? null
      : keyInput.trim()
        ? keyInput.trim()
        : undefined
    return buildSettingsUpdate(settings, {
      enabled: effectiveEnabled,
      provider,
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      timeoutMs: Number(timeoutMs) || 20_000,
      maxOutputTokens: Number(maxOutputTokens) || 2400,
      ...(apiKey !== undefined ? { apiKey } : {})
    })
  }

  const persist = async (): Promise<PublicSettings | null> => {
    setSaving(true)
    try {
      const next = await unwrap(bridge.settingsUpdate(buildInput()))
      setSettings(next)
      setKeyInput('')
      setClearKey(false)
      return next
    } catch (error) {
      toastError('保存失败', errorMessage(error))
      return null
    } finally {
      setSaving(false)
    }
  }

  const test = async (): Promise<boolean> => {
    setTesting(true)
    try {
      const result = await unwrap(bridge.aiTestConnection())
      toastSuccess('连接成功', result.message)
      return true
    } catch (error) {
      toastError('连接失败', errorMessage(error))
      return false
    } finally {
      setTesting(false)
    }
  }

  const submit = async (): Promise<void> => {
    if (mode === 'onboarding') {
      const next = await persist()
      if (!next) return
      await test()
      onSaved?.(next)
      return
    }
    const next = await persist()
    if (next) {
      toastSuccess('AI 设置已保存')
      onSaved?.(next)
    }
  }

  return (
    <div className="space-y-4">
      {mode === 'page' ? (
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-fg">启用 AI 主导模式</p>
            <p className="mt-0.5 text-[11px] text-fg-muted">
              关闭后仍可使用本地匹配与手动创建。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEnabled((value) => !value)}
            className={cn(
              'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
              enabled
                ? 'border-accent-line bg-accent'
                : 'border-line-strong bg-surface-hover'
            )}
            aria-pressed={enabled}
            aria-label="启用 AI"
          >
            <span
              className={cn(
                'absolute left-0.5 top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-transform',
                enabled ? 'translate-x-[20px]' : 'translate-x-0'
              )}
            />
          </button>
        </div>
      ) : (
        <p className="rounded-xl border border-accent-line bg-accent-soft px-3 py-2 text-[11px] leading-5 text-accent-text">
          AI 会分析你的一句话、匹配节点，并在需要时规划完整领域。首次设置会自动启用。
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="服务商">
          <Select
            value={provider}
            onChange={(event) => changeProvider(event.target.value as AiProvider)}
          >
            {Object.entries(AI_PROVIDER_PRESETS).map(([value, item]) => (
              <option key={value} value={value}>
                {item.label}
              </option>
            ))}
            <option value="custom">自定义 OpenAI 兼容接口</option>
          </Select>
        </Field>

        <Field label="模型" hint="例如 deepseek-chat">
          <TextInput
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="模型名称"
          />
        </Field>

        <Field label="Base URL" hint="会自动补 /chat/completions" className="sm:col-span-2">
          <TextInput
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.deepseek.com/v1"
          />
        </Field>

        <Field
          label="API Key"
          hint={
            hasKey
              ? '已保存，留空保持不变'
              : preset?.needsKey === false
                ? '本地服务通常不需要'
                : '不会导出'
          }
          className="sm:col-span-2"
        >
          <div className="flex gap-2">
            <TextInput
              type="password"
              value={keyInput}
              onChange={(event) => {
                setKeyInput(event.target.value)
                if (event.target.value) setClearKey(false)
              }}
              placeholder={hasKey ? '••••••••（已保存）' : '输入 API Key'}
              className="flex-1"
            />
            {settings.ai.hasApiKey ? (
              <Button
                variant={clearKey ? 'danger' : 'ghost'}
                size="sm"
                onClick={() => setClearKey((value) => !value)}
                title="清除已保存的 Key"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {clearKey ? '将清除' : '清除'}
              </Button>
            ) : null}
          </div>
        </Field>

        <Field label="超时（毫秒）">
          <TextInput
            type="number"
            min={1000}
            max={120000}
            value={timeoutMs}
            onChange={(event) => setTimeoutMs(event.target.value)}
          />
        </Field>

        <Field label="最大输出 Token" hint="领域规划建议 2000 以上">
          <TextInput
            type="number"
            min={100}
            max={8000}
            value={maxOutputTokens}
            onChange={(event) => setMaxOutputTokens(event.target.value)}
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={() => void submit()} disabled={saving}>
          <Save className="h-4 w-4" />
          {saving
            ? '保存中…'
            : (saveLabel ?? (mode === 'onboarding' ? '保存并测试，继续' : '保存 AI 设置'))}
        </Button>
        {mode === 'page' ? (
          <>
            <Button
              onClick={() => void test()}
              disabled={testing || saving || !baseUrl || !model}
            >
              <PlugZap className="h-4 w-4" />
              {testing ? '测试中…' : '测试连接'}
            </Button>
            <span className="text-[11px] text-fg-subtle">
              测试使用已保存的设置。
            </span>
          </>
        ) : null}
      </div>

      <p className="text-[11px] leading-5 text-fg-subtle">
        API Key 使用系统加密保存在本机，不会写入学习数据，也不会随导出备份泄露。
      </p>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { bridge, errorMessage, unwrap } from '../../lib/api'
import { buildSettingsUpdate } from '../../lib/theme'
import { clampVolume } from '../sound/sound'
import { playSoundCue } from '../sound/soundPlayer'
import { useAppStore } from '../../stores/appStore'
import { toastError } from '../../stores/uiStore'
import { cn } from '../../lib/format'

export function SoundSection(): React.JSX.Element | null {
  const settings = useAppStore((store) => store.settings)
  const setSettings = useAppStore((store) => store.setSettings)
  const [volume, setVolume] = useState(0.6)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (settings) setVolume(settings.ui.soundVolume)
  }, [settings?.ui.soundVolume])

  if (!settings) return null

  const enabled = settings.ui.soundEnabled
  const percent = Math.round(volume * 100)

  const save = async (patch: {
    soundEnabled?: boolean
    soundVolume?: number
  }): Promise<void> => {
    setSaving(true)
    try {
      const next = await unwrap(
        bridge.settingsUpdate(buildSettingsUpdate(settings, patch))
      )
      setSettings(next)
    } catch (error) {
      toastError('保存声音设置失败', errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const commitVolume = (): void => {
    const next = clampVolume(volume)
    if (Math.abs(next - settings.ui.soundVolume) < 0.001) return
    void save({ soundVolume: next })
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
        <Volume2 className="h-4 w-4 text-info" />
        声音
      </h2>
      <p className="mt-0.5 text-xs text-fg-muted">
        点亮节点时播放轻量合成音效；BOSS、通关和成就有不同音色。
      </p>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-fg">点亮音效</p>
          <p className="mt-0.5 text-[11px] text-fg-muted">
            默认开启；关闭后完全静音。
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void save({ soundEnabled: !enabled })}
          className={cn(
            'flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors',
            enabled
              ? 'border-accent-line bg-accent'
              : 'border-line-strong bg-surface-hover'
          )}
          aria-pressed={enabled}
          aria-label="启用点亮音效"
        >
          <span
            className="h-4.5 w-4.5 rounded-full bg-white shadow transition-transform"
            style={{ transform: enabled ? 'translateX(20px)' : 'translateX(0px)' }}
          />
        </button>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-fg-secondary">音量</span>
          <span className="text-[11px] tabular-nums text-fg-muted">{percent}%</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={percent}
            disabled={saving}
            onChange={(event) => setVolume(Number(event.target.value) / 100)}
            onPointerUp={commitVolume}
            onKeyUp={commitVolume}
            onBlur={commitVolume}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-hover disabled:opacity-50"
            style={{ accentColor: 'var(--sf-accent)' }}
            aria-label="点亮音效音量"
          />
          <Button
            size="sm"
            className="shrink-0 whitespace-nowrap"
            disabled={!enabled || volume <= 0.01 || saving}
            onClick={() => playSoundCue('light', volume)}
          >
            <Volume2 className="h-3.5 w-3.5" />
            试听
          </Button>
        </div>
      </div>
    </section>
  )
}

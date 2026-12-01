import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Button } from '../common/Button'
import { bridge, errorMessage, unwrap } from '../../lib/api'
import { buildSettingsUpdate } from '../../lib/theme'
import { useAppStore } from '../../stores/appStore'
import { toastError, useUiStore } from '../../stores/uiStore'

export function ThemeToggle(): React.JSX.Element | null {
  const settings = useAppStore((store) => store.settings)
  const setSettings = useAppStore((store) => store.setSettings)
  const resolved = useUiStore((store) => store.resolvedTheme)
  const [pending, setPending] = useState(false)

  if (!settings) return null

  const nextMode = resolved === 'dark' ? 'light' : 'dark'
  const label = nextMode === 'light' ? '切换到浅色模式' : '切换到深色模式'

  const toggle = async (): Promise<void> => {
    setPending(true)
    try {
      const next = await unwrap(
        bridge.settingsUpdate(buildSettingsUpdate(settings, { theme: nextMode }))
      )
      setSettings(next)
    } catch (error) {
      toastError('主题切换失败', errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void toggle()}
      disabled={pending}
      aria-label={label}
      title={label}
    >
      {nextMode === 'light' ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </Button>
  )
}

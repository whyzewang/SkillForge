import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AlertTriangle, Sparkles } from 'lucide-react'
import { Toasts } from './components/common/Toasts'
import { AppShell } from './components/layout/AppShell'
import { CelebrationLayer } from './features/celebration/CelebrationLayer'
import { Achievements } from './pages/Achievements'
import { Dashboard } from './pages/Dashboard'
import { DomainDetail } from './pages/DomainDetail'
import { GraphPage } from './pages/GraphPage'
import { Onboarding } from './pages/Onboarding'
import { RecoveryScreen } from './pages/RecoveryScreen'
import { Settings } from './pages/Settings'
import { useAppStore } from './stores/appStore'
import { useThemeSync } from './lib/theme'
import { primeAudio } from './features/sound/soundPlayer'

export default function App(): React.JSX.Element {
  const phase = useAppStore((store) => store.phase)
  const bootError = useAppStore((store) => store.bootError)
  const state = useAppStore((store) => store.state)
  const status = useAppStore((store) => store.status)
  const bootstrap = useAppStore((store) => store.bootstrap)

  useThemeSync()

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => {
    const unlock = (): void => primeAudio()
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  return (
    <HashRouter>
      <Toasts />
      <CelebrationLayer />

      {phase === 'loading' ? (
        <LoadingScreen />
      ) : phase === 'error' ? (
        <FatalError message={bootError ?? '应用启动失败。'} />
      ) : status === 'corrupt' || !state ? (
        <RecoveryScreen />
      ) : !state.profile.onboardingCompleted ? (
        <Onboarding />
      ) : (
        <AppShell>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/domains/:domainId" element={<DomainDetail />} />
            <Route path="/graph" element={<GraphPage />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      )}
    </HashRouter>
  )
}

function LoadingScreen(): React.JSX.Element {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas">
      <div className="text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-accent-line bg-accent-soft text-accent-text">
          <Sparkles className="h-5 w-5 animate-pulse" />
        </div>
        <p className="mt-4 text-sm text-fg-muted">正在打开你的技能星图…</p>
      </div>
    </div>
  )
}

function FatalError({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-6">
      <div className="w-full max-w-md rounded-2xl border border-danger-line bg-surface p-6 text-center">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-danger-line bg-danger-soft text-danger">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-fg">启动失败</h1>
        <p className="mt-2 text-xs leading-5 text-fg-secondary">{message}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition hover:bg-accent-hover"
        >
          重试
        </button>
      </div>
    </div>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { Crown, Flag, Sparkles, Star, X, Zap } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useAppStore } from '../../stores/appStore'
import { useUiStore } from '../../stores/uiStore'
import { iconFor } from '../../lib/icons'
import { cn } from '../../lib/format'
import { cssColorVar } from '../../lib/theme'
import type { CelebrationData } from '../../lib/reward'
import { selectSoundCue } from '../sound/sound'
import { playSoundCue } from '../sound/soundPlayer'

const playedCelebrations = new WeakSet<CelebrationData>()

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
}

export function CelebrationLayer(): React.JSX.Element {
  const celebration = useUiStore((store) => store.celebration)
  const clear = useUiStore((store) => store.clearCelebration)
  const settings = useAppStore((store) => store.settings)
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const motionSetting = settings?.ui.reduceMotion ?? 'system'
  const reduced =
    motionSetting === 'reduce' || (motionSetting === 'system' && prefersReducedMotion())

  useEffect(() => {
    if (!celebration || celebration.alreadyApplied) return
    if (playedCelebrations.has(celebration)) return
    playedCelebrations.add(celebration)

    const ui = settingsRef.current?.ui
    if (!ui?.soundEnabled) return
    const cue = selectSoundCue(celebration)
    if (cue) playSoundCue(cue, ui.soundVolume)
  }, [celebration])

  useEffect(() => {
    if (!celebration) return

    const duration = celebration.boss || celebration.domainCleared ? 4200 : 3200
    const timer = window.setTimeout(clear, duration)

    if (!reduced && (celebration.boss || celebration.domainCleared)) {
      void import('canvas-confetti').then((module) => {
        module.default({
          particleCount: celebration.boss ? 90 : 120,
          spread: celebration.boss ? 70 : 100,
          origin: { y: 0.38 },
          colors: [
            cssColorVar('--sf-accent', '#f5c451'),
            cssColorVar('--sf-accent-hover', '#f8d98b'),
            cssColorVar('--sf-info', '#7dd3fc'),
            cssColorVar('--sf-accent-text', '#f8d98b')
          ]
        })
      })
    }

    return () => window.clearTimeout(timer)
  }, [celebration, clear, reduced])

  return (
    <AnimatePresence>
      {celebration ? (
        <motion.div
          key="celebration"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.2 }}
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center p-6"
        >
          <div className="absolute inset-0 bg-overlay" />

          <motion.div
            initial={reduced ? false : { opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: reduced ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'pointer-events-auto relative w-full max-w-md overflow-hidden rounded-3xl border px-7 py-6 text-center sf-shadow-accent backdrop-blur-xl',
              celebration.boss
                ? 'border-accent-line bg-gradient-to-b from-accent-soft to-surface-raised'
                : 'border-line-strong bg-surface-raised'
            )}
          >
            <button
              type="button"
              onClick={clear}
              className="absolute right-4 top-4 rounded-lg p-1 text-fg-secondary transition hover:bg-surface-hover hover:text-fg"
              aria-label="关闭庆祝提示"
            >
              <X className="h-4 w-4" />
            </button>

            <div
              className={cn(
                'mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border',
                celebration.boss
                  ? 'border-accent-line bg-accent-soft text-accent-text'
                  : 'border-accent-line bg-accent-soft text-accent-text'
              )}
            >
              {celebration.boss ? <Crown className="h-7 w-7" /> : <Sparkles className="h-6 w-6" />}
            </div>

            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-accent">
              {celebration.boss ? 'BOSS 节点已点亮' : '节点已点亮'}
            </p>
            <h2 className="mt-2 text-xl font-semibold text-fg">{celebration.nodeTitle}</h2>
            {celebration.domainTitle ? (
              <p className="mt-1 text-xs text-fg-secondary">{celebration.domainTitle}</p>
            ) : null}

            <div className="mt-5 flex items-center justify-center gap-2 text-2xl font-semibold text-accent-text">
              <Zap className="h-5 w-5" />
              +{celebration.xpAwarded} XP
            </div>

            {celebration.levelAfter > celebration.levelBefore ? (
              <p className="mt-2 text-sm font-medium text-accent-text">
                等级提升到 Lv.{celebration.levelAfter}
              </p>
            ) : null}

            {celebration.streakAfter > celebration.streakBefore ? (
              <p className="mt-1 text-xs text-warm">
                连续学习 {celebration.streakAfter} 天
              </p>
            ) : null}

            {celebration.domainCleared ? (
              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-success-line bg-success-soft px-3 py-2 text-xs text-success">
                <Flag className="h-4 w-4" />
                章节通关 · {celebration.domainTitle}
              </div>
            ) : null}

            {celebration.achievements.length > 0 ? (
              <div className="mt-4 space-y-1.5">
                {celebration.achievements.map((achievement) => {
                  const Icon = iconFor(achievement.icon)
                  return (
                    <div
                      key={achievement.id}
                      className="flex items-center justify-center gap-2 text-xs text-fg-secondary"
                    >
                      <Icon className="h-3.5 w-3.5 text-accent" />
                      <span>成就解锁：{achievement.title}</span>
                    </div>
                  )
                })}
              </div>
            ) : null}

            <Star className="pointer-events-none absolute -bottom-6 -left-4 h-24 w-24 rotate-12 text-fg/[0.03]" />
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

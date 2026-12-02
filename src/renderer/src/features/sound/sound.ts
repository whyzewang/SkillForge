import type { CelebrationData } from '../../lib/reward'

export type SoundCue = 'light' | 'boss' | 'domainClear' | 'achievement'

export interface SoundNote {
  frequency: number
  offset: number
  duration: number
  type: 'sine' | 'triangle' | 'square' | 'sawtooth'
  gain: number
}

export const SOUND_PROFILES: Record<SoundCue, SoundNote[]> = {
  light: [
    { frequency: 660, offset: 0, duration: 0.16, type: 'sine', gain: 0.7 },
    { frequency: 880, offset: 0.06, duration: 0.2, type: 'sine', gain: 0.55 }
  ],
  boss: [
    { frequency: 220, offset: 0, duration: 0.3, type: 'triangle', gain: 0.8 },
    { frequency: 330, offset: 0.12, duration: 0.3, type: 'triangle', gain: 0.7 },
    { frequency: 440, offset: 0.24, duration: 0.42, type: 'triangle', gain: 0.6 }
  ],
  domainClear: [
    { frequency: 523.25, offset: 0, duration: 0.25, type: 'sine', gain: 0.5 },
    { frequency: 659.25, offset: 0.08, duration: 0.25, type: 'sine', gain: 0.5 },
    { frequency: 783.99, offset: 0.16, duration: 0.3, type: 'sine', gain: 0.45 },
    { frequency: 1046.5, offset: 0.26, duration: 0.45, type: 'sine', gain: 0.4 }
  ],
  achievement: [
    { frequency: 880, offset: 0, duration: 0.25, type: 'sine', gain: 0.5 },
    { frequency: 1320, offset: 0.08, duration: 0.35, type: 'sine', gain: 0.35 }
  ]
}

export function selectSoundCue(
  celebration: Pick<
    CelebrationData,
    'alreadyApplied' | 'boss' | 'domainCleared' | 'achievements'
  >
): SoundCue | null {
  if (celebration.alreadyApplied) return null
  if (celebration.domainCleared) return 'domainClear'
  if (celebration.boss) return 'boss'
  if (celebration.achievements.length > 0) return 'achievement'
  return 'light'
}

export function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0
  return Math.min(1, Math.max(0, volume))
}

export function gainForVolume(volume: number): number {
  return Math.pow(clampVolume(volume), 1.8) * 0.35
}

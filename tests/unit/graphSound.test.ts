import { describe, expect, it } from 'vitest'
import type { CelebrationData } from '@renderer/lib/reward'
import {
  SOUND_PROFILES,
  clampVolume,
  gainForVolume,
  selectSoundCue
} from '@renderer/features/sound/sound'

type CelebrationInput = Pick<
  CelebrationData,
  'alreadyApplied' | 'boss' | 'domainCleared' | 'achievements'
>

const achievement = {
  id: 'a',
  title: '成就',
  description: '',
  icon: ''
}

function celebration(overrides: Partial<CelebrationInput> = {}): CelebrationInput {
  return {
    alreadyApplied: false,
    boss: false,
    domainCleared: false,
    achievements: [],
    ...overrides
  }
}

describe('celebration sound selection', () => {
  it('uses the most significant event when several happen together', () => {
    expect(
      selectSoundCue(
        celebration({
          domainCleared: true,
          boss: true,
          achievements: [achievement]
        })
      )
    ).toBe('domainClear')
    expect(selectSoundCue(celebration({ boss: true }))).toBe('boss')
    expect(selectSoundCue(celebration({ achievements: [achievement] }))).toBe(
      'achievement'
    )
    expect(selectSoundCue(celebration())).toBe('light')
  })

  it('does not play for already-applied celebrations', () => {
    expect(selectSoundCue(celebration({ alreadyApplied: true }))).toBeNull()
  })
})

describe('sound volume', () => {
  it('clamps to 0..1 and handles invalid values', () => {
    expect(clampVolume(-1)).toBe(0)
    expect(clampVolume(2)).toBe(1)
    expect(clampVolume(0.6)).toBe(0.6)
    expect(clampVolume(Number.NaN)).toBe(0)
  })

  it('is silent at zero and increases with volume', () => {
    expect(gainForVolume(0)).toBe(0)
    expect(gainForVolume(0.3)).toBeGreaterThan(0)
    expect(gainForVolume(0.6)).toBeGreaterThan(gainForVolume(0.3))
    expect(gainForVolume(1)).toBeGreaterThan(gainForVolume(0.6))
  })

  it('has usable note profiles for every cue', () => {
    for (const notes of Object.values(SOUND_PROFILES)) {
      expect(notes.length).toBeGreaterThan(0)
      for (const note of notes) {
        expect(note.frequency).toBeGreaterThan(0)
        expect(note.duration).toBeGreaterThan(0)
        expect(note.gain).toBeGreaterThan(0)
        expect(note.offset).toBeGreaterThanOrEqual(0)
      }
    }
  })
})

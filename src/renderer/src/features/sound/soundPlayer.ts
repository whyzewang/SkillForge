import {
  SOUND_PROFILES,
  clampVolume,
  gainForVolume,
  type SoundCue
} from './sound'

let context: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  context ??= new Ctor()
  return context
}

export function primeAudio(): void {
  const ctx = getAudioContext()
  if (ctx?.state === 'suspended') {
    void ctx.resume().catch(() => undefined)
  }
}

export function playSoundCue(cue: SoundCue, volume: number): void {
  const level = clampVolume(volume)
  if (level < 0.01) return

  const ctx = getAudioContext()
  if (!ctx) return

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined)
    }

    const master = ctx.createGain()
    master.gain.value = gainForVolume(level)
    master.connect(ctx.destination)

    const now = ctx.currentTime
    let lastEnd = now

    for (const note of SOUND_PROFILES[cue]) {
      const oscillator = ctx.createOscillator()
      const envelope = ctx.createGain()
      const start = now + note.offset
      const end = start + note.duration
      lastEnd = Math.max(lastEnd, end)

      oscillator.type = note.type
      oscillator.frequency.value = note.frequency
      envelope.gain.setValueAtTime(0.0001, start)
      envelope.gain.exponentialRampToValueAtTime(note.gain, start + 0.012)
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)

      oscillator.connect(envelope)
      envelope.connect(master)
      oscillator.start(start)
      oscillator.stop(end + 0.02)
      oscillator.onended = () => {
        oscillator.disconnect()
        envelope.disconnect()
      }
    }

    window.setTimeout(
      () => master.disconnect(),
      Math.max(0, (lastEnd - now + 0.2) * 1000)
    )
  } catch {
    // Audio is feedback only; never let a device/context failure break the UI.
  }
}

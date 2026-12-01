import { describe, expect, it } from 'vitest'
import { levelInfo } from '@shared/domain/level'

const thresholds = [0, 100, 250, 450]

describe('levelInfo', () => {
  it('starts at level 1 with zero XP', () => {
    const info = levelInfo(0, thresholds)
    expect(info.level).toBe(1)
    expect(info.currentThreshold).toBe(0)
    expect(info.nextThreshold).toBe(100)
    expect(info.progress).toBe(0)
    expect(info.isMaxLevel).toBe(false)
  })

  it('handles one XP below a threshold', () => {
    const info = levelInfo(99, thresholds)
    expect(info.level).toBe(1)
    expect(info.xpIntoLevel).toBe(99)
    expect(info.xpForNextLevel).toBe(100)
    expect(info.progress).toBeCloseTo(0.99)
  })

  it('levels up exactly at a threshold', () => {
    expect(levelInfo(100, thresholds).level).toBe(2)
    expect(levelInfo(100, thresholds).progress).toBe(0)
    expect(levelInfo(250, thresholds).level).toBe(3)
  })

  it('reports max level without dividing by zero', () => {
    const info = levelInfo(450, thresholds)
    expect(info.level).toBe(4)
    expect(info.isMaxLevel).toBe(true)
    expect(info.nextThreshold).toBeNull()
    expect(info.progress).toBe(1)

    const beyond = levelInfo(9999, thresholds)
    expect(beyond.level).toBe(4)
    expect(beyond.progress).toBe(1)
  })
})

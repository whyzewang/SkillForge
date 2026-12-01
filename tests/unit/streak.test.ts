import { describe, expect, it } from 'vitest'
import { addDays, dayDifference, deriveStreak, localDateOf } from '@shared/domain/streak'

describe('local date helpers', () => {
  it('uses local calendar fields, not UTC serialization', () => {
    const date = new Date(2026, 0, 5, 23, 59, 0)
    expect(localDateOf(date)).toBe('2026-01-05')
  })

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('computes whole-day differences', () => {
    expect(dayDifference('2026-01-01', '2026-01-01')).toBe(0)
    expect(dayDifference('2026-01-01', '2026-01-02')).toBe(1)
    expect(dayDifference('2025-12-31', '2026-01-01')).toBe(1)
  })
})

describe('deriveStreak', () => {
  it('counts consecutive days ending today', () => {
    const info = deriveStreak(
      ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'],
      '2026-01-04'
    )
    expect(info.current).toBe(4)
    expect(info.activeToday).toBe(true)
    expect(info.lastActiveLocalDate).toBe('2026-01-04')
  })

  it('keeps yesterday alive but not older gaps', () => {
    expect(deriveStreak(['2026-01-01', '2026-01-02', '2026-01-03'], '2026-01-04').current).toBe(3)
    expect(deriveStreak(['2026-01-01', '2026-01-02'], '2026-01-04').current).toBe(0)
  })

  it('deduplicates same-day activity', () => {
    const info = deriveStreak(
      ['2026-01-04', '2026-01-04', '2026-01-04', '2026-01-03'],
      '2026-01-04'
    )
    expect(info.current).toBe(2)
  })

  it('tracks the longest run separately from the current one', () => {
    const info = deriveStreak(
      ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-05', '2026-01-06'],
      '2026-01-06'
    )
    expect(info.current).toBe(2)
    expect(info.longest).toBe(3)
    expect(info.activeToday).toBe(true)
  })

  it('reports zero when there is no activity', () => {
    const info = deriveStreak([], '2026-01-04')
    expect(info.current).toBe(0)
    expect(info.longest).toBe(0)
    expect(info.activeToday).toBe(false)
    expect(info.lastActiveLocalDate).toBeNull()
  })
})

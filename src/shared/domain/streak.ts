export interface StreakInfo {
  current: number
  longest: number
  activeToday: boolean
  lastActiveLocalDate: string | null
}

function pad(value: number): string {
  return value.toString().padStart(2, '0')
}

/** Local calendar date (never derived from toISOString, which is UTC based). */
export function localDateOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseLocalDate(localDate: string): Date {
  const [year, month, day] = localDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

export function addDays(localDate: string, delta: number): string {
  const date = parseLocalDate(localDate)
  date.setUTCDate(date.getUTCDate() + delta)
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

/** Whole-day difference: b - a. Uses UTC day indices, so DST cannot skew it. */
export function dayDifference(a: string, b: string): number {
  return Math.round((parseLocalDate(b).getTime() - parseLocalDate(a).getTime()) / 86_400_000)
}

export function deriveStreak(activityLocalDates: string[], todayLocalDate: string): StreakInfo {
  const unique = Array.from(new Set(activityLocalDates)).sort()
  const dateSet = new Set(unique)

  const lastActiveLocalDate = unique.length > 0 ? unique[unique.length - 1] : null
  const activeToday = dateSet.has(todayLocalDate)
  const yesterday = addDays(todayLocalDate, -1)

  let current = 0
  if (activeToday || dateSet.has(yesterday)) {
    let cursor = activeToday ? todayLocalDate : yesterday
    while (dateSet.has(cursor)) {
      current += 1
      cursor = addDays(cursor, -1)
    }
  }

  let longest = 0
  let run = 0
  let previous: string | null = null
  for (const date of unique) {
    run = previous !== null && dayDifference(previous, date) === 1 ? run + 1 : 1
    if (run > longest) longest = run
    previous = date
  }

  return { current, longest, activeToday, lastActiveLocalDate }
}

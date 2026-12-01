export interface LevelInfo {
  level: number
  currentThreshold: number
  nextThreshold: number | null
  xpIntoLevel: number
  xpForNextLevel: number
  progress: number
  isMaxLevel: boolean
}

export function levelInfo(totalXp: number, thresholds: number[]): LevelInfo {
  if (thresholds.length === 0) {
    return {
      level: 1,
      currentThreshold: 0,
      nextThreshold: null,
      xpIntoLevel: totalXp,
      xpForNextLevel: 0,
      progress: 1,
      isMaxLevel: true
    }
  }

  let index = 0
  for (let i = 0; i < thresholds.length; i += 1) {
    if (totalXp >= thresholds[i]) index = i
    else break
  }

  const currentThreshold = thresholds[index]
  const nextThreshold = index + 1 < thresholds.length ? thresholds[index + 1] : null
  const xpIntoLevel = totalXp - currentThreshold
  const xpForNextLevel = nextThreshold === null ? 0 : nextThreshold - currentThreshold
  const progress =
    nextThreshold === null
      ? 1
      : Math.min(1, Math.max(0, xpForNextLevel > 0 ? xpIntoLevel / xpForNextLevel : 1))

  return {
    level: index + 1,
    currentThreshold,
    nextThreshold,
    xpIntoLevel,
    xpForNextLevel,
    progress,
    isMaxLevel: nextThreshold === null
  }
}

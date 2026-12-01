import type { Difficulty, Stage } from '@shared/schema/data'

export const STAGE_LABELS: Record<Stage, string> = {
  beginner: '入门',
  elementary: '初级',
  intermediate: '中级',
  advanced: '高级'
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
  boss: 'BOSS'
}

export const DIFFICULTY_TONE: Record<Difficulty, string> = {
  easy: 'border-success-line bg-success-soft text-success',
  medium: 'border-info-line bg-info-soft text-info',
  hard: 'border-violet-line bg-violet-soft text-violet',
  boss: 'border-warning-line bg-warning-soft text-accent-text'
}

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number): string => value.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}

export function stageLabel(stage: Stage | null): string {
  return stage ? STAGE_LABELS[stage] : '未分阶段'
}

export function todayLocalDate(): string {
  const date = new Date()
  const pad = (value: number): string => value.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

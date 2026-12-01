import { readFile } from 'node:fs/promises'
import { gameConfigSchema, type GameConfig } from '@shared/schema/config'
import { resourcePath } from '../paths'

let cached: GameConfig | null = null

export async function initGameConfig(): Promise<GameConfig> {
  const text = await readFile(resourcePath('game-config.json'), 'utf8')
  const parsed = gameConfigSchema.safeParse(JSON.parse(text) as unknown)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('；')
    throw new Error(`游戏配置无效：${details}`)
  }
  cached = parsed.data
  return cached
}

export function getGameConfig(): GameConfig {
  if (!cached) throw new Error('游戏配置尚未加载')
  return cached
}

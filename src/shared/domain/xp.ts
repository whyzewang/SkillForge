import type { DataFile } from '../schema/data'

export function totalXp(data: Pick<DataFile, 'activity'>): number {
  return data.activity.reduce((sum, event) => sum + event.xpDelta, 0)
}

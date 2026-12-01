export type IdPrefix = 'dom' | 'node' | 'edge' | 'act'

export function createId(prefix: IdPrefix): string {
  const raw = globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
  return `${prefix}_${raw}`
}

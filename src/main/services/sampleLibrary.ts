import { readFile } from 'node:fs/promises'
import type { SampleLibrary } from '@shared/schema/data'
import { parseSampleLibrary } from '@shared/domain/validateGraph'
import { resourcePath } from '../paths'

let cached: SampleLibrary | null = null

export async function loadSampleLibrary(): Promise<SampleLibrary> {
  if (cached) return cached

  const text = await readFile(resourcePath('sample-library.json'), 'utf8')
  const parsed = parseSampleLibrary(JSON.parse(text) as unknown)
  if (!parsed.ok) {
    throw new Error(`示例技能库无效：${parsed.errors.join('；')}`)
  }
  cached = parsed.data
  return cached
}

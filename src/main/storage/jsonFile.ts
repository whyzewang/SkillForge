import { promises as fs } from 'node:fs'
import { dirname } from 'node:path'
import writeFileAtomic from 'write-file-atomic'

export async function readJsonFile(path: string): Promise<unknown | null> {
  try {
    const text = await fs.readFile(path, 'utf8')
    return JSON.parse(text) as unknown
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await fs.mkdir(dirname(path), { recursive: true })
  await writeFileAtomic(path, JSON.stringify(value, null, 2), {
    encoding: 'utf8',
    fsync: true
  })
}

export async function copyFileIfExists(source: string, target: string): Promise<boolean> {
  try {
    await fs.mkdir(dirname(target), { recursive: true })
    await fs.copyFile(source, target)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

export async function renameIfExists(source: string, target: string): Promise<boolean> {
  try {
    await fs.rename(source, target)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

const NOISE_WORDS = [
  '今天',
  '昨天',
  '前天',
  '刚刚',
  '刚才',
  '我们',
  '的',
  '了',
  '学习了',
  '学习',
  '看完了',
  '看完',
  '看了',
  '复习了',
  '复习',
  '读完了',
  '读完',
  '读了',
  '练习了',
  '练习',
  '做完了',
  '做完',
  '完成了',
  '完成',
  '一部分',
  '一节',
  '关于',
  '有关',
  '这个',
  '那个',
  '我'
].sort((a, b) => b.length - a.length)

export interface NormalizedText {
  text: string
  compact: string
  features: string[]
}

function extractFeatures(text: string): string[] {
  const features: string[] = []

  for (const token of text.match(/[a-z0-9+#]+/g) ?? []) {
    features.push(token)
  }

  for (const run of text.match(/\p{Script=Han}+/gu) ?? []) {
    if (run.length === 1) {
      features.push(run)
      continue
    }
    for (let i = 0; i < run.length - 1; i += 1) {
      features.push(run.slice(i, i + 2))
    }
  }

  return features
}

export function normalizeText(
  input: string,
  options: { stripNoise?: boolean } = {}
): NormalizedText {
  let text = input.normalize('NFKC').toLowerCase()
  text = text.replace(/[\s　]+/g, ' ')

  if (options.stripNoise !== false) {
    for (const word of NOISE_WORDS) {
      text = text.split(word).join(' ')
    }
  }

  text = text.replace(/[^\p{L}\p{N}+#]+/gu, ' ').replace(/\s+/g, ' ').trim()
  const compact = text.replace(/\s+/g, '')

  return { text, compact, features: extractFeatures(text) }
}

export function diceCoefficient(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let intersection = 0
  for (const item of a) {
    if (b.has(item)) intersection += 1
  }
  return (2 * intersection) / (a.size + b.size)
}

export function containment(features: string[], other: Set<string>): number {
  if (features.length === 0) return 0
  let hits = 0
  for (const feature of features) {
    if (other.has(feature)) hits += 1
  }
  return hits / features.length
}

export function isLiteralHit(queryCompact: string, fieldCompact: string): boolean {
  if (queryCompact.length < 2 || fieldCompact.length < 2) return false
  return queryCompact.includes(fieldCompact) || fieldCompact.includes(queryCompact)
}

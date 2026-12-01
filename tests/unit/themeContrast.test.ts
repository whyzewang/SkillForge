import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function luminance(hex: string): number {
  const clean = hex.replace('#', '')
  const channels = [0, 2, 4].map((offset) =>
    Number.parseInt(clean.slice(offset, offset + 2), 16) / 255
  )
  const linear = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  )
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground)
  const b = luminance(background)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}

function extractBlock(css: string, startMarker: string, endMarker: string): string {
  const start = css.indexOf(startMarker)
  const end = css.indexOf(endMarker)
  if (start < 0 || end < 0 || end <= start) throw new Error(`block not found: ${startMarker}`)
  return css.slice(start, end)
}

function variables(block: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const match of block.matchAll(/--sf-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    result[match[1]] = match[2]
  }
  return result
}

const css = readFileSync(resolve('src/renderer/src/styles/globals.css'), 'utf8')
const dark = variables(
  extractBlock(css, ':root,', 'html[data-theme="light"]')
)
const light = variables(
  extractBlock(css, 'html[data-theme="light"]', 'html,\nbody')
)

describe('theme contrast', () => {
  it.each([
    ['dark', dark],
    ['light', light]
  ])('%s theme text tokens meet contrast targets', (_name, tokens) => {
    const surface = tokens.surface
    expect(surface).toBeTruthy()
    const minimums: Array<[string, number]> = [
      ['fg', 10],
      ['fg-secondary', 7],
      ['fg-muted', 4.5],
      ['fg-subtle', 4.5],
      ['accent-text', 4.5],
      ['success', 4.5],
      ['info', 4.5],
      ['warning', 4.5],
      ['warm', 4.5],
      ['danger', 4.5],
      ['violet', 4.5]
    ]
    for (const [token, minimum] of minimums) {
      expect(tokens[token], `${token} missing`).toBeTruthy()
      const ratio = contrast(tokens[token], surface)
      expect(ratio, `${token} on surface = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(minimum)
    }
  })

  it.each([
    ['dark', dark],
    ['light', light]
  ])('%s primary button contrast', (_name, tokens) => {
    const ratio = contrast(tokens['accent-ink'], tokens.accent)
    expect(ratio).toBeGreaterThanOrEqual(7)
  })
})

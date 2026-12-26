import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildCss } from './css.ts'
import { color } from './index.ts'

function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe.each(['light', 'dark'] as const)('%s theme', (name) => {
  const t = color[name]
  const text = [
    'text',
    'text-secondary',
    'text-tertiary',
    'accent',
    'positive',
    'warning',
    'negative',
  ] as const
  it.each(text)('%s is readable on every background', (token) => {
    for (const bg of [t.canvas, t.surface, t.sunken])
      expect(contrast(t[token], bg)).toBeGreaterThanOrEqual(4.5)
  })
  it('text on accent fills is readable, including on hover', () => {
    expect(contrast(t['on-accent'], t.accent)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t['on-accent'], t['accent-hover'])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.accent, t['accent-soft'])).toBeGreaterThanOrEqual(4.5)
  })
  it('control borders are visible', () => {
    for (const bg of [t.canvas, t.surface])
      expect(contrast(t['border-control'], bg)).toBeGreaterThanOrEqual(3)
  })
})

it('theme.css is up to date (run `pnpm tokens`)', () => {
  expect(readFileSync(new URL('../theme.css', import.meta.url), 'utf8')).toBe(buildCss())
})

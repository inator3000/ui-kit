import assert from './support/assert.mjs'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const cssHexToken = (css, token) => {
  const match = css.match(new RegExp(`--${token}:(#[0-9a-f]{6})`, 'i'))
  assert.ok(match, `Missing --${token}`)
  return match[1]
}

const relativeLuminance = (hex) => {
  const channels = hex.match(/[0-9a-f]{2}/gi).map((value) => Number.parseInt(value, 16) / 255)
  const linear = channels.map((value) => (
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  ))
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

const contrastRatio = (foreground, background) => {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background))
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background))
  return (lighter + 0.05) / (darker + 0.05)
}

test('secondary text tokens stay readable across shared surfaces', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')
  const dim = cssHexToken(css, 'inator-color-text-dim')
  const muted = cssHexToken(css, 'inator-color-text-muted')
  const surfaces = [
    cssHexToken(css, 'color-surface-0'),
    cssHexToken(css, 'color-surface-1'),
    cssHexToken(css, 'color-surface-inset'),
    cssHexToken(css, 'color-surface-raised'),
    cssHexToken(css, 'color-surface-2'),
    cssHexToken(css, 'color-surface-raised-card'),
  ]

  for (const surface of surfaces) {
    assert.ok(contrastRatio(dim, surface) >= 4.5, `${dim} is too faint on ${surface}`)
    assert.ok(contrastRatio(muted, surface) >= 4.5, `${muted} is too faint on ${surface}`)
  }
  assert.ok(relativeLuminance(muted) > relativeLuminance(dim), 'muted should remain above dim')
})

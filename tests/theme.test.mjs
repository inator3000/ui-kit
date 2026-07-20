import assert from 'node:assert/strict'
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
    cssHexToken(css, 'color-surface-2'),
  ]

  for (const surface of surfaces) {
    assert.ok(contrastRatio(dim, surface) >= 4.5, `${dim} is too faint on ${surface}`)
    assert.ok(contrastRatio(muted, surface) >= 4.5, `${muted} is too faint on ${surface}`)
  }
  assert.ok(relativeLuminance(muted) > relativeLuminance(dim), 'muted should remain above dim')
})

test('shared theme lets modal surfaces cap long select menus', async () => {
  const javascript = await readFile(new URL('../dist/index.js', import.meta.url), 'utf8')

  assert.match(
    javascript,
    /min\(calc\(var\(--n-option-height\) \* var\(--inator-select-menu-rows, 7\.6\)\), var\(--inator-select-menu-max-height, 100vh\)\)/,
  )
})

test('modal surfaces provide a viewport-aware select menu cap', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')

  assert.match(css, /--inator-select-menu-rows:5\.5/)
  assert.match(css, /--inator-select-menu-max-height:38dvh/)
})

test('modal selects use the same control surface as modal inputs', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')

  assert.match(
    css,
    /--inator-modal-control-background:(?:#ffffff0d|rgba\(255,255,255,\.05\))/,
  )
  assert.match(
    css,
    /--inator-modal-control-disabled-background:(?:#ffffff04|rgba\(255,255,255,\.015\))/,
  )
  assert.match(
    css,
    /--inator-modal-control-boundary:(?:#fff1|#ffffff11|rgba\(255,255,255,\.065\))/,
  )
  assert.match(
    css,
    /--inator-modal-control-placeholder:(?:#ffffff80|rgba\(255,255,255,\.5\))/,
  )
  assert.match(css, /\.inator-modal-card \.n-base-selection-label/)
  assert.match(css, /\.inator-modal-card \.n-base-selection-tags/)
  assert.match(css, /\.inator-modal-surface \.n-base-selection-label/)
  assert.match(css, /\.inator-modal-surface \.n-base-selection-tags/)
  assert.match(css, /box-shadow:inset 0 0 0 1px var\(--inator-modal-control-boundary\)/)
  assert.match(css, /\.n-base-selection:not\(\.n-base-selection--disabled\) \.n-base-suffix__arrow/)
  assert.match(
    css,
    /\.inator-modal-card div\.n-base-selection-input,[^{]*\.inator-modal-surface div\.n-base-selection-input\{[^}]*align-self:stretch[^}]*align-items:center[^}]*display:flex/,
  )
  assert.match(
    css,
    /\.inator-modal-card \.n-base-selection-input__content,[^{]*\.inator-modal-surface \.n-base-selection-input__content\{[^}]*align-items:center[^}]*height:100%[^}]*line-height:1[^}]*display:flex/,
  )
  assert.match(
    css,
    /\.inator-modal-card \.inator-modal-select--optical-uppercase \.n-base-selection-input__content,[^{]*\.inator-modal-surface \.inator-modal-select--optical-uppercase \.n-base-selection-input__content\{[^}]*transform:translateY\(var\(--inator-modal-select-uppercase-offset-y,2\.4px\)\)/,
  )
  assert.doesNotMatch(
    css,
    /\.inator-modal-card \.n-base-selection-input__content,[^{]*\.inator-modal-surface \.n-base-selection-input__content\{[^}]*transform:/,
  )
  assert.doesNotMatch(css, /\.inator-modal-card \.n-base-selection\{[^}]*background:/)
  assert.doesNotMatch(css, /\.inator-modal-surface \.n-base-selection\{[^}]*background:/)
})

test('custom modal controls and footer actions share modal geometry', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')

  assert.match(css, /\.inator-modal-card \.inator-modal-control-surface/)
  assert.match(css, /\.inator-modal-surface \.inator-modal-control-surface/)
  assert.match(
    css,
    /\.inator-modal-footer__actions>\.ak-soft-button,[^{]*\.inator-modal-footer__actions>\.ak-action-button\{[^}]*height:36px/,
  )
})

test('shared segmented picker owns typography, responsive density, and semantics', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')
  const javascript = await readFile(new URL('../dist/index.js', import.meta.url), 'utf8')

  assert.match(css, /inator-segmented-picker__option/)
  assert.match(css, /font-size:var\(--inator-font-body,13px\)/)
  assert.match(css, /color:var\(--color-text-muted,#a0a0a8\)/)
  assert.match(css, /@media \((?:max-width:520px|width<=520px)\)/)
  assert.match(css, /inator-segmented-picker--hide-mobile-indicators/)
  assert.match(javascript, /radiogroup/)
  assert.match(javascript, /aria-checked/)
})

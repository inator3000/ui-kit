import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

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

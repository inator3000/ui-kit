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

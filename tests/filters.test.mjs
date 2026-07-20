import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('shared filter toolbar owns search and responsive geometry', async () => {
  const [toolbar, search, exports] = await Promise.all([
    readFile(new URL('../src/components/FilterToolbar.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/SearchInput.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/index.ts', import.meta.url), 'utf8'),
  ])

  assert.match(toolbar, /<SearchInput/)
  assert.match(toolbar, /<FilterPopover/)
  assert.match(toolbar, /defineModel<string>\('search'/)
  assert.match(toolbar, /defineModel<boolean>\('showFilters'/)
  assert.match(search, /<n-input/)
  assert.match(search, /SearchOutline/)
  assert.match(exports, /FilterToolbar/)
  assert.match(exports, /FilterField/)
  assert.match(exports, /SearchInput/)
})

test('shared filter fields and popover own labels, split ranges and control surfaces', async () => {
  const [field, popover] = await Promise.all([
    readFile(new URL('../src/components/FilterField.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/FilterPopover.vue', import.meta.url), 'utf8'),
  ])

  assert.match(field, /role="group"/)
  assert.match(field, /columns-\$\{columns\}/)
  assert.match(field, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
  assert.match(popover, /--inator-filter-control-background/)
  assert.match(popover, /\.inator-filter-popover \.n-input/)
  assert.match(popover, /\.inator-filter-popover \.n-base-selection/)
})

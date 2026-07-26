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

test('shared filter fields own labels, split ranges and control surfaces', async () => {
  const [field, popover] = await Promise.all([
    readFile(new URL('../src/components/FilterField.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/FilterPopover.vue', import.meta.url), 'utf8'),
  ])

  assert.match(field, /role="group"/)
  assert.match(field, /columns-\$\{columns\}/)
  assert.match(field, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
  assert.match(field, /--inator-filter-control-background/)
  assert.match(field, /\.inator-filter-field \.n-input/)
  assert.match(field, /\.inator-filter-field \.n-base-selection/)
  assert.doesNotMatch(popover, /\.inator-filter-popover \.n-input/)
  assert.doesNotMatch(popover, /\.inator-filter-popover \.n-base-selection/)
})

test('active filter badge fits every shared button size without changing toolbar height', async () => {
  const popover = await readFile(
    new URL('../src/components/FilterPopover.vue', import.meta.url),
    'utf8',
  )

  assert.match(popover, /\.inator-filter-popover__count\s*\{[\s\S]*?box-sizing:\s*border-box;/)
  assert.match(popover, /\.inator-filter-popover__count\s*\{[\s\S]*?min-width:\s*16px;/)
  assert.match(popover, /\.inator-filter-popover__count\s*\{[\s\S]*?height:\s*16px;/)
  assert.match(popover, /\.inator-filter-popover__count\s*\{[\s\S]*?vertical-align:\s*text-bottom;/)
  assert.doesNotMatch(popover, /\.inator-filter-popover__count\s*\{[\s\S]*?height:\s*18px;/)
})

test('segmented pickers inherit filter surfaces before modal fallbacks', async () => {
  const picker = await readFile(new URL('../src/components/SegmentedPicker.vue', import.meta.url), 'utf8')

  assert.match(picker, /--inator-filter-control-background/)
  assert.match(picker, /--inator-filter-control-boundary/)
  assert.match(picker, /--inator-filter-control-disabled-background/)
})

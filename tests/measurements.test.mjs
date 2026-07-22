import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const component = name => readFile(
  new URL(`../src/components/${name}.vue`, import.meta.url),
  'utf8',
)

test('measurement explorer reports its active group for contextual host actions', async () => {
  const explorer = await component('MeasurementExplorer')

  assert.match(explorer, /'update:activeGroupId': \[groupId: EntityId \| null\]/)
  assert.match(explorer, /\(groupId\) => emit\('update:activeGroupId', groupId\)/)
  assert.match(explorer, /\{ immediate: true, flush: 'sync' \}/)
})

test('measurement event modal prefers the host-provided group before fallbacks', async () => {
  const modal = await component('MeasurementEventModal')

  assert.match(modal, /groups\.value\.find\(\(item\) => item\.id === props\.initialGroupId\)/)
  assert.match(modal, /\?\? groups\.value\.find\(\(item\) => item\.key === 'weight'\)/)
})

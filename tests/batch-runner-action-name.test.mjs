import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// After the harness: Vue must see its document when it is first evaluated.
const { h, ref } = await import('vue')

const { default: BatchRunnerCore } = await loadModule('/src/components/BatchRunnerCore.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const ACTIONS = [
  { label: 'Check validity', value: 'check' },
  { label: 'Delete', value: 'delete' },
]

function actionSelect() {
  const select = document.querySelector('.inator-batch-runner__action-select')
  assert.ok(select, 'the action select is rendered')
  return select
}

for (const [state, action] of [['with no action chosen', null], ['with an action chosen', 'check']]) {
  test(`BatchRunner: the action select is announced by name when Tab lands on it, ${state}`, async () => {
    mounted = mount(BatchRunnerCore, { selectedCount: 2, actions: ACTIONS, action })
    await settle()

    const stops = tabStops(actionSelect())
    assert.equal(stops.length, 1)
    stops[0].focus()
    assert.equal(accessibleName(document.activeElement), 'Batch action')
  })
}

test('BatchRunner: the filter field of the action select, which takes focus once it opens, has the name too', async () => {
  mounted = mount(BatchRunnerCore, { selectedCount: 2, actions: ACTIONS, action: null })
  await settle()

  const fields = actionSelect().querySelectorAll('input')
  assert.equal(fields.length, 1)
  assert.equal(accessibleName(fields[0]), 'Batch action')
})

test('BatchRunner: an action select that was disabled when it appeared is named once it is enabled', async () => {
  const disabled = ref(true)
  mounted = mount({
    render: () => h(BatchRunnerCore, { selectedCount: 2, actions: ACTIONS, action: 'check', disabled: disabled.value }),
  })
  await settle()
  assert.deepEqual(tabStops(actionSelect()), [])

  disabled.value = false
  await settle()

  const stops = tabStops(actionSelect())
  assert.equal(stops.length, 1)
  assert.equal(accessibleName(stops[0]), 'Batch action')
})

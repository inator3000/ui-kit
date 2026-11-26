import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// Columns pins (thinginator3000, Misaka 2026-11-26): with `pinned` each
// shown column has a pin toggle; a pinned one is listed first (after the
// held Name, which has none), at most `maxPinned` of them, each part moving
// inside itself; a picker without `pinned` has no toggles, as before.
const { ColumnPicker, pinnedOrder } = await loadModule('/dist/v2.js')
const { h, reactive, createApp } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const options = [
  { key: 'name', label: 'Name', locked: true, held: true },
  { key: 'class', label: 'Class' },
  { key: 'status', label: 'Status' },
  { key: 'maker', label: 'Maker' },
  { key: 'price', label: 'Price' },
]

function mountPicker(state, extra = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(ColumnPicker, {
      modelValue: state.keys,
      options,
      ...(state.pinned === undefined ? {} : { pinned: state.pinned }),
      ...extra,
      'onUpdate:modelValue': (keys) => { state.keys = keys; state.events.push(['keys', keys]) },
      'onUpdate:pinned': (keys) => { state.pinned = keys; state.events.push(['pinned', keys]) },
    }),
  })
  app.mount(root)
  mounted = { unmount() { app.unmount(); root.remove() } }
}
async function open() {
  document.querySelector('.ik-column-picker__button').click()
  await settle()
}
const listed = () => [...document.querySelectorAll('.ik-column-picker__row')].map(row => row.dataset.key)
const tool = (key, name) => document.querySelector(`.ik-column-picker__row[data-key="${key}"] [data-tool="${name}"]`)
const press = async (key, name) => { tool(key, name).click(); await settle() }

test('without `pinned` the panel has no pin toggles and keeps the order it is given', async () => {
  const state = reactive({ keys: ['class', 'name', 'status'], events: [] })
  mountPicker(state)
  await open()
  assert.equal(document.querySelectorAll('[data-tool="pin"]').length, 0)
  assert.deepEqual(listed(), ['name', 'class', 'status'], 'a held column is listed first')
})

test('pinned columns are listed after the held Name and before the rest; Name has no toggle', async () => {
  const state = reactive({ keys: ['name', 'class', 'status', 'maker', 'price'], pinned: ['price'], events: [] })
  mountPicker(state)
  await open()
  assert.deepEqual(listed(), ['name', 'price', 'class', 'status', 'maker'])
  assert.equal(tool('name', 'pin'), null, 'Name is held anyway')
  assert.equal(tool('price', 'pin').getAttribute('aria-pressed'), 'true')
  assert.equal(tool('class', 'pin').getAttribute('aria-pressed'), 'false')
  assert.equal(tool('class', 'pin').getAttribute('aria-label'), 'Pin Class')
})

test('a pin moves the column last among the pinned; an unpin moves it first among the rest', async () => {
  const state = reactive({ keys: ['name', 'class', 'status', 'maker', 'price'], pinned: ['price'], events: [] })
  mountPicker(state)
  await open()
  await press('maker', 'pin')
  assert.deepEqual(state.pinned, ['price', 'maker'])
  assert.deepEqual(state.keys, ['name', 'price', 'maker', 'class', 'status'])
  assert.deepEqual(listed(), ['name', 'price', 'maker', 'class', 'status'])
  assert.equal(document.activeElement, tool('maker', 'pin'), 'the focus stays on the toggle as its row moves')
  await press('price', 'pin')
  assert.deepEqual(state.pinned, ['maker'])
  assert.deepEqual(state.keys, ['name', 'maker', 'price', 'class', 'status'])
})

test('at two pinned the others pin nothing and say why', async () => {
  const state = reactive({ keys: ['name', 'class', 'status', 'maker', 'price'], pinned: ['status', 'price'], events: [] })
  mountPicker(state)
  await open()
  const toggle = tool('class', 'pin')
  assert.equal(toggle.getAttribute('aria-disabled'), 'true')
  assert.equal(toggle.getAttribute('aria-description'), 'At most 2 pinned')
  await press('class', 'pin')
  assert.deepEqual(state.events, [], 'nothing changed')
  assert.equal(tool('status', 'pin').getAttribute('aria-disabled'), null, 'a pinned one still unpins')
})

test('`maxPinned` sets the limit', async () => {
  const state = reactive({ keys: ['name', 'class', 'status'], pinned: ['class'], events: [] })
  mountPicker(state, { maxPinned: 1 })
  await open()
  assert.equal(tool('status', 'pin').getAttribute('aria-disabled'), 'true')
})

test('each part moves inside itself: a pinned column cannot go below the rest, nor another above the pinned', async () => {
  const state = reactive({ keys: ['name', 'class', 'status', 'maker', 'price'], pinned: ['status', 'price'], events: [] })
  mountPicker(state)
  await open()
  assert.deepEqual(listed(), ['name', 'status', 'price', 'class', 'maker'])
  assert.equal(tool('name', 'up').disabled, true)
  assert.equal(tool('name', 'down').disabled, true, 'Name stays first')
  assert.equal(tool('status', 'up').disabled, true)
  assert.equal(tool('price', 'down').disabled, true)
  assert.equal(tool('class', 'up').disabled, true)
  await press('status', 'down')
  assert.deepEqual(state.keys, ['name', 'price', 'status', 'class', 'maker'])
  assert.deepEqual(state.pinned, ['status', 'price'], 'the pins are unchanged')
})

test('removing a pinned column unpins it', async () => {
  const state = reactive({ keys: ['name', 'class', 'status'], pinned: ['status'], events: [] })
  mountPicker(state)
  await open()
  await press('status', 'remove')
  assert.deepEqual(state.pinned, [])
  assert.deepEqual(state.keys, ['name', 'class'])
})

test('pinnedOrder puts the held, then the pinned, then the rest, and drops pins not shown', () => {
  assert.deepEqual(
    pinnedOrder(['class', 'name', 'status', 'price'], ['price', 'gone'], ['name']),
    { keys: ['name', 'price', 'class', 'status'], pinned: ['price'], held: 1 },
  )
  assert.deepEqual(pinnedOrder(['b', 'a'], []), { keys: ['b', 'a'], pinned: [], held: 0 })
})

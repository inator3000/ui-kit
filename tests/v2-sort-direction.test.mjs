import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// The sort direction is one arrow, not an Asc/Desc pair (Misaka, item 15):
// ↑ while ascending, ↓ while descending; its name and title say the way it
// sorts now, and a press asks for the other way.
const { SortDirectionButton } = await loadModule('/dist/v2.js')
const { createApp, h, reactive } = await import('vue')
after(closeDom)

function mount(state, props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(SortDirectionButton, { modelValue: state.dir, 'onUpdate:modelValue': (v) => { state.dir = v }, ...props }) })
  app.mount(root)
  return { app, button: () => root.querySelector('button') }
}

test('one arrow names the direction and a press turns it', async () => {
  const state = reactive({ dir: 'asc' })
  const { app, button } = mount(state)
  await settle()
  assert.equal(button().getAttribute('aria-label'), 'Sort ascending')
  assert.equal(button().getAttribute('title'), 'Sort ascending')
  assert.equal(button().querySelector('.ik-button__label'), null, 'an arrow, no Asc/Desc words')
  assert.ok(button().querySelector('.ik-button__icon svg'), 'an arrow')
  const up = button().querySelector('svg').innerHTML
  button().click()
  await settle()
  assert.equal(state.dir, 'desc')
  assert.equal(button().getAttribute('aria-label'), 'Sort descending')
  assert.notEqual(button().querySelector('svg').innerHTML, up, 'the arrow turns')
  button().click()
  await settle()
  assert.equal(state.dir, 'asc')
  app.unmount()
})

test('the names come from the props', async () => {
  const state = reactive({ dir: 'desc' })
  const { app, button } = mount(state, { ascendingLabel: 'За зростанням', descendingLabel: 'За спаданням' })
  await settle()
  assert.equal(button().getAttribute('aria-label'), 'За спаданням')
  app.unmount()
})

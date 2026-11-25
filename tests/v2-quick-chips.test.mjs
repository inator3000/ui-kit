import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// Quick picks under a field (thinginator's Bought on: Today / Yesterday, its
// warranty: +1y / +2y): each chip a button that sets the field to its value,
// the one holding the field's value pressed, the field still the control.
const { QuickChips } = await loadModule('/dist/v2.js')
const { createApp, h, reactive } = await import('vue')
after(closeDom)

const options = [
  { label: 'Today', value: '2026-11-25', title: '25 Nov 2026' },
  { label: 'Yesterday', value: '2026-11-24' },
  { label: '+1y', value: '2027-11-25', ariaLabel: '+1y: warranty for 1 year' },
]

function mount(state, props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () =>
      h(QuickChips, {
        options,
        modelValue: state.value,
        'onUpdate:modelValue': (value) => {
          state.value = value
          state.sets += 1
        },
        ...props,
      }),
  })
  app.mount(root)
  return { app, root }
}
const chips = (root) => [...root.querySelectorAll('button')]

test('a group of buttons, named, each with its word, tooltip and accessible name', async () => {
  const state = reactive({ value: null, sets: 0 })
  const { app, root } = mount(state, { label: 'Quick dates', hint: 'counted from today' })
  await settle()
  const group = root.querySelector('[role="group"]')
  assert.equal(group.getAttribute('aria-label'), 'Quick dates')
  assert.deepEqual(chips(root).map((chip) => chip.textContent.trim()), ['Today', 'Yesterday', '+1y'])
  assert.deepEqual(chips(root).map((chip) => chip.type), ['button', 'button', 'button'])
  assert.equal(chips(root)[0].title, '25 Nov 2026')
  assert.equal(chips(root)[2].getAttribute('aria-label'), '+1y: warranty for 1 year')
  assert.equal(chips(root)[1].hasAttribute('aria-label'), false)
  assert.match(group.textContent, /counted from today/)
  app.unmount()
})

test('a press sets the field to the chip’s value, and that chip shows pressed', async () => {
  const state = reactive({ value: null, sets: 0 })
  const { app, root } = mount(state)
  await settle()
  assert.deepEqual(chips(root).map((chip) => chip.getAttribute('aria-pressed')), ['false', 'false', 'false'])
  chips(root)[1].click()
  await settle()
  assert.equal(state.value, '2026-11-24')
  assert.deepEqual(chips(root).map((chip) => chip.getAttribute('aria-pressed')), ['false', 'true', 'false'])
  app.unmount()
})

test('a value no chip holds, typed into the field, leaves every chip unpressed', async () => {
  const state = reactive({ value: '2020-01-01', sets: 0 })
  const { app, root } = mount(state)
  await settle()
  assert.deepEqual(chips(root).map((chip) => chip.getAttribute('aria-pressed')), ['false', 'false', 'false'])
  app.unmount()
})

test('disabled: no chip sets anything', async () => {
  const state = reactive({ value: null, sets: 0 })
  const { app, root } = mount(state, { disabled: true })
  await settle()
  for (const chip of chips(root)) {
    assert.equal(chip.disabled, true)
    chip.click()
  }
  await settle()
  assert.equal(state.sets, 0)
  app.unmount()
})

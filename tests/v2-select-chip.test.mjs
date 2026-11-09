import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle, tabStops } from './support/dom.mjs'

// A v2 SelectChip is a button named by its label and the chosen word, with
// a listbox of options: the chosen one selected, a disabled one skipped by
// the arrows, the row's words `menuLabel` where there is one; a choice
// closes the list, gives focus back to the pill and then emits
// `update:modelValue` (nothing for the option already chosen); Escape
// closes and refocuses; disabled, nothing opens. happy-dom has no Popover
// API and no layout, so where the list lands is the browser test.
const { SelectChip } = await loadModule('/dist/v2.js')
const { h, reactive, createApp } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const options = [
  { value: 'name', label: 'Name' },
  { value: 'added', label: 'Added', menuLabel: 'Recently added' },
  { value: 'price', label: 'Price', disabled: true },
  { value: null, label: 'Any' },
]

function mountChip(state, props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(SelectChip, {
      modelValue: state.value,
      options,
      ariaLabel: 'Sort by',
      'onUpdate:modelValue': (value) => { state.value = value; state.emitted.push(value) },
      ...props,
    }),
  })
  app.mount(root)
  return { unmount() { app.unmount(); root.remove() } }
}

const pill = () => document.querySelector('.ik-select-chip__button')
const listbox = () => document.querySelector('.ik-select-chip [role="listbox"]')
const rows = () => [...document.querySelectorAll('.ik-select-chip [role="option"]')]
const key = (element, k) => element.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))

test('the pill is named by the label and the chosen word, controls a listbox, and shows the short word while the rows say the long one', async () => {
  const state = reactive({ value: 'added', emitted: [] })
  mounted = mountChip(state)
  await settle()
  const button = pill()
  assert.equal(button.tagName, 'BUTTON')
  assert.equal(button.getAttribute('aria-label'), 'Sort by: Added')
  assert.equal(button.getAttribute('aria-haspopup'), 'listbox')
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.equal(button.getAttribute('aria-controls'), listbox().id)
  assert.equal(listbox().getAttribute('aria-label'), 'Sort by')
  assert.equal(button.querySelector('.ik-select-chip__label').textContent.trim(), 'Added', 'the short word on the pill')
  assert.deepEqual(rows().map(r => r.textContent.trim()), ['Name', 'Recently added', 'Price', 'Any'], 'menuLabel in the list')
  assert.deepEqual(rows().map(r => r.getAttribute('aria-selected')), ['false', 'true', 'false', 'false'])
  assert.equal(rows()[2].disabled, true)
  assert.deepEqual(tabStops(document.body), [button], 'the pill is the one Tab stop: the rows are reached by the arrows')
  state.value = null
  await settle()
  assert.equal(button.getAttribute('aria-label'), 'Sort by: Any', 'a null value is an option too')
})

test('a click opens the list with the chosen row focused; the arrows wrap and skip a disabled row; a choice closes, refocuses the pill, then emits', async () => {
  const state = reactive({ value: 'added', emitted: [] })
  mounted = mountChip(state)
  await settle()
  const button = pill()
  button.click()
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.ok(document.querySelector('.ik-select-chip').classList.contains('ik-select-chip--open'))
  assert.equal(document.activeElement, rows()[1], 'the chosen row has focus')
  key(document.activeElement, 'ArrowDown')
  assert.equal(document.activeElement, rows()[3], 'the disabled row is skipped')
  key(document.activeElement, 'ArrowDown')
  assert.equal(document.activeElement, rows()[0], 'wrapping')
  key(document.activeElement, 'End')
  assert.equal(document.activeElement, rows()[3])
  key(document.activeElement, 'Home')
  assert.equal(document.activeElement, rows()[0])
  rows()[0].click()
  assert.equal(document.activeElement, button, 'focus is back on the pill before the application hears of it')
  assert.deepEqual(state.emitted, [], 'not emitted yet')
  await settle()
  assert.deepEqual(state.emitted, ['name'])
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.equal(button.getAttribute('aria-label'), 'Sort by: Name')
})

test('choosing the option already chosen emits nothing; Escape closes and refocuses; ArrowDown on the pill opens with the chosen row, ArrowUp with the last', async () => {
  const state = reactive({ value: 'name', emitted: [] })
  mounted = mountChip(state)
  await settle()
  const button = pill()
  button.click()
  await settle()
  rows()[0].click()
  await settle()
  assert.deepEqual(state.emitted, [], 'nothing for the same value')
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'but the list closed')
  key(button, 'ArrowDown')
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.equal(document.activeElement, rows()[0], 'the chosen row')
  key(document.activeElement, 'Escape')
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'Escape closes')
  assert.equal(document.activeElement, button, 'and refocuses the pill')
  key(button, 'ArrowUp')
  await settle()
  assert.equal(document.activeElement, rows()[3], 'ArrowUp opens on the last row')
  key(document.activeElement, 'Tab')
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'Tab closes')
})

test('disabled, the pill is inert and nothing opens; a placeholder stands while no option has the value', async () => {
  const state = reactive({ value: 'nowhere', emitted: [] })
  mounted = mountChip(state, { disabled: true, placeholder: 'Sort…' })
  await settle()
  const button = pill()
  assert.equal(button.disabled, true)
  assert.equal(button.getAttribute('aria-label'), 'Sort by', 'no word while nothing is chosen')
  assert.equal(button.querySelector('.ik-select-chip__label').textContent.trim(), 'Sort…')
  button.click()
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.deepEqual(tabStops(document.body), [], 'nothing for Tab')
})

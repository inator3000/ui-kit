import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// A v2 FilterButton (2.59.0) is FilterToolbar's Filters button and panel on
// their own, for a list with no search: in a card's or a page header's
// `#actions` (the root's FilterPopover on its own, healthinator's condition
// activity, cheatinator's sessions). It names its panel and says how many
// filters are set, opens on a press or on `v-model:show`, Escape closes it
// with focus back on the button, and Reset emits `reset`. On a phone the
// panel is a sheet with Reset and Done.
const { FilterButton, FilterField, CardHeader } = await loadModule('/dist/v2.js')
const { createApp, h, reactive } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  window.happyDOM.setViewport({ width: 1280, height: 900 })
  await settle()
})

function mountInHeader(state, props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(CardHeader, { title: 'Condition activity' }, {
      actions: () => h(FilterButton, {
        show: state.show,
        'onUpdate:show': (value) => { state.show = value },
        activeCount: state.active,
        onReset: () => { state.resets += 1 },
        ...props,
      }, () => h(FilterField, { label: 'Activity' }, () => h('input', { id: 'activity' }))),
    }),
  })
  app.mount(root)
  return { unmount() { app.unmount(); root.remove() } }
}

const button = () => document.querySelector('.ik-filter-button > button')
const panel = () => document.querySelector('.ik-filter-toolbar__panel')

test('in a header it is a funnel that names its panel, says how many are set and opens on a press', async () => {
  const state = reactive({ show: false, active: 0, resets: 0 })
  mounted = mountInHeader(state)
  await settle()
  assert.ok(document.querySelector('.ik-card__actions .ik-filter-button'), 'it stands in the header\'s actions')
  assert.equal(button().getAttribute('aria-label'), 'Filters')
  assert.equal(button().getAttribute('aria-expanded'), 'false')
  assert.equal(button().getAttribute('aria-controls'), panel().id)
  assert.equal(panel().getAttribute('role'), 'group')
  assert.equal(panel().getAttribute('aria-label'), 'Filters')
  state.active = 2
  await settle()
  assert.equal(button().getAttribute('aria-label'), 'Filters, 2 active')
  button().click()
  await settle()
  assert.equal(state.show, true, 'a press sets v-model:show')
  assert.equal(document.activeElement, panel(), 'focus on the panel itself')
  assert.ok(panel().contains(document.querySelector('#activity')), 'the fields are in the panel')
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(state.show, false, 'Escape closes it')
  assert.equal(document.activeElement, button(), 'and focus is back on the button')
})

test('Reset emits reset and is disabled at zero; label and the other words come from the props', async () => {
  const state = reactive({ show: true, active: 1, resets: 0 })
  mounted = mountInHeader(state, { label: 'Фільтри', resetLabel: 'Показати все', filterButton: 'label' })
  await settle()
  assert.equal(button().textContent.replace(/\s+/g, ' ').trim(), 'Фільтри 1', 'the framed button says its label and count')
  assert.equal(panel().getAttribute('aria-label'), 'Фільтри')
  const reset = document.querySelector('.ik-filter-toolbar__reset')
  assert.equal(reset.textContent.trim(), 'Показати все')
  reset.click()
  state.active = 0
  await settle()
  assert.equal(state.resets, 1)
  assert.equal(reset.disabled, true)
})

test('size sets the button\'s size, the toolbar\'s large (36px) by default', async () => {
  const state = reactive({ show: false, active: 0, resets: 0 })
  mounted = mountInHeader(state)
  await settle()
  assert.ok(button().classList.contains('ik-button--large'), 'large by default')
  mounted.unmount()
  mounted = mountInHeader(state, { size: 'small' })
  await settle()
  assert.ok(button().classList.contains('ik-button--small'), 'small when asked')
  assert.ok(!button().classList.contains('ik-button--large'))
})

test('on a phone the panel is a sheet titled by the label, with Reset and Done', async () => {
  window.happyDOM.setViewport({ width: 390, height: 844 })
  const state = reactive({ show: false, active: 1, resets: 0 })
  mounted = mountInHeader(state, { doneLabel: 'Готово' })
  await settle()
  assert.equal(panel(), null, 'no popover on a phone')
  assert.equal(button().getAttribute('aria-haspopup'), 'dialog')
  button().click()
  await settle()
  const sheet = document.querySelector('dialog')
  assert.ok(sheet, 'a sheet')
  assert.match(sheet.textContent, /Filters/)
  const words = [...sheet.querySelectorAll('button')].map(b => b.textContent.trim())
  assert.ok(words.includes('Reset filters') && words.includes('Готово'), `Reset and Done in the sheet: ${words.join(', ')}`)
  ;[...sheet.querySelectorAll('button')].find(b => b.textContent.trim() === 'Готово').click()
  await settle()
  assert.equal(state.show, false, 'Done closes it')
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// A list's sort as one control (thinginator #292, Misaka 22:36): a group
// named Sort holding the field's chip and the direction's arrow, where a
// "Sort" caption, a chip and a loose arrow stood apart. Choosing a field and
// pressing the arrow each ask for their own value; a manual order has no arrow.
const { SortChip } = await loadModule('/dist/v2.js')
const { createApp, h, reactive } = await import('vue')
after(closeDom)

const options = [
  { value: 'name', label: 'Name' },
  { value: 'added', label: 'Added', menuLabel: 'Recently added' },
]

function mount(state, props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(SortChip, {
      options,
      field: state.field,
      direction: state.direction,
      'onUpdate:field': (v) => { state.field = v },
      'onUpdate:direction': (v) => { state.direction = v },
      ...props,
    }),
  })
  app.mount(root)
  return { app, root }
}

test('one group named Sort: the field says its word, the arrow its way', async () => {
  const state = reactive({ field: 'added', direction: 'desc' })
  const { app, root } = mount(state)
  await settle()
  const group = root.querySelector('[role="group"]')
  assert.equal(group.getAttribute('aria-label'), 'Sort')
  assert.equal(group.textContent.trim().startsWith('Sort'), false, 'no "Sort" caption in the pill')
  const chip = group.querySelector('.ik-select-chip__button')
  assert.equal(chip.getAttribute('aria-label'), 'Sort by: Added')
  assert.match(chip.textContent, /Added/)
  const arrow = group.querySelector('.ik-sort-direction')
  assert.equal(arrow.getAttribute('aria-label'), 'Sort descending')
  assert.equal(group.lastElementChild, arrow, 'the arrow is last, past the hairline')
  app.unmount()
})

test('the arrow turns the way in one press, the field stays', async () => {
  const state = reactive({ field: 'added', direction: 'desc' })
  const { app, root } = mount(state)
  await settle()
  root.querySelector('.ik-sort-direction').click()
  await settle()
  assert.deepEqual({ ...state }, { field: 'added', direction: 'asc' })
  assert.equal(root.querySelector('.ik-sort-direction').getAttribute('aria-label'), 'Sort ascending')
  app.unmount()
})

test('choosing a field asks for it, the way stays', async () => {
  const state = reactive({ field: 'added', direction: 'desc' })
  const { app, root } = mount(state)
  await settle()
  root.querySelector('.ik-select-chip__button').click()
  await settle()
  const name = [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent.trim() === 'Name')
  name.click()
  await settle()
  assert.deepEqual({ ...state }, { field: 'name', direction: 'desc' })
  app.unmount()
})

test('without a direction (a manual order) the pill is the field alone', async () => {
  const state = reactive({ field: 'name', direction: undefined })
  const { app, root } = mount(state)
  await settle()
  assert.equal(root.querySelector('.ik-sort-direction'), null)
  assert.equal(root.querySelector('.ik-sort-chip__divider'), null)
  assert.ok(root.querySelector('.ik-select-chip__button'))
  app.unmount()
})

test('names come from the props; a title lands on the pill', async () => {
  const state = reactive({ field: 'added', direction: 'asc' })
  const { app, root } = mount(state, { label: 'Сортування', fieldLabel: 'Сортувати за', ascendingLabel: 'За зростанням', title: 'Custom sort: sort:price' })
  await settle()
  const group = root.querySelector('[role="group"]')
  assert.equal(group.getAttribute('aria-label'), 'Сортування')
  assert.equal(group.getAttribute('title'), 'Custom sort: sort:price')
  assert.equal(group.querySelector('.ik-select-chip__button').getAttribute('aria-label'), 'Сортувати за: Added')
  assert.equal(group.querySelector('.ik-sort-direction').getAttribute('aria-label'), 'За зростанням')
  app.unmount()
})

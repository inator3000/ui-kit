import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// PageTabs: a dashboard's pages as tabs (dashinator3000's two strips, and
// thinginator3000's shared and own dashboards, 2026-11-17). The built
// package, as an application receives it.
const { PageTabs } = await loadModule('/dist/v2.js')
// After the DOM: Vue reads `document` as it loads.
const { defineComponent, h, reactive } = await import('vue')
useBuiltStyles()
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const SHARED = [
  { id: 'home', label: 'Home', group: 'shared' },
  { id: 'garage', label: 'Garage', group: 'shared' },
]
const OWN = [
  { id: 'mine', label: 'Mine', group: 'own', icon: 'user' },
  { id: 'wish', label: 'Wishes', group: 'own', icon: 'user' },
]

/** PageTabs with its v-model and `reorder` kept in `state`; `slots` passed on. */
async function show(props, slots) {
  const state = reactive({ open: props.modelValue ?? null, reorders: [] })
  const Host = defineComponent({
    setup: () => () => h(PageTabs, {
      ...props,
      modelValue: state.open,
      'onUpdate:modelValue': (id) => { state.open = id },
      onReorder: (group, ids) => state.reorders.push([group, ids]),
    }, slots),
  })
  mounted = mount(Host)
  await settle()
  return state
}

const tabs = () => [...document.querySelectorAll('[role="tab"]')]
const names = () => tabs().map(tab => tab.textContent.trim())

function key(target, name, init = {}) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }))
}

test('one tab draws no strip at all; showSingle draws it, with its tools', async () => {
  await show({ tabs: SHARED.slice(0, 1), modelValue: 'home' })
  assert.equal(document.querySelector('[role="tablist"]'), null)
  mounted.unmount()
  await show({ tabs: SHARED.slice(0, 1), modelValue: 'home', showSingle: true }, { tools: () => h('button', { class: 'add' }, 'Add page') })
  assert.deepEqual(names(), ['Home'])
  assert.equal(document.querySelector('.ik-page-tabs__tools .add')?.textContent, 'Add page')
})

test('two tabs are a tablist: the open one selected and the one Tab reaches, each controlling the panel', async () => {
  await show({ tabs: SHARED, modelValue: 'garage', panelId: 'board', ariaLabel: 'Dashboards' })
  const list = document.querySelector('[role="tablist"]')
  assert.equal(list.getAttribute('aria-label'), 'Dashboards')
  assert.deepEqual(tabs().map(tab => tab.getAttribute('aria-selected')), ['false', 'true'])
  assert.deepEqual(tabs().map(tab => tab.tabIndex), [-1, 0])
  assert.deepEqual(tabs().map(tab => tab.getAttribute('aria-controls')), ['board', 'board'])
  assert.notEqual(tabs()[0].id, tabs()[1].id)
})

test('groups stand together in their order, a divider between them, an own page with its icon', async () => {
  await show({ tabs: [OWN[0], ...SHARED, OWN[1]], modelValue: 'home', groups: ['shared', 'own'] })
  assert.deepEqual(names(), ['Home', 'Garage', 'Mine', 'Wishes'])
  const strip = document.querySelector('.ik-page-tabs__list')
  assert.deepEqual([...strip.children].map(child => child.classList.contains('ik-page-tabs__divider') ? '|' : child.children.length), [2, '|', 2])
  assert.ok(tabs()[2].querySelector('.ik-icon'), 'Mine has its icon')
  assert.equal(tabs()[0].querySelector('.ik-icon'), null, 'Home has none')
})

test('arrows, Home and End open the next, previous, first and last tab across groups and move the focus there', async () => {
  const state = await show({ tabs: [...SHARED, ...OWN], modelValue: 'garage' })
  tabs()[1].focus()
  key(tabs()[1], 'ArrowRight')
  await settle()
  assert.equal(state.open, 'mine')
  assert.equal(document.activeElement, tabs()[2])
  key(tabs()[2], 'End')
  await settle()
  assert.equal(state.open, 'wish')
  key(tabs()[3], 'ArrowRight')
  await settle()
  assert.equal(state.open, 'home', 'past the last: the first')
  key(tabs()[0], 'ArrowLeft')
  await settle()
  assert.equal(state.open, 'wish', 'before the first: the last')
  key(tabs()[3], 'Home')
  await settle()
  assert.equal(state.open, 'home')
  assert.equal(document.activeElement, tabs()[0])
  tabs()[1].click()
  await settle()
  assert.equal(state.open, 'garage')
})

test('Alt+arrows move a tab within its group when the tabs are reorderable, never into the next group', async () => {
  const state = await show({ tabs: [...SHARED, ...OWN], modelValue: 'home', reorderable: true })
  key(tabs()[0], 'ArrowRight', { altKey: true })
  await settle()
  assert.deepEqual(state.reorders, [['shared', ['garage', 'home']]])
  assert.equal(state.open, 'home', 'moving a tab does not open another')
  key(tabs()[1], 'ArrowRight', { altKey: true })
  key(tabs()[2], 'ArrowLeft', { altKey: true })
  await settle()
  assert.equal(state.reorders.length, 1, 'Garage is last of its group, Mine first of its own: nothing')
  key(tabs()[3], 'ArrowLeft', { altKey: true })
  await settle()
  assert.deepEqual(state.reorders.at(-1), ['own', ['wish', 'mine']])
})

test('without reorderable, Alt+arrows move nothing and open nothing', async () => {
  const state = await show({ tabs: SHARED, modelValue: 'home' })
  key(tabs()[0], 'ArrowRight', { altKey: true })
  await settle()
  assert.deepEqual(state.reorders, [])
  assert.equal(state.open, 'home')
})

test('the tab slot draws a tab its own way', async () => {
  await show({ tabs: SHARED, modelValue: 'home' }, { tab: ({ tab, active }) => h('b', `${tab.label}${active ? ' (open)' : ''}`) })
  assert.deepEqual(names(), ['Home (open)', 'Garage'])
})

test('a tab carries its whole name as its title, however long (the strip cuts it with an ellipsis)', async () => {
  const label = 'superlongpagename'.repeat(5)
  await show({ tabs: [...SHARED, { id: 'long', label, group: 'shared' }], modelValue: 'long' })
  const long = tabs().find(tab => tab.dataset.tabId === 'long')
  assert.equal(long.title, label)
  assert.equal(long.textContent.trim(), label)
  assert.equal(tabs()[0].title, 'Home')
})

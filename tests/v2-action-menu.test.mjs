import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// A v2 ActionMenu is a button with a menu: the button names the menu and
// says it has one and whether it is open; the menu's rows are menuitems (a
// link for one with `to`), a separator for a divider, a heading over a
// group; a disabled row is skipped by the arrows; a choice closes the menu,
// gives focus back to the button and then emits `select` with the key and
// the item and runs its `onSelect`. happy-dom has no Popover API and no
// layout, so where the menu lands is the browser test; here it is open by
// ARIA and class.
const { ActionMenu } = await loadModule('/dist/v2.js')
const { h, reactive } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function mountWithRouter(render) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { render: () => null } }, { path: '/classes/:id', component: { render: () => null } }] })
  const root = document.createElement('div')
  document.body.append(root)
  return import('vue').then(({ createApp }) => {
    const app = createApp({ render })
    app.use(router)
    app.mount(root)
    return { router, unmount() { app.unmount(); root.remove() } }
  })
}

const options = [
  { key: 'edit', label: 'Edit' },
  { key: 'move', label: 'Move up', disabled: true },
  { type: 'group', key: 'status', label: 'Mark as', children: [{ key: 'status:owned', label: 'Owned' }, { key: 'status:gone', label: 'Gone' }] },
  { type: 'divider', key: 'd' },
  { key: 'delete', label: 'Delete', tone: 'danger' },
]

const trigger = () => document.querySelector('.ik-action-menu__trigger')
const menu = () => document.querySelector('.ik-action-menu [role="menu"]')
const items = () => [...document.querySelectorAll('.ik-action-menu [role="menuitem"]')]
const labels = () => items().map(item => item.textContent.trim())
const key = (element, k) => element.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))

test('the button names the menu, says it has one and whether it is open; the rows are menuitems, a separator and a heading', async () => {
  mounted = mount(ActionMenu, { options, ariaLabel: 'Thing actions' })
  await settle()
  const button = trigger()
  assert.equal(button.tagName, 'BUTTON')
  assert.equal(button.getAttribute('aria-label'), 'Thing actions')
  assert.equal(button.getAttribute('aria-haspopup'), 'menu')
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.ok(button.classList.contains('ik-button--icon-only'), 'a ⋮ alone without a label')
  assert.ok(button.querySelector('.ik-button__icon svg'), 'the glyph')
  assert.deepEqual(tabStops(document.body).map(stop => stop.tagName), ['BUTTON'], 'the button is the one Tab stop: the items are reached by the arrows')
  assert.equal(button.getAttribute('aria-controls'), menu().id, 'the button controls the menu')
  assert.equal(menu().getAttribute('aria-label'), 'Thing actions')
  assert.deepEqual(labels(), ['Edit', 'Move up', 'Owned', 'Gone', 'Delete'])
  assert.equal(document.querySelector('.ik-action-menu [role="separator"]') !== null, true, 'the divider is a separator')
  assert.equal(document.querySelector('.ik-action-menu__heading').textContent, 'Mark as')
  assert.equal(items()[1].disabled, true, 'the disabled row')
  assert.ok(items()[4].classList.contains('ik-action-menu__item--danger'), 'the danger row')
  button.click()
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.ok(document.querySelector('.ik-action-menu').classList.contains('ik-action-menu--open'))
  assert.equal(document.activeElement, items()[0], 'the first item holds focus')
  button.click()
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'a second click closes it')
})

test('a title is the button\'s tooltip and none of the menu\'s rows\' own', async () => {
  mounted = mount(ActionMenu, { options, ariaLabel: 'Add page', title: 'Add page' })
  await settle()
  const button = trigger()
  assert.equal(button.getAttribute('title'), 'Add page')
  assert.equal(button.getAttribute('aria-label'), 'Add page')
  button.click()
  await settle()
  // A row hovered says nothing of the button (a disabled row its reason only).
  for (const item of items().filter(item => !item.disabled)) assert.equal(item.closest('[title]'), null, item.textContent)
  // A pointer over the button keeps it.
  button.dispatchEvent(new window.Event('pointerenter'))
  assert.equal(button.getAttribute('title'), 'Add page')
})

test('with words on the button, a title stays its tooltip as the pointer comes over', async () => {
  mounted = mount(ActionMenu, { options, label: 'Export', title: 'Export the list as CSV' })
  await settle()
  trigger().dispatchEvent(new window.Event('pointerenter'))
  assert.equal(trigger().getAttribute('title'), 'Export the list as CSV')
})

test('with words on the button, a title given after mount is its tooltip', async () => {
  // A title that comes late (loaded words, `busy ? 'Exporting…' : ''`).
  const props = reactive({ options, label: 'Export', title: '' })
  mounted = mount(ActionMenu, props)
  await settle()
  props.title = 'Export as CSV'
  await settle()
  assert.equal(trigger().getAttribute('title'), 'Export as CSV')
  trigger().dispatchEvent(new window.Event('pointerenter'))
  assert.equal(trigger().getAttribute('title'), 'Export as CSV')
})

test('a label makes the button one with words, the glyph before them', async () => {
  mounted = mount(ActionMenu, { options, label: 'Export' })
  await settle()
  const button = trigger()
  assert.equal(button.textContent.trim(), 'Export')
  assert.equal(button.getAttribute('aria-label'), null, 'its words are its name')
  assert.equal(button.classList.contains('ik-button--icon-only'), false)
  assert.ok(button.querySelector('.ik-button__icon'), 'the glyph stays')
})

test('a choice closes the menu, focuses the button, then emits select with the key and the item and runs onSelect', async () => {
  const log = []
  const option = { key: 'edit', label: 'Edit', onSelect: item => log.push(`onSelect:${item.key}`) }
  mounted = mount({ render: () => h(ActionMenu, { options: [option, { key: 'delete', label: 'Delete' }], onSelect: (k, item) => log.push(`select:${k}:${item.label}:${document.activeElement === trigger()}`) }) })
  await settle()
  trigger().click()
  await settle()
  items()[0].click()
  assert.equal(document.activeElement, trigger(), 'focus back on the button at once')
  assert.deepEqual(log, [], 'the application hears of it a tick later')
  await settle()
  assert.equal(trigger().getAttribute('aria-expanded'), 'false', 'closed')
  assert.deepEqual(log, ['select:edit:Edit:true', 'onSelect:edit'], 'select first, with the key and the item, while focus is on the button; then onSelect')
})

test('the arrows move among the enabled items and wrap; Home and End; Escape closes and focuses the button; Tab closes', async () => {
  mounted = mount(ActionMenu, { options })
  await settle()
  const button = trigger()
  button.focus()
  key(button, 'ArrowDown')
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true', 'ArrowDown opens')
  assert.equal(document.activeElement.textContent.trim(), 'Edit')
  key(menu(), 'ArrowDown')
  assert.equal(document.activeElement.textContent.trim(), 'Owned', 'the disabled row is skipped')
  key(menu(), 'End')
  assert.equal(document.activeElement.textContent.trim(), 'Delete')
  key(menu(), 'ArrowDown')
  assert.equal(document.activeElement.textContent.trim(), 'Edit', 'wraps')
  key(menu(), 'ArrowUp')
  assert.equal(document.activeElement.textContent.trim(), 'Delete', 'wraps back')
  key(menu(), 'Home')
  assert.equal(document.activeElement.textContent.trim(), 'Edit')
  key(menu(), 'Escape')
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'Escape closes')
  assert.equal(document.activeElement, button, 'and focus is on the button')
  key(button, 'ArrowUp')
  await settle()
  assert.equal(document.activeElement.textContent.trim(), 'Delete', 'ArrowUp opens with the last item')
  key(menu(), 'Tab')
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'Tab closes')
})

test('a pointer down outside closes the menu without moving focus; one inside does not', async () => {
  mounted = mount({ render: () => [h('button', { id: 'elsewhere', type: 'button' }, 'Elsewhere'), h(ActionMenu, { options })] })
  await settle()
  trigger().click()
  await settle()
  menu().dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true }))
  await settle()
  assert.equal(trigger().getAttribute('aria-expanded'), 'true', 'inside: stays')
  document.querySelector('#elsewhere').dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true }))
  await settle()
  assert.equal(trigger().getAttribute('aria-expanded'), 'false', 'outside: closes')
})

test('an item with `to` is a link that follows its route when chosen, and still emits select', async () => {
  const selected = []
  mounted = await mountWithRouter(() => h(ActionMenu, { options: [{ key: 'open', label: 'Open its class', to: '/classes/camera' }, { key: 'edit', label: 'Edit' }], onSelect: k => selected.push(k) }))
  await settle()
  trigger().click()
  await settle()
  const link = items()[0]
  assert.equal(link.tagName, 'A')
  assert.equal(link.getAttribute('href'), '/classes/camera')
  assert.equal(link.getAttribute('role'), 'menuitem')
  link.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
  await settle()
  assert.equal(mounted.router.currentRoute.value.path, '/classes/camera')
  assert.deepEqual(selected, ['open'])
  assert.equal(trigger().getAttribute('aria-expanded'), 'false')
})

test('disabled, the button is inert and nothing opens', async () => {
  mounted = mount(ActionMenu, { options, disabled: true })
  await settle()
  assert.equal(trigger().disabled, true)
  key(trigger(), 'ArrowDown')
  await settle()
  assert.equal(trigger().getAttribute('aria-expanded'), 'false')
  assert.equal(tabStops(document.body).length, 0)
})

test('an item with children is a submenu: its row says so; drilled in (`submenu: drill`), choosing it shows the children under Back, and a child chosen is emitted with its own key', async () => {
  const log = []
  const marks = [{ key: 'wanted', label: 'Wanted' }, { key: 'gone', label: 'Gone', onSelect: item => log.push(`onSelect:${item.key}`) }]
  mounted = mount({ render: () => h(ActionMenu, { options: [{ key: 'edit', label: 'Edit' }, { key: 'mark', label: 'Mark as…', children: marks }], backLabel: 'Up', submenu: 'drill', onSelect: k => log.push(`select:${k}`) }) })
  await settle()
  trigger().click()
  await settle()
  const parent = items()[1]
  assert.equal(parent.getAttribute('aria-haspopup'), 'menu', 'the row says it opens a menu')
  parent.click()
  await settle()
  assert.deepEqual(log, [], 'going in chooses nothing')
  assert.deepEqual(labels(), ['Up', 'Wanted', 'Gone'], 'the children under the Back row, in its words')
  assert.equal(menu().getAttribute('aria-label'), 'Mark as…', 'the menu is named after the submenu')
  assert.equal(trigger().getAttribute('aria-expanded'), 'true', 'still open')
  items()[2].click()
  await settle()
  assert.deepEqual(log, ['select:gone', 'onSelect:gone'], 'the child\'s key, then its onSelect')
  assert.equal(trigger().getAttribute('aria-expanded'), 'false', 'closed')
  trigger().click()
  await settle()
  assert.deepEqual(labels(), ['Edit', 'Mark as…'], 'it opens at the top again')
})

test('options that change under an open drilled-in submenu leave it at the deepest level that still exists', async () => {
  const { reactive } = await import('vue')
  const state = reactive({ options: [{ key: 'mark', label: 'Mark as…', children: [{ key: 'wanted', label: 'Wanted' }] }] })
  mounted = mount({ render: () => h(ActionMenu, { options: state.options, submenu: 'drill' }) })
  await settle()
  trigger().click()
  await settle()
  items()[0].click()
  await settle()
  assert.deepEqual(labels(), ['Back', 'Wanted'])
  state.options = [{ key: 'mark', label: 'Mark as…', children: [{ key: 'wanted', label: 'Wanted' }, { key: 'gone', label: 'Gone' }] }]
  await settle()
  assert.deepEqual(labels(), ['Back', 'Wanted', 'Gone'], 'the same submenu, its new children')
  state.options = [{ key: 'mark', label: 'Mark as…', disabled: true, children: [{ key: 'wanted', label: 'Wanted' }] }]
  await settle()
  assert.deepEqual(labels(), ['Mark as…'], 'its row disabled: the top level')
})

test('by default a submenu flies out: a menu of its own beside the menu, whose rows stay; its row is expanded while it is open, and options that take it away close it', async () => {
  const { reactive } = await import('vue')
  const log = []
  const state = reactive({ options: [{ key: 'edit', label: 'Edit' }, { key: 'mark', label: 'Mark as…', children: [{ key: 'wanted', label: 'Wanted' }, { key: 'gone', label: 'Gone' }] }] })
  mounted = mount({ render: () => h(ActionMenu, { options: state.options, onSelect: k => log.push(k) }) })
  await settle()
  trigger().click()
  await settle()
  const parent = items()[1]
  assert.equal(parent.getAttribute('aria-expanded'), 'false', 'a closed submenu says so')
  parent.click()
  await settle()
  const menus = [...document.querySelectorAll('.ik-action-menu [role="menu"]')]
  assert.equal(menus.length, 2, 'two menus: the menu and its flyout')
  assert.deepEqual(labels(), ['Edit', 'Mark as…', 'Wanted', 'Gone'], 'the menu\'s rows stay, no Back row')
  assert.equal(menus[1].getAttribute('aria-label'), 'Mark as…', 'the flyout is named after its row')
  assert.equal(parent.getAttribute('aria-expanded'), 'true')
  assert.equal(parent.getAttribute('aria-controls'), menus[1].id, 'the row controls the flyout')
  assert.equal(document.activeElement, items()[2], 'focus on its first child')
  key(document.activeElement, 'ArrowLeft')
  await settle()
  assert.equal(document.querySelectorAll('.ik-action-menu [role="menu"]').length, 1, 'ArrowLeft closes the flyout')
  assert.equal(document.activeElement, items()[1], 'focus back on its row')
  parent.click()
  await settle()
  state.options = [{ key: 'edit', label: 'Edit' }, { key: 'mark', label: 'Mark as…', disabled: true, children: [{ key: 'wanted', label: 'Wanted' }] }]
  await settle()
  assert.deepEqual(labels(), ['Edit', 'Mark as…'], 'its row disabled: the flyout is gone')
  assert.deepEqual(log, [], 'nothing chosen')
})

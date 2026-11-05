// CardAction is a card's or a row's action shown as one icon: its label is
// the name a screen reader says, `disabled` makes it inert, `to` makes it a
// link, and a click is emitted (thinginator's CardAction, moved into the kit).
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { AddOutline } = await import('@vicons/ionicons5')
const { CardAction } = await loadModule('/dist/index.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function only(selector) {
  const found = document.querySelectorAll(selector)
  assert.equal(found.length, 1, `one ${selector}`)
  return found[0]
}

function click(element) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
  element.dispatchEvent(event)
  return event
}

test('the label is the action\'s accessible name and nothing else is written', async () => {
  mounted = mount(CardAction, { label: 'Add an event', icon: AddOutline })
  await settle()

  const action = only('button')
  assert.equal(accessibleName(action), 'Add an event')
  assert.equal(action.textContent.trim(), '', 'the icon alone is shown')
  assert.equal(action.getAttribute('type'), 'button', 'it never submits a form around it')
})

test('a click is emitted with its event', async () => {
  const clicks = []
  mounted = mount(CardAction, { label: 'Add an event', icon: AddOutline, onClick: event => clicks.push(event) })
  await settle()

  click(only('button'))
  assert.equal(clicks.length, 1)
  assert.ok(clicks[0] instanceof MouseEvent)
})

test('disabled: the button is disabled and a click emits nothing', async () => {
  const clicks = []
  mounted = mount(CardAction, { label: 'Add a photo', icon: AddOutline, disabled: true, onClick: event => clicks.push(event) })
  await settle()

  const action = only('button')
  assert.equal(action.disabled, true)
  assert.equal(accessibleName(action), 'Add a photo')
  click(action)
  assert.equal(clicks.length, 0)
})

test('attributes such as a class or a data hook land on the button', async () => {
  mounted = mount(CardAction, { label: 'Edit', icon: AddOutline, class: 'app-edit', 'data-test': 'edit' })
  await settle()

  const action = only('[data-test="edit"]')
  assert.equal(action.tagName, 'BUTTON')
  assert.ok(action.classList.contains('app-edit'))
})

test('to: a link to the route that navigates in the application and emits the click', async () => {
  const Page = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: Page }, { path: '/things', component: Page }],
  })
  await router.push('/')
  const clicks = []
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(CardAction, { label: 'All things', icon: AddOutline, to: '/things', onClick: event => clicks.push(event) }) })
  app.use(router)
  app.mount(root)
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  await settle()

  assert.equal(document.querySelectorAll('button').length, 0, 'no button')
  const link = only('a')
  assert.equal(link.getAttribute('href'), '/things')
  assert.equal(accessibleName(link), 'All things')

  const event = click(link)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/things')
  assert.ok(event.defaultPrevented, 'the application navigates instead of the browser')
  assert.equal(clicks.length, 1)
})

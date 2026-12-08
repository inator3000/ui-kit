// A v2 CardAction with `to` is a link with the action's look: a real href
// (a middle click opens a tab, the URL can be copied), the label as its
// name, the application navigating on a plain click and `click` emitted;
// disabled, it is inert. Without `to` it stays the button it was.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { AddOutline } = await import('./support/glyphs.mjs')
const { CardAction } = await loadModule('/dist/v2.js')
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

function click(element, init = {}) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
  element.dispatchEvent(event)
  return event
}

async function routed(props) {
  const Page = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: Page }, { path: '/things', component: Page }],
  })
  await router.push('/')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(CardAction, props, () => h(AddOutline)) })
  app.use(router)
  app.mount(root)
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  await settle()
  return router
}

test('without `to` it is a button that emits click', async () => {
  const clicks = []
  mounted = mount(CardAction, { label: 'Add an event', onClick: event => clicks.push(event) })
  await settle()
  assert.equal(document.querySelectorAll('a').length, 0, 'no link')
  const button = only('button.ik-action')
  assert.equal(accessibleName(button), 'Add an event')
  click(button)
  assert.equal(clicks.length, 1)
})

test('with `to` it is a link the application follows, named by its label, and click is emitted', async () => {
  const clicks = []
  const router = await routed({ label: 'All things', to: '/things', onClick: event => clicks.push(event) })
  assert.equal(document.querySelectorAll('button').length, 0, 'no button')
  const link = only('a.ik-action')
  assert.equal(link.getAttribute('href'), '/things')
  assert.equal(accessibleName(link), 'All things')
  assert.equal(link.getAttribute('title'), 'All things', 'the tooltip with a mouse')
  assert.ok(link.querySelector('.ik-action__icon svg'), 'the glyph in the same box')

  const event = click(link)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/things')
  assert.ok(event.defaultPrevented, 'the application navigates instead of the browser')
  assert.equal(clicks.length, 1)
})

test('a middle or modified click on the link is left to the browser', async () => {
  const clicks = []
  const router = await routed({ label: 'All things', to: '/things', onClick: event => clicks.push(event) })
  const link = only('a.ik-action')
  const middle = click(link, { button: 1 })
  const modified = click(link, { ctrlKey: true })
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/', 'the page stays')
  assert.equal(middle.defaultPrevented, false, 'a middle click opens a tab')
  assert.equal(modified.defaultPrevented, false, 'a ctrl-click opens a tab')
})

test('a disabled link is inert: no href, nothing followed, nothing emitted', async () => {
  const clicks = []
  const router = await routed({ label: 'All things', to: '/things', disabled: true, onClick: event => clicks.push(event) })
  const link = only('a.ik-action')
  assert.equal(link.hasAttribute('href'), false)
  assert.equal(link.getAttribute('aria-disabled'), 'true')
  assert.equal(link.getAttribute('role'), 'link', 'still a link to a screen reader')
  const event = click(link)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/')
  assert.ok(event.defaultPrevented)
  assert.equal(clicks.length, 0)
})

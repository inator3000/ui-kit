import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A v2 Row is one button, or one link with `to`; a click activates it, a
// modified click on a link is the browser's; disabled it does nothing; its
// actions stay outside the button or link. A CardAction is named by its
// label; a CardEmpty is one button.
const { CardAction, CardEmpty, Row } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function mountWithRouter(render) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { render: () => null } }, { path: '/things/:id', component: { render: () => null } }] })
  const root = document.createElement('div')
  document.body.append(root)
  const { createApp } = globalThis.__vue ?? {}
  return import('vue').then(({ createApp }) => {
    const app = createApp({ render })
    app.use(router)
    app.mount(root)
    return { router, unmount() { app.unmount(); root.remove() } }
  })
}

test('Row: a click activates it; disabled, it does not', async () => {
  const activated = []
  mounted = mount({ render: () => h(Row, { onActivate: () => activated.push('on') }, () => 'Rail kit') })
  await settle()
  const main = document.querySelector('button.ik-row__main')
  assert.ok(main, 'the row is a button')
  main.click()
  assert.deepEqual(activated, ['on'])
  mounted.unmount()
  mounted = mount({ render: () => h(Row, { disabled: true, onActivate: () => activated.push('disabled') }, () => 'Rail kit') })
  await settle()
  document.querySelector('button.ik-row__main').click()
  assert.deepEqual(activated, ['on'])
})

test('Row with to is a link, its actions outside it; a plain click activates, a modified one is the browser\'s', async () => {
  const activated = []
  mounted = await mountWithRouter(() => h(Row, { to: '/things/1', onActivate: () => activated.push(1) }, {
    default: () => 'Rail kit',
    actions: () => h('button', { id: 'row-menu', type: 'button' }, 'Menu'),
  }))
  await settle()
  const link = document.querySelector('a.ik-row__main')
  assert.equal(link.getAttribute('href'), '/things/1')
  assert.ok(!link.contains(document.querySelector('#row-menu')), 'the menu is not inside the link')
  link.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0, metaKey: true }))
  assert.deepEqual(activated, [], 'a cmd-click is a new tab, not an activation')
  link.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
  assert.deepEqual(activated, [1])
  await settle()
  assert.equal(mounted.router.currentRoute.value.path, '/things/1')
})

test('Row with to while disabled has no href and goes nowhere', async () => {
  mounted = await mountWithRouter(() => h(Row, { to: '/things/1', disabled: true }, () => 'Rail kit'))
  await settle()
  const link = document.querySelector('a.ik-row__main')
  assert.equal(link.getAttribute('href'), null)
  assert.equal(link.getAttribute('aria-disabled'), 'true')
  link.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
  await settle()
  assert.equal(mounted.router.currentRoute.value.path, '/')
})

test('Row with to and selected: the chosen link is aria-current, the other has no state', async () => {
  mounted = await mountWithRouter(() => h('div', [h(Row, { id: 'a', to: '/things/1', selected: false }, () => 'A'), h(Row, { id: 'b', to: '/things/2', selected: true }, () => 'B')]))
  await settle()
  const [a, b] = [...document.querySelectorAll('.ik-row__main')]
  assert.equal(a.tagName, 'A')
  assert.equal(a.getAttribute('aria-current'), null)
  assert.equal(b.getAttribute('aria-current'), 'true')
  assert.equal(document.querySelector('#b').classList.contains('ik-row--selected'), true)
})

test('CardAction is named by its label and clicks through; CardEmpty is one button', async () => {
  const clicks = []
  mounted = mount({ render: () => [
    h(CardAction, { label: 'Edit details', onClick: () => clicks.push('edit') }, () => h('svg')),
    h(CardEmpty, { onClick: () => clicks.push('add') }, () => 'Add notes'),
  ] })
  await settle()
  const action = document.querySelector('.ik-action')
  assert.equal(action.getAttribute('aria-label'), 'Edit details')
  assert.equal(action.getAttribute('title'), 'Edit details')
  action.click()
  const empty = document.querySelector('button.ik-card__empty')
  assert.equal(empty.textContent.trim(), 'Add notes')
  empty.click()
  assert.deepEqual(clicks, ['edit', 'add'])
})

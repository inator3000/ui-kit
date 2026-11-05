// SoftButton and ActionButton with `to` are real links that look like the
// buttons: middle click, "open in new tab" and a screen reader's "link" work,
// while sizes, tones, the icon slot and the disabled look stay the button's.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { ActionButton, NotFoundPage, SoftButton } = await loadModule('/dist/index.js')
useBuiltStyles()
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const Page = { render: () => null }

/** Mount `render` inside an application with a router, starting at `/`. */
async function mountWithRouter(render) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Page },
      { path: '/library/:user', name: 'library', component: Page },
      { path: '/:rest(.*)*', component: Page },
    ],
  })
  await router.push('/')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  return router
}

function onlyLink() {
  const links = document.querySelectorAll('a')
  assert.equal(links.length, 1, 'one link')
  assert.equal(document.querySelectorAll('button').length, 0, 'and no button')
  return links[0]
}

function click(element, init = {}) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
  element.dispatchEvent(event)
  return event
}

for (const [name, Component] of [['SoftButton', SoftButton], ['ActionButton', ActionButton]]) {
  test(`${name} with to is a link to the route`, async () => {
    await mountWithRouter(() => h(Component, { to: { name: 'library', params: { user: 'asuka' } } }, { default: () => 'Library' }))

    const link = onlyLink()
    assert.equal(link.getAttribute('href'), '/library/asuka')
    assert.equal(link.textContent.trim(), 'Library')
    assert.equal(link.getAttribute('aria-disabled'), null)
  })

  test(`${name} with to: a click opens the route in the application and is emitted`, async () => {
    const clicks = []
    const router = await mountWithRouter(() => h(Component, { to: '/library/asuka', onClick: event => clicks.push(event) }, { default: () => 'Library' }))

    const event = click(onlyLink())
    await settle()

    assert.equal(router.currentRoute.value.fullPath, '/library/asuka')
    assert.ok(event.defaultPrevented, 'the application navigates instead of the browser')
    assert.equal(clicks.length, 1)
  })

  test(`${name} with to: a click listener that prevents the default keeps the page`, async () => {
    const router = await mountWithRouter(() => h(Component, { to: '/library/asuka', onClick: event => event.preventDefault() }, { default: () => 'Library' }))

    const event = click(onlyLink())
    await settle()

    assert.equal(router.currentRoute.value.fullPath, '/')
    assert.ok(event.defaultPrevented)
  })

  for (const [kind, init] of [['a ctrl click', { ctrlKey: true }], ['a cmd click', { metaKey: true }], ['a shift click', { shiftKey: true }], ['a middle click', { button: 1 }]]) {
    test(`${name} with to: ${kind} is left to the browser (new tab or window)`, async () => {
      const router = await mountWithRouter(() => h(Component, { to: '/library/asuka' }, { default: () => 'Library' }))

      const event = click(onlyLink(), init)
      await settle()

      assert.equal(router.currentRoute.value.fullPath, '/')
      assert.equal(event.defaultPrevented, false)
    })
  }

  for (const state of ['disabled', 'loading']) {
    test(`${name} with to while ${state}: a link that cannot be followed`, async () => {
      const clicks = []
      const router = await mountWithRouter(() => h(Component, { to: '/library/asuka', [state]: true, onClick: event => clicks.push(event) }, { default: () => 'Library' }))

      const link = onlyLink()
      assert.equal(link.getAttribute('href'), null, 'no address to open in a new tab')
      assert.equal(link.getAttribute('role'), 'link', 'still announced as a link')
      assert.equal(link.getAttribute('aria-disabled'), 'true', 'that is unavailable')
      assert.equal(link.getAttribute('aria-busy'), state === 'loading' ? 'true' : null)

      click(link)
      await settle()
      assert.equal(router.currentRoute.value.fullPath, '/')
      assert.equal(clicks.length, 0)
    })
  }

  test(`${name} with to marks the link to the current page`, async () => {
    await mountWithRouter(() => h(Component, { to: '/' }, { default: () => 'Home' }))

    assert.equal(onlyLink().getAttribute('aria-current'), 'page')
  })

  test(`${name} without to stays a button and needs no router`, async () => {
    const clicks = []
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp({ render: () => h(Component, { onClick: event => clicks.push(event) }, { default: () => 'Save' }) })
    app.mount(root)
    mounted = { unmount: () => { app.unmount(); root.remove() } }
    await settle()

    const button = document.querySelector('button')
    assert.equal(button.getAttribute('type'), 'button')
    assert.equal(document.querySelectorAll('a').length, 0)
    button.click()
    assert.equal(clicks.length, 1)
  })
}

const LOOK = [
  'display', 'alignItems', 'justifyContent', 'boxSizing', 'minHeight', 'paddingTop', 'paddingRight',
  'borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderTopLeftRadius', 'backgroundColor', 'color',
  'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'whiteSpace', 'cursor', 'opacity',
]

/** The computed look of the first `a` and the first `button` in the document. */
function looks() {
  const read = element => Object.fromEntries(LOOK.map(property => [property, getComputedStyle(element)[property]]))
  return { link: read(document.querySelector('a')), button: read(document.querySelector('button')) }
}

const variants = [
  ['SoftButton', SoftButton, {}],
  ['SoftButton tiny quiet danger', SoftButton, { size: 'tiny', variant: 'quiet', tone: 'danger' }],
  ['SoftButton medium', SoftButton, { size: 'medium' }],
  ['SoftButton disabled', SoftButton, { disabled: true }],
  ['ActionButton', ActionButton, {}],
  ['ActionButton small', ActionButton, { size: 'small' }],
  ['ActionButton disabled', ActionButton, { disabled: true }],
]

for (const [name, Component, props] of variants) {
  test(`${name}: the link looks like the button`, async () => {
    await mountWithRouter(() => h('div', [
      h(Component, { ...props, to: '/library/asuka' }, { default: () => 'Library', icon: () => h('i', 'icon') }),
      h(Component, props, { default: () => 'Library', icon: () => h('i', 'icon') }),
    ]))

    const { link, button } = looks()
    assert.deepEqual(link, button)
    assert.equal(getComputedStyle(document.querySelector('a')).textDecoration, 'none', 'not underlined')
    assert.equal(document.querySelector('a').querySelector('i')?.textContent, 'icon', 'the icon slot renders')
  })
}

test('NotFoundPage: the home action is a link to homePath, "Go back" stays a button', async () => {
  const router = await mountWithRouter(() => h(NotFoundPage, { homePath: '/library/asuka', homeLabel: 'Library' }))
  await router.push('/missing')
  await settle()

  const home = [...document.querySelectorAll('a')].find(link => link.textContent.trim() === 'Library')
  assert.ok(home, 'a "Library" link')
  assert.equal(home.getAttribute('href'), '/library/asuka')
  assert.ok([...document.querySelectorAll('button')].some(button => button.textContent.trim() === 'Go back'))

  click(home)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/library/asuka')
})

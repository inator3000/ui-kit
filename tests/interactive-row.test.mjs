import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package with its stylesheet, as an application receives it.
const { InteractiveRow, PageCard } = await loadModule('/dist/index.js')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { h } = await import('vue')
useBuiltStyles()
after(closeDom)

// happy-dom keeps computed styles across a viewport change; touching the root
// element drops them, as a browser would recompute after a resize.
function setViewport(width) {
  window.happyDOM.setViewport({ width })
  document.documentElement.dataset.viewport = String(width)
}

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  setViewport(1024)
  await settle()
})

async function rowInset(card, { wrapped = false } = {}) {
  const row = () => h(InteractiveRow, { interactive: false }, () => 'example.com')
  const content = wrapped ? () => h('div', null, row()) : row
  mounted = mount({ render: () => (card ? h(PageCard, card, content) : row()) })
  await settle()
  const element = document.querySelector('.inator-interactive-row')
  assert.ok(element, 'the row renders')
  const style = getComputedStyle(element)
  return { left: style.paddingLeft, right: style.paddingRight }
}

// netruninator3000's monitor, scan-job and domain lists put their rows in a
// flush PageCard. The rows kept their 12px inset, so every name sat 8px left
// of the search field in the 20px-padded card above. happy-dom has no layout,
// so the tests check the inset a browser lays the row content out with.
test('InteractiveRow in a flush PageCard takes the card padding', async () => {
  const inset = await rowInset({ flush: true })
  assert.equal(inset.right, '20px')
  assert.match(inset.left, /^(calc\()?20px( \+ 0px\))?$/)
})

test('InteractiveRow in a flush PageCard takes the mobile card padding', async () => {
  setViewport(390)
  const inset = await rowInset({ flush: true })
  assert.equal(inset.right, '16px')
  assert.match(inset.left, /^(calc\()?16px( \+ 0px\))?$/)
})

// steaminator3000's account sidebar pads its own header 12px; the documented
// way to keep its rows under that header is the card's padding variable.
test('InteractiveRow follows a padding a flush PageCard sets for itself', async () => {
  const inset = await rowInset({ flush: true, style: '--inator-page-card-padding: 12px' })
  assert.equal(inset.right, '12px')
})

test('InteractiveRow keeps its 12px inset outside a flush PageCard', async () => {
  for (const card of [undefined, {}]) {
    const inset = await rowInset(card)
    assert.equal(inset.right, '12px')
    mounted.unmount()
    mounted = undefined
    await settle()
  }
})

// moneyinator3000's grouped transactions and mailinator3000's account detail
// wrap their rows in a div inside a flush card; they keep their 12px inset.
test('InteractiveRow wrapped in another element of a flush PageCard keeps 12px', async () => {
  const inset = await rowInset({ flush: true }, { wrapped: true })
  assert.equal(inset.right, '12px')
})

// A row with `to` is a link (familyinator's people and relatives lists): a
// plain click opens the route in the application and activates the row, a
// modified or middle click is the browser's (a new tab or window) and neither
// navigates the application nor activates the row. Layout and real clicks are
// in interactive-row-browser.test.mjs.
const { createApp } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')

async function mountLinkRow(props) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { render: () => null } }, { path: '/person/:id', component: { render: () => null } }],
  })
  await router.push('/')
  const activations = []
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(InteractiveRow, { onActivate: event => activations.push(event), ...props }, {
      default: () => 'Olena Kovalenko',
      actions: () => h('button', { type: 'button', class: 'edit' }, 'Edit'),
    }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  return { router, activations, link: document.querySelector('a') }
}

function click(element, init = {}) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
  element.dispatchEvent(event)
  return event
}

test('InteractiveRow with to is a link to the route, its actions outside it', async () => {
  const { link } = await mountLinkRow({ to: { path: '/person/olena' }, ariaLabel: 'Olena Kovalenko, 1950–2019' })
  assert.equal(document.querySelectorAll('a').length, 1)
  assert.equal(link.getAttribute('href'), '/person/olena')
  assert.equal(link.getAttribute('aria-label'), 'Olena Kovalenko, 1950–2019')
  assert.equal(link.querySelector('button'), null)
  assert.ok(document.querySelector('.edit'), 'the action renders')
})

test('InteractiveRow with to: a plain click navigates in the application and activates', async () => {
  const { router, activations, link } = await mountLinkRow({ to: '/person/olena' })
  const event = click(link)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/person/olena')
  assert.ok(event.defaultPrevented, 'the application navigates instead of the browser')
  assert.equal(activations.length, 1)
})

test('InteractiveRow with to: an activate listener that prevents the default keeps the page', async () => {
  const { router, activations, link } = await mountLinkRow({ to: '/person/olena', onActivate: event => event.preventDefault() })
  const event = click(link)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/')
  assert.ok(event.defaultPrevented)
  assert.equal(activations.length, 0, 'only the given listener ran')
})

for (const [kind, init] of [['a ctrl click', { ctrlKey: true }], ['a cmd click', { metaKey: true }], ['a shift click', { shiftKey: true }], ['an alt click', { altKey: true }], ['a middle click', { button: 1 }]]) {
  test(`InteractiveRow with to: ${kind} is left to the browser and does not activate`, async () => {
    const { router, activations, link } = await mountLinkRow({ to: '/person/olena' })
    const event = click(link, init)
    await settle()
    assert.equal(router.currentRoute.value.fullPath, '/')
    assert.equal(event.defaultPrevented, false)
    assert.equal(activations.length, 0)
  })
}

test('InteractiveRow with to while disabled: a link that cannot be followed', async () => {
  const { router, activations, link } = await mountLinkRow({ to: '/person/olena', disabled: true })
  assert.equal(link.getAttribute('href'), null)
  assert.equal(link.getAttribute('role'), 'link')
  assert.equal(link.getAttribute('aria-disabled'), 'true')
  click(link)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/')
  assert.equal(activations.length, 0)
})

test('InteractiveRow without to stays a button and needs no router', async () => {
  const activations = []
  mounted = mount({ render: () => h(InteractiveRow, { onActivate: event => activations.push(event) }, () => 'Olena') })
  await settle()
  assert.equal(document.querySelectorAll('a').length, 0)
  document.querySelector('button.inator-interactive-row__main').click()
  assert.equal(activations.length, 1)
})

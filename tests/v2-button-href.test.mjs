import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// A v2 Button with `href` is a plain link to another site in the button's
// look: one <a>, no <button>, and no router needed. `newTab` opens it in a
// new tab that gets neither `window.opener` nor the page's address;
// `nofollow` says the site does not vouch for it. Disabled or loading, it
// leads nowhere and is no Tab stop.
const { Button } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

async function link(props, label = 'Buy at shop.example') {
  mounted = mount({ render: () => h(Button, props, () => label) })
  await settle()
  const links = document.querySelectorAll('a')
  assert.equal(links.length, 1, 'one link')
  assert.equal(document.querySelectorAll('button').length, 0, 'and no button')
  return links[0]
}
const relOf = a => (a.getAttribute('rel') ?? '').split(' ').filter(Boolean).sort()

test('href: a link with the button\'s look, in this tab unless asked', async () => {
  const a = await link({ href: 'https://shop.example/item', variant: 'primary', size: 'large' })
  assert.equal(a.getAttribute('href'), 'https://shop.example/item')
  assert.ok(a.classList.contains('ik-button'))
  assert.ok(a.classList.contains('ik-button--primary'))
  assert.ok(a.classList.contains('ik-button--large'))
  assert.equal(a.querySelector('.ik-button__label').textContent.trim(), 'Buy at shop.example')
  assert.equal(a.getAttribute('target'), null)
  assert.deepEqual(relOf(a), [])
  assert.equal(tabStops(document.body).length, 1)
})

test('newTab: target _blank, always with noopener and noreferrer', async () => {
  const a = await link({ href: 'https://shop.example/item', newTab: true })
  assert.equal(a.getAttribute('target'), '_blank')
  assert.deepEqual(relOf(a), ['noopener', 'noreferrer'])
})

test('nofollow: added to rel, with or without a new tab', async () => {
  let a = await link({ href: 'https://shop.example/item', newTab: true, nofollow: true })
  assert.deepEqual(relOf(a), ['nofollow', 'noopener', 'noreferrer'])
  mounted.unmount()
  a = await link({ href: 'https://shop.example/item', nofollow: true })
  assert.deepEqual(relOf(a), ['nofollow'])
})

test('disabled or loading: no address, no Tab stop, a click goes nowhere', async () => {
  for (const state of [{ disabled: true }, { loading: true }]) {
    let clicks = 0
    mounted = mount({
      render: () => h(Button, { href: 'https://shop.example/item', newTab: true, onClick: () => clicks++, ...state }, () => 'Buy'),
    })
    await settle()
    const a = document.querySelector('a')
    assert.equal(a.getAttribute('href'), null)
    assert.equal(a.getAttribute('aria-disabled'), 'true')
    assert.equal(tabStops(document.body).length, 0)
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    a.dispatchEvent(event)
    assert.equal(event.defaultPrevented, true)
    assert.equal(clicks, 0)
    mounted.unmount()
    mounted = undefined
  }
})

test('a click on a live link reaches the page and is not prevented', async () => {
  let clicks = 0
  mounted = mount({ render: () => h(Button, { href: 'https://shop.example/item', onClick: () => clicks++ }, () => 'Buy') })
  await settle()
  // Read on its way up, then stopped here: the test's page goes nowhere.
  let prevented
  const stop = (event) => { prevented = event.defaultPrevented; event.preventDefault() }
  document.addEventListener('click', stop)
  document.querySelector('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  document.removeEventListener('click', stop)
  assert.equal(clicks, 1)
  assert.equal(prevented, false)
})

import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// A v2 PageAction is the page's primary action: on a desktop a primary
// button in the header's row, on a phone a floating button on the body
// named by its label; one of the two, never both. Clicks reach the page
// either way; disabled, neither is a Tab stop.
const { PageAction, PageHeader } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  window.happyDOM.setViewport({ width: 1024, height: 768 })
  await settle()
})

const glyph = () => h('svg', { viewBox: '0 0 16 16' })

test('on a desktop: one primary button in the actions row with the label and the icon; a click reaches the page', async () => {
  const clicks = []
  mounted = mount({
    render: () => h(PageHeader, { title: 'Things' }, {
      actions: () => h(PageAction, { label: 'Add thing', class: 'add', onClick: event => clicks.push(event.type) }, { icon: glyph }),
    }),
  })
  await settle()
  const buttons = document.querySelectorAll('.ik-page-action')
  assert.equal(buttons.length, 1, 'one button')
  const button = buttons[0]
  assert.ok(button.closest('.ik-page-header__actions'), 'in the row')
  assert.ok(button.classList.contains('ik-button--primary'), 'primary')
  assert.ok(button.classList.contains('add'), 'the application\'s class is on the button')
  assert.equal(button.classList.contains('ik-page-action--floating'), false)
  assert.equal(button.querySelector('.ik-button__label').textContent.trim(), 'Add thing')
  assert.ok(button.querySelector('.ik-button__icon svg'), 'the icon before the label')
  button.click()
  assert.deepEqual(clicks, ['click'])
})

test('on a phone: one floating button on the body, named by its label, none in the row', async () => {
  window.happyDOM.setViewport({ width: 390, height: 800 })
  const clicks = []
  mounted = mount({
    render: () => h(PageHeader, { title: 'Things' }, {
      actions: () => h(PageAction, { label: 'Add thing', onClick: () => clicks.push('click') }, { icon: glyph }),
    }),
  })
  await settle()
  const buttons = document.querySelectorAll('.ik-page-action')
  assert.equal(buttons.length, 1, 'one button')
  const button = buttons[0]
  assert.ok(button.classList.contains('ik-page-action--floating'), 'the floating one')
  assert.equal(button.closest('.ik-page-header'), null, 'not in the header')
  assert.equal(button.parentElement, document.body, 'on the body')
  assert.equal(button.getAttribute('aria-label'), 'Add thing')
  assert.equal(button.querySelector('.ik-button__label').textContent.trim(), 'Add thing')
  button.click()
  assert.deepEqual(clicks, ['click'])
  mounted.unmount()
  mounted = undefined
  await settle()
  assert.equal(document.querySelectorAll('.ik-page-action').length, 0, 'gone with the page')
})

test('disabled or loading, the button is inert and no Tab stop; loading shows the spinner', async () => {
  mounted = mount(PageAction, { label: 'Add thing', disabled: true })
  await settle()
  let button = document.querySelector('.ik-page-action')
  assert.equal(button.disabled, true)
  assert.equal(tabStops(document.body).length, 0)
  mounted.unmount()
  mounted = mount(PageAction, { label: 'Save changes', loading: true })
  await settle()
  button = document.querySelector('.ik-page-action')
  assert.equal(button.disabled, true)
  assert.equal(button.getAttribute('aria-busy'), 'true')
  assert.ok(button.querySelector('.ik-button__spinner'))
  assert.equal(button.querySelector('.ik-button__label').textContent.trim(), 'Save changes', 'the width keeps the label\'s')
})

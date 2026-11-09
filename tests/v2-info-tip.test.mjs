import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// A v2 InfoTip is a button that looks like what it holds, with a tooltip:
// closed, the button is not described by it; Enter or Space (a click with
// no pointer behind it) opens it and the button is described by the tip,
// `role="tooltip"`; Escape anywhere closes it and stops there (a dialog
// around it does not hear it); a blur closes it. `class` lands on the box,
// `id` on the button. Hover, touch and where the tip lands are the browser
// test (a real pointer and real media queries).
const { InfoTip } = await loadModule('/dist/v2.js')
const { h, createApp } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function mountTip(props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h('div', { id: 'frame', onKeydown: (event) => { if (event.key === 'Escape') frameHeard.push(event) } }, [
      h(InfoTip, { id: 'price', class: 't-chip', ...props }, {
        trigger: () => h('span', { class: 'chip' }, '€120 inside'),
        default: () => h('p', { id: 'tip-text' }, 'Parts and slots €80'),
      }),
      h('button', { id: 'elsewhere', type: 'button' }, 'Elsewhere'),
    ]),
  })
  app.mount(root)
  return { unmount() { app.unmount(); root.remove() } }
}
const frameHeard = []

const trigger = () => document.querySelector('.ik-info-tip__trigger')
const tip = () => document.querySelector('.ik-info-tip__tip')
const keyboardClick = (element) => element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))

test('the trigger is a button holding the slot, class on the box and id on the button; closed, it is not described by the tip', async () => {
  mounted = mountTip()
  await settle()
  const button = trigger()
  assert.equal(button.tagName, 'BUTTON')
  assert.equal(button.type, 'button')
  assert.equal(button.id, 'price', 'id on the button')
  assert.equal(document.querySelector('.ik-info-tip').classList.contains('t-chip'), true, 'class on the box')
  assert.equal(button.querySelector('.chip').textContent, '€120 inside')
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.equal(button.getAttribute('aria-describedby'), null)
  assert.equal(tip().getAttribute('role'), 'tooltip')
  assert.equal(tip().getAttribute('popover'), 'manual')
  assert.equal(tip().querySelector('#tip-text').textContent, 'Parts and slots €80')
})

test('keyboard focus opens the tip and the button is described by it; Enter closes and opens it; Escape closes it and a frame around does not hear the key', async () => {
  mounted = mountTip()
  await settle()
  const button = trigger()
  button.focus()
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true', 'focus that shows a ring opens it')
  assert.equal(button.getAttribute('aria-describedby'), tip().id, 'described by the tip while open')
  assert.ok(document.querySelector('.ik-info-tip').classList.contains('ik-info-tip--open'))
  keyboardClick(button)
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'Enter closes it')
  assert.equal(button.getAttribute('aria-describedby'), null)
  keyboardClick(button)
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true', 'Enter opens it again')
  frameHeard.length = 0
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false', 'Escape closes it')
  assert.equal(frameHeard.length, 0, 'and stops there')
})

test('a blur closes the tip', async () => {
  mounted = mountTip()
  await settle()
  const button = trigger()
  button.focus()
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  document.querySelector('#elsewhere').focus()
  button.dispatchEvent(new window.FocusEvent('blur'))
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'false')
})

// A v2 CardEmpty is the row that adds what an empty card is for; with
// `interactive` false it only says what is not there: the same words, no
// plus, no button, nothing for Tab to stop on, and a click does nothing.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { h } = await import('vue')
const { CardEmpty } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const words = () => document.querySelector('.ik-card__empty-text')?.textContent.trim()

test('by default the row is a button with the plus that emits click', async () => {
  const clicks = []
  mounted = mount({ render: () => h(CardEmpty, { onClick: event => clicks.push(event) }, () => 'Add notes') })
  await settle()
  const row = document.querySelector('button.ik-card__empty')
  assert.ok(row, 'a button')
  assert.ok(row.querySelector('.ik-card__empty-plus svg'), 'the plus')
  assert.equal(words(), 'Add notes')
  row.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  assert.equal(clicks.length, 1)
})

test('with interactive false the row only says so: no button, no plus, not focusable, a click emits nothing', async () => {
  const clicks = []
  mounted = mount({ render: () => h(CardEmpty, { interactive: false, onClick: event => clicks.push(event) }, () => 'Nothing ends in the next 60 days.') })
  await settle()
  assert.equal(document.querySelectorAll('button').length, 0, 'no button')
  const row = document.querySelector('.ik-card__empty')
  assert.ok(row, 'the same row')
  assert.equal(row.tagName, 'P')
  assert.equal(row.querySelector('.ik-card__empty-plus'), null, 'no plus')
  assert.equal(row.hasAttribute('tabindex'), false)
  assert.equal(words(), 'Nothing ends in the next 60 days.')
  row.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  assert.equal(clicks.length, 0)
})

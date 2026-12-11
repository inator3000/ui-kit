import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// v2 AccountIdentity: a person in a list — the avatar, the name, "you",
// the account's state (Disabled / Pending chips, left out with
// `stateChip: false` where the group's title already says it; a pending
// person, an invite, has an envelope instead of an avatar, not a letter
// that reads as somebody's initial) and an optional sub-line. The avatar
// and the envelope are not read out: the name beside them is.
const { AccountIdentity } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

async function identity(props) {
  mounted = mount(AccountIdentity, props)
  await settle()
  return document.querySelector('.ik-account-identity')
}
const chips = root => [...root.querySelectorAll('.ik-chip')].map(chip => chip.textContent.trim())
// What a screen reader reads: the text and the named images outside aria-hidden boxes.
function spoken(node) {
  if (node.nodeType === 3) return node.textContent
  if (node.nodeType !== 1 || node.getAttribute('aria-hidden') === 'true') return ''
  if (node.getAttribute('role') === 'img') return ` ${node.getAttribute('aria-label') ?? ''} `
  return [...node.childNodes].map(spoken).join('')
}

test('active: the avatar with the initials, the name, "you" for your own, no state chip', async () => {
  const root = await identity({ name: 'jordan', you: true })
  assert.equal(root.querySelector('.ik-avatar__initials')?.textContent, 'JO')
  assert.match(root.textContent, /jordan\s*you/)
  assert.deepEqual(chips(root), [])
})

test('the avatar is hidden from a screen reader: the name is said once', async () => {
  const root = await identity({ name: 'sam' })
  assert.ok(root.querySelector('.ik-avatar'), 'the avatar is drawn')
  assert.equal(spoken(root).replace(/\s+/g, ' ').trim(), 'sam')
})

test('disabled: a Disabled chip after the name, the avatar still there', async () => {
  const root = await identity({ name: 'shinji', state: 'disabled' })
  assert.deepEqual(chips(root), ['Disabled'])
  assert.equal(root.querySelector('.ik-avatar__initials')?.textContent, 'SH')
})

test('pending: an envelope where the avatar would be, no letter, and a Pending chip', async () => {
  const root = await identity({ name: 'toji suzuhara', state: 'pending' })
  assert.equal(root.querySelector('.ik-avatar'), null)
  const lead = root.firstElementChild
  assert.equal(lead.getAttribute('aria-hidden'), 'true')
  assert.ok(lead.querySelector('svg'), 'an icon is drawn in the avatar place')
  assert.equal(lead.textContent.trim(), '', 'no first letter that reads as an initial')
  assert.deepEqual(chips(root), ['Pending'])
})

test('stateChip: false leaves the state chip out (a group titled Pending says it), the envelope and muted name stay', async () => {
  const root = await identity({ name: 'toji suzuhara', state: 'pending', stateChip: false })
  assert.deepEqual(chips(root), [])
  assert.ok(root.firstElementChild.querySelector('svg'), 'still the envelope')
  assert.ok(root.classList.contains('ik-account-identity--pending'))
  assert.equal(spoken(root).replace(/\s+/g, ' ').trim(), 'toji suzuhara')
})

test('stateChip: false on a disabled account leaves its chip out too; the page\'s own #chips stay', async () => {
  mounted = mount({ render: () => h(AccountIdentity, { name: 'shinji', state: 'disabled', stateChip: false }, { chips: () => 'Owner' }) })
  await settle()
  const root = document.querySelector('.ik-account-identity')
  assert.deepEqual(chips(root), [])
  assert.match(root.textContent, /shinji\s*Owner/)
})

test('the labels are the page\'s words', async () => {
  const root = await identity({ name: 'kaworu', state: 'pending', you: true, youLabel: 'du', pendingLabel: 'Eingeladen' })
  assert.deepEqual(chips(root), ['Eingeladen'])
  assert.match(root.textContent, /kaworu\s*du/)
})

test('a sub-line under the name; avatar: false leaves the avatar out', async () => {
  const root = await identity({ name: 'casey', sub: 'Editor · joined 4 d ago', avatar: false })
  assert.equal(root.querySelector('.ik-avatar'), null)
  assert.match(root.textContent, /casey\s*Editor · joined 4 d ago/)
})

import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// v2 AccountIdentity: a person in a list — the avatar, the name, "you",
// the account's state (Disabled / Pending chips; a pending person has a
// dashed circle with their first letter instead of an avatar) and an
// optional sub-line. The avatar is not read out: the name beside it is.
const { AccountIdentity } = await loadModule('/dist/v2.js')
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
  const root = await identity({ name: 'misaka', you: true })
  assert.equal(root.querySelector('.ik-avatar__initials')?.textContent, 'MI')
  assert.match(root.textContent, /misaka\s*you/)
  assert.deepEqual(chips(root), [])
})

test('the avatar is hidden from a screen reader: the name is said once', async () => {
  const root = await identity({ name: 'rei' })
  assert.ok(root.querySelector('.ik-avatar'), 'the avatar is drawn')
  assert.equal(spoken(root).replace(/\s+/g, ' ').trim(), 'rei')
})

test('disabled: a Disabled chip after the name, the avatar still there', async () => {
  const root = await identity({ name: 'shinji', state: 'disabled' })
  assert.deepEqual(chips(root), ['Disabled'])
  assert.equal(root.querySelector('.ik-avatar__initials')?.textContent, 'SH')
})

test('pending: no avatar but a circle with the first letter, and a Pending chip', async () => {
  const root = await identity({ name: 'toji suzuhara', state: 'pending' })
  assert.equal(root.querySelector('.ik-avatar'), null)
  assert.equal(root.querySelector('[aria-hidden="true"]')?.textContent.trim(), 'T')
  assert.deepEqual(chips(root), ['Pending'])
})

test('the labels are the page\'s words', async () => {
  const root = await identity({ name: 'kaworu', state: 'pending', you: true, youLabel: 'du', pendingLabel: 'Eingeladen' })
  assert.deepEqual(chips(root), ['Eingeladen'])
  assert.match(root.textContent, /kaworu\s*du/)
})

test('a sub-line under the name; avatar: false leaves the avatar out', async () => {
  const root = await identity({ name: 'asuka', sub: 'Editor · joined 4 d ago', avatar: false })
  assert.equal(root.querySelector('.ik-avatar'), null)
  assert.match(root.textContent, /asuka\s*Editor · joined 4 d ago/)
})

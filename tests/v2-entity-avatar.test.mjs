import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The v2 EntityAvatar: an image named `alt` (or `name`) for a screen
// reader, or the name's initials where there is no image or it failed to
// load (a new `src` tries again); `size` sets its box and the letters'
// size; `color` overrides the tone.
const { EntityAvatar } = await loadModule('/dist/v2.js')
const { reactive } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

async function avatar(initial = {}) {
  const props = reactive({ ...initial })
  mounted = mount(EntityAvatar, props)
  await settle()
  return { props, root: () => document.querySelector('.ik-avatar') }
}

test('without an image the initials stand in: first and last word, two letters of one word, a question mark for none', async () => {
  const { props, root } = await avatar({ name: 'Misaka Mikoto' })
  assert.equal(root().getAttribute('role'), 'img')
  assert.equal(root().getAttribute('aria-label'), 'Misaka Mikoto')
  assert.equal(root().querySelector('.ik-avatar__initials').textContent, 'MM')
  assert.equal(root().querySelector('img'), null)
  props.name = 'Rack'
  await settle()
  assert.equal(root().querySelector('.ik-avatar__initials').textContent, 'RA')
  props.name = 'Ñandú del Sur'
  await settle()
  assert.equal(root().querySelector('.ik-avatar__initials').textContent, 'ÑS')
  props.name = ''
  await settle()
  assert.equal(root().querySelector('.ik-avatar__initials').textContent, '?')
  assert.equal(root().getAttribute('aria-label'), 'Avatar')
})

test('an image is shown decorative inside the named frame, and gives way to the initials when it fails; a new src tries again', async () => {
  const { props, root } = await avatar({ name: 'Misaka Mikoto', src: '/api/users/misaka/avatar', alt: 'Misaka' })
  const image = root().querySelector('img')
  assert.equal(image.getAttribute('src'), '/api/users/misaka/avatar')
  assert.equal(image.getAttribute('alt'), '')
  assert.equal(image.getAttribute('aria-hidden'), 'true')
  assert.equal(root().getAttribute('aria-label'), 'Misaka')
  image.dispatchEvent(new window.Event('error'))
  await settle()
  assert.equal(root().querySelector('img'), null)
  assert.equal(root().querySelector('.ik-avatar__initials').textContent, 'MM')
  props.src = '/api/users/misaka/avatar?v=2'
  await settle()
  assert.ok(root().querySelector('img'), 'a new src is tried')
})

test('size sets the box and the letters; shape, tone and color are classes and a custom property', async () => {
  const { props, root } = await avatar({ name: 'Rack', size: 84, shape: 'rounded', tone: 'brand' })
  assert.equal(root().style.getPropertyValue('--ik-avatar-size'), '84px')
  assert.equal(root().style.getPropertyValue('--ik-avatar-font-size'), '30px')
  assert.ok(root().classList.contains('ik-avatar--rounded'))
  assert.ok(root().classList.contains('ik-avatar--brand'))
  assert.equal(root().style.getPropertyValue('--ik-avatar-color'), '')
  props.color = 'var(--color-accent)'
  props.size = 20
  await settle()
  assert.equal(root().style.getPropertyValue('--ik-avatar-color'), 'var(--color-accent)')
  assert.equal(root().style.getPropertyValue('--ik-avatar-font-size'), '10px', 'never under 10px')
  props.size = 0
  await settle()
  assert.equal(root().style.getPropertyValue('--ik-avatar-size'), '36px', 'a size that is no size is the default')
})

test("the avatar's kind decides its shape: a person is round, a workspace a rounded square, whatever shape is asked", async () => {
  const { props, root } = await avatar({ name: 'Misaka', kind: 'user', shape: 'rounded' })
  assert.ok(root().classList.contains('ik-avatar--circle'))
  assert.ok(!root().classList.contains('ik-avatar--rounded'))
  props.kind = 'workspace'
  props.shape = 'circle'
  await settle()
  assert.ok(root().classList.contains('ik-avatar--rounded'))
  assert.ok(!root().classList.contains('ik-avatar--circle'))
  props.kind = undefined
  await settle()
  assert.ok(root().classList.contains('ik-avatar--circle'), 'without a kind, shape as before')
})

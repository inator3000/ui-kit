import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The root EntityAvatar's `kind` decides its shape, as the v2 one's does: a
// person (`user`) is always round, a workspace always a rounded square,
// whatever `shape` asks. The root AccountSettingsCard shows the user round.
const { EntityAvatar, AccountSettingsCard } = await loadModule('/dist/index.js')
const { h, reactive } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

const frame = () => document.querySelector('.inator-entity-avatar')

test("the avatar's kind decides its shape: a person is round, a workspace a rounded square, whatever shape is asked", async () => {
  const props = reactive({ name: 'Misaka', kind: 'user', shape: 'rounded' })
  mounted = mount(EntityAvatar, props)
  await settle()
  assert.ok(frame().classList.contains('inator-entity-avatar--circle'))
  assert.ok(!frame().classList.contains('inator-entity-avatar--rounded'))
  props.kind = 'workspace'
  props.shape = 'circle'
  await settle()
  assert.ok(frame().classList.contains('inator-entity-avatar--rounded'))
  assert.ok(!frame().classList.contains('inator-entity-avatar--circle'))
  props.kind = undefined
  await settle()
  assert.ok(frame().classList.contains('inator-entity-avatar--circle'), 'without a kind, shape as before')
})

test("the AccountSettingsCard shows the user's picture round", async () => {
  mounted = mount({ render: () => h(AccountSettingsCard, { username: 'Asuka Langley' }) })
  await settle()
  assert.ok(frame().classList.contains('inator-entity-avatar--circle'), frame().className)
})

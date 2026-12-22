import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// Two people edit one record: the second save is refused (backend-kit's 409
// `record_changed`), and the form says who changed it and offers the newer
// version, keeping what was typed until the user takes it.
const { ApiError, RecordChangedNotice, recordChange } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const failure = (status, detail) => {
  const body = { detail }
  return new ApiError(new Response(JSON.stringify(body), { status }), 'It changed', body, 'PUT')
}
const at = () => new Date(Date.now() - 3 * 3600_000).toISOString()

test('recordChange reads the refusal, and nothing else', () => {
  const changed_at = at()
  assert.deepEqual(recordChange(failure(409, { code: 'record_changed', message: 'x', params: { changed_by: 'aunt', changed_at, changed_by_you: false } })),
    { changedBy: 'aunt', changedAt: changed_at, changedByYou: false })
  assert.deepEqual(recordChange(failure(409, { code: 'record_changed' })), { changedBy: null, changedAt: null, changedByYou: false })
  assert.equal(recordChange(failure(409, { code: 'workspace_last_owner' })), null)
  assert.equal(recordChange(failure(409, 'record_changed')), null)
  assert.equal(recordChange(failure(400, { code: 'record_changed' })), null)
  assert.equal(recordChange(new Error('record_changed')), null)
})

const words = () => document.querySelector('.ik-record-changed .ik-notice__text')?.textContent.replace(/\s+/g, ' ').trim() ?? null
const REST = ', after you opened it. Nothing is saved yet: what you typed is still here, and loading the newer version replaces it.'
const show = async (change, extra = {}) => {
  mounted?.unmount()
  mounted = mount(RecordChangedNotice, { change, ...extra })
  await settle()
}

test('it says who and when, as far as the server knows, and asks for the newer version', async () => {
  let asked = 0
  await show({ changedBy: 'aunt', changedAt: at(), changedByYou: false }, { onReload: () => { asked += 1 } })
  assert.equal(words(), `Changed by aunt 3h ago${REST}`)
  assert.equal(document.querySelector('.ik-record-changed').getAttribute('role'), 'alert')
  const button = document.querySelector('.ik-record-changed button')
  assert.equal(button.textContent.trim(), 'Load the newer version')
  button.click()
  assert.equal(asked, 1)
  await show({ changedBy: null, changedAt: null, changedByYou: false })
  assert.equal(words(), `Changed by someone else${REST}`)
  await show({ changedBy: 'me', changedAt: null, changedByYou: true })
  assert.equal(words(), `You changed this in another tab or on another device${REST}`)
  await show(null)
  assert.equal(words(), null)
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

const { changedFields } = await loadModule('/dist/v2.js')
after(closeDom)

test('saving a label does not send a stale note or fields the editor omitted', () => {
  const initial = { label: 'Old', note: null, owner: 'A' }
  const patch = changedFields(initial, { label: 'New', note: null, owner: undefined })
  assert.deepEqual(patch, { label: 'New' })
  assert.equal(({ note: 'Newer note', ...patch }).note, 'Newer note')
})

test('intentional clears survive and returning to the original value cancels an edit', () => {
  const initial = { note: 'Hi', label: 'Me', count: 1, active: true, id: 7 }
  const draft = { note: null, label: '', count: 0, active: false, id: 7 }
  assert.deepEqual(changedFields(initial, draft), { note: null, label: '', count: 0, active: false })
  assert.deepEqual(changedFields(initial, { ...initial }), {})
})

test('freshly decoded fields do not count as edits; list order and added fields do', () => {
  const initial = { days: [1, 2], options: { nested: ['a'], b: true } }
  const draft = { days: [1, 2], options: { b: true, nested: ['a'] } }
  assert.deepEqual(changedFields(initial, draft), {})
  draft.days.reverse()
  assert.deepEqual(changedFields(initial, { ...draft, extra: false }), { days: [2, 1], extra: false })
})

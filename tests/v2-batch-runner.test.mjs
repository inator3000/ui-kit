import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, button, closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { withClipboard } from './support/clipboard.mjs'

// v2's BatchRunner (2.61.0) on v2 controls: how many are picked, the action
// (a named, filterable ComboBox; the root's naive groups become headings),
// Run only with an action and a selection, Cancel while it runs, the
// progress and the last outcome. Its result helpers and select-by-login
// dialog are batch-runner-toasts.test.mjs, shared with the root's.
const { BatchRunner, Toaster, clearToasts, toasts } = await loadModule('/dist/v2.js')
const { h, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const items = [{ id: 1, login: 'ann' }, { id: 2, login: 'bob' }]
// The root's naive shape, as steaminator passes it: a group of options.
const actions = [
  { label: 'Check validity', value: 'check' },
  { type: 'group', label: 'Danger', key: 'danger', children: [{ label: 'Delete', value: 'delete' }] },
]

function render(props = {}) {
  const events = []
  const state = ref({ selected: [1], action: null, ...props })
  mounted = mount({
    render: () => h(BatchRunner, {
      items,
      actions,
      selectionTotal: 214,
      concurrency: 3,
      ...state.value,
      'onUpdate:action': value => { events.push(['action', value]); state.value = { ...state.value, action: value } },
      'onUpdate:concurrency': value => events.push(['concurrency', value]),
      onRun: () => events.push(['run']),
      onCancel: () => events.push(['cancel']),
    }),
  })
  return { events, state }
}

const runner = () => document.querySelector('.ik-batch-runner')

test('it says how many are picked of how many, and names the action field and the concurrency', async () => {
  render()
  await settle()
  assert.equal(runner().getAttribute('aria-label'), 'Batch actions')
  assert.match(runner().textContent, /1\/214 selected/)
  const field = runner().querySelector('[role="combobox"]')
  assert.ok(field, 'the action is a combobox')
  assert.equal(accessibleName(field), 'Batch action')
  const concurrency = runner().querySelector('[role="spinbutton"][aria-label="Batch concurrency"]')
  assert.ok(concurrency, 'the concurrency field is named')
  assert.equal(concurrency.value, '3')
  assert.ok(runner().querySelector('button[aria-label="Increase batch concurrency"]'), 'a stepper')
})

test('the actions are offered with a group as its heading, and picking one sets the action', async () => {
  const { events } = render()
  await settle()
  const field = runner().querySelector('[role="combobox"]')
  field.focus()
  field.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  await settle()
  const list = document.querySelector('[role="listbox"]')
  assert.ok(list, 'the list opens')
  assert.deepEqual([...list.querySelectorAll('[role="option"]')].map(o => o.textContent.trim()), ['Check validity', 'Delete'])
  assert.match(list.textContent, /Danger/, 'the group is a heading')
  ;[...list.querySelectorAll('[role="option"]')].find(o => o.textContent.trim() === 'Delete').dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
  await settle()
  assert.deepEqual(events.filter(([name]) => name === 'action'), [['action', 'delete']])
})

test('Run needs an action and a selection; while running it is Cancel and the progress shows', async () => {
  const { events, state } = render()
  await settle()
  assert.equal(button('Run action', runner()).disabled, true, 'no action yet')
  state.value = { ...state.value, action: 'check' }
  await settle()
  button('Run action', runner()).click()
  await settle()
  assert.deepEqual(events.filter(([name]) => name === 'run'), [['run']])
  state.value = { ...state.value, selected: [] }
  await settle()
  assert.equal(button('Run action', runner()).disabled, true, 'nothing picked')
  state.value = {
    ...state.value,
    selected: [1, 2],
    running: true,
    progress: { current: 1, total: 2, succeeded: 0, failed: 1 },
    lastResult: { account_id: 2, login: 'bob', type: 'fail', error: 'Banned' },
  }
  await settle()
  assert.equal(button('Run action', runner()), undefined)
  button('Cancel', runner()).click()
  await settle()
  assert.deepEqual(events.filter(([name]) => name === 'cancel'), [['cancel']])
  const progress = runner().querySelector('[role="progressbar"]')
  assert.ok(progress, 'a progress bar')
  assert.match(runner().textContent, /1\/2/)
  assert.match(runner().textContent, /0 ok/)
  assert.match(runner().textContent, /1 failed/)
  assert.match(runner().querySelector('.ik-batch-runner__last').textContent, /bob\s*Banned/)
})

// Without the clipboard API (a plain-HTTP LAN origin, steaminator's), Copy
// failed falls back to the document's copy command and says it copied only
// when that worked.
test('Copy failed without the clipboard API falls back to the copy command, and says so only when it worked', async () => {
  const results = [{ account_id: 2, login: 'bob', type: 'fail' }, { account_id: 3, login: 'ann', type: 'fail' }]
  const had = Object.getOwnPropertyDescriptor(document, 'execCommand')
  for (const works of [true, false]) {
    clearToasts()
    const copied = []
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: (command) => { copied.push([command, document.querySelector('textarea[readonly]')?.value]); return works },
    })
    mounted = mount({ render: () => [h(Toaster), h(BatchRunner, { items, actions, selected: [], action: null, results, progress: { current: 2, total: 2, succeeded: 0, failed: 2 } })] })
    await settle()
    await withClipboard(async () => {
      button('Copy failed').click()
      await settle()
    }, { refuse: true })
    assert.deepEqual(copied, [['copy', 'ann\nbob']], 'the logins, through the copy command')
    assert.deepEqual(toasts.map(t => [t.tone, t.text]), [works ? ['success', 'Failed logins (2) copied'] : ['error', 'Copy failed']])
    assert.equal(document.querySelector('textarea[readonly]'), null, 'the helper field is gone')
    mounted.unmount()
    mounted = undefined
  }
  // No clipboard API at all (not only a refused write): the same fallback.
  clearToasts()
  const copied = []
  Object.defineProperty(document, 'execCommand', { configurable: true, value: (command) => { copied.push([command, document.querySelector('textarea[readonly]')?.value]); return true } })
  const clipboard = Object.getOwnPropertyDescriptor(globalThis.navigator, 'clipboard')
  Object.defineProperty(globalThis.navigator, 'clipboard', { configurable: true, value: undefined })
  try {
    mounted = mount({ render: () => [h(Toaster), h(BatchRunner, { items, actions, selected: [], action: null, results, progress: { current: 2, total: 2, succeeded: 0, failed: 2 } })] })
    await settle()
    button('Copy failed').click()
    await settle()
    assert.deepEqual(copied, [['copy', 'ann\nbob']], 'without navigator.clipboard')
    assert.deepEqual(toasts.map(t => [t.tone, t.text]), [['success', 'Failed logins (2) copied']])
  } finally {
    if (clipboard) Object.defineProperty(globalThis.navigator, 'clipboard', clipboard)
    else delete globalThis.navigator.clipboard
  }
  if (had) Object.defineProperty(document, 'execCommand', had)
  else delete document.execCommand
})

import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'
import { withClipboard } from './support/clipboard.mjs'

// What BatchRunner says after its result helpers and its select-by-login
// dialog: v2 toasts, shown by the application's `Toaster`, no provider.
const { BatchRunner } = await loadModule('/dist/index.js')
const { Toaster, clearToasts, toasts, TOAST_DURATION } = await loadModule('/dist/v2.js')
const { h, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const items = [{ id: 1, login: 'ann' }, { id: 2, login: 'bob' }, { id: 3, login: 'cy' }]
const actions = [{ label: 'Check validity', value: 'check' }]

async function renderRunner(props = {}) {
  const selected = ref([])
  mounted = mount({
    render: () => [
      h(Toaster),
      h(BatchRunner, {
        items,
        actions,
        action: 'check',
        selected: selected.value,
        'onUpdate:selected': value => { selected.value = value },
        ...props,
      }),
    ],
  })
  await settle()
  return selected
}

const shownToasts = () => [...document.querySelectorAll('.ik-toast')]
  .map(el => ({ text: el.querySelector('.ik-toast__text').textContent, role: el.getAttribute('role'), tone: [...el.classList].find(c => c.startsWith('ik-toast--')) }))

const results = [
  { account_id: 1, login: 'ann', type: 'success' },
  { account_id: 2, login: 'bob', type: 'fail' },
  { account_id: 3, type: 'fail' },
]
// The result helpers stand under the progress block, which a finished run leaves on the page.
const finished = { results, progress: { current: 3, total: 3, succeeded: 1, failed: 2 } }

test('Copy failed puts the failed logins on the clipboard and says how many were copied', async () => {
  await renderRunner(finished)
  const written = await withClipboard(async () => {
    button('Copy failed').click()
    await settle()
  })
  assert.deepEqual(written, ['ID 3\nbob'])
  assert.deepEqual(shownToasts(), [{ text: 'Failed logins (2) copied', role: 'status', tone: 'ik-toast--success' }])
  assert.equal(toasts[0].duration, TOAST_DURATION.success)
})

test('Select failed and Select succeeded take the selection from the results and say what they selected', async () => {
  const selected = await renderRunner(finished)
  button('Select failed').click()
  await settle()
  assert.deepEqual(selected.value, [2, 3])
  assert.deepEqual(shownToasts(), [{ text: 'Selected 2 failed', role: 'status', tone: 'ik-toast--info' }])
  clearToasts()

  button('Select succeeded').click()
  await settle()
  assert.deepEqual(selected.value, [1])
  assert.deepEqual(shownToasts(), [{ text: 'Selected 1 OK', role: 'status', tone: 'ik-toast--info' }])
})

async function pasteLogins(text) {
  // Icon-only: named by its aria-label, no visible text.
  const open = document.querySelector('button[aria-label="Paste logins"]')
  assert.ok(open, 'the Paste logins button')
  open.click()
  await settle()
  const field = document.querySelector('.inator-batch-runner__login-input textarea')
  assert.ok(field, 'the select-by-login dialog is open')
  type(field, text)
  await settle()
  button('Select matching').click()
  await settle()
}

test('pasted logins select the matching rows and say how many, as a success toast', async () => {
  const selected = await renderRunner({ showSelectByLogin: true })
  await pasteLogins('BOB:hunter2\n\ncy\nnobody')
  assert.deepEqual(selected.value, [2, 3], 'matched without case, the password part ignored')
  assert.deepEqual(shownToasts(), [{ text: 'Selected 2 accounts', role: 'status', tone: 'ik-toast--success' }])
  assert.equal(document.querySelector('.inator-batch-runner__login-input'), null, 'the dialog closed')
})

test('pasted logins that match nothing warn, and the selection is emptied', async () => {
  const selected = await renderRunner({ showSelectByLogin: true })
  selected.value = [1]
  await settle()
  await pasteLogins('nobody')
  assert.deepEqual(selected.value, [])
  assert.deepEqual(shownToasts(), [{ text: 'No matching accounts found', role: 'alert', tone: 'ik-toast--warning' }])
  assert.equal(toasts[0].duration, TOAST_DURATION.warning)
})

test('a resolver that fails is an error toast with its message, and the dialog stays open', async () => {
  const selected = await renderRunner({
    showSelectByLogin: true,
    resolveByLogin: async () => { throw new Error('Accounts service is down') },
  })
  await pasteLogins('ann')
  assert.deepEqual(selected.value, [])
  assert.deepEqual(shownToasts(), [{ text: 'Accounts service is down', role: 'alert', tone: 'ik-toast--error' }])
  assert.equal(toasts[0].duration, TOAST_DURATION.error)
  assert.ok(document.querySelector('.inator-batch-runner__login-input'), 'still open to try again')
})

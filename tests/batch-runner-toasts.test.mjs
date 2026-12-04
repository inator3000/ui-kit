import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'
import { withClipboard } from './support/clipboard.mjs'

// What BatchRunner says after its result helpers and its select-by-login
// dialog: v2 toasts, shown by the application's `Toaster`, no provider.
// The root's BatchRunner and v2's (2.61.0) say the same; each is checked.
const root = await loadModule('/dist/index.js')
const v2 = await loadModule('/dist/v2.js')
const { Toaster, clearToasts, toasts, TOAST_DURATION } = v2
const ENTRIES = [
  { name: 'root', BatchRunner: root.BatchRunner, logins: '.inator-batch-runner__login-input textarea' },
  { name: 'v2', BatchRunner: v2.BatchRunner, logins: 'textarea.ik-batch-runner__logins, .ik-batch-runner__logins textarea' },
]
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

async function renderRunner(entry, props = {}) {
  const { BatchRunner } = entry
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

// Open: the field is on the page and not in a closed dialog (v2's Modal keeps
// a closed native <dialog> in the page; the root's removes its card).
const isOpen = field => Boolean(field) && field.closest('dialog')?.open !== false

async function pasteLogins(entry, text) {
  // Icon-only: named by its aria-label, no visible text.
  const open = document.querySelector('button[aria-label="Paste logins"]')
  assert.ok(open, 'the Paste logins button')
  open.click()
  await settle()
  const field = document.querySelector(entry.logins)
  assert.ok(field, 'the select-by-login dialog is open')
  type(field, text)
  await settle()
  button('Select matching').click()
  await settle()
  // v2's sheet slides out before its <dialog> closes.
  await new Promise(resolve => setTimeout(resolve, 400))
}

for (const entry of ENTRIES) {
  test(`${entry.name}: Copy failed puts the failed logins on the clipboard and says how many were copied`, async () => {
    await renderRunner(entry, finished)
    const written = await withClipboard(async () => {
      button('Copy failed').click()
      await settle()
    })
    assert.deepEqual(written, ['ID 3\nbob'])
    assert.deepEqual(shownToasts(), [{ text: 'Failed logins (2) copied', role: 'status', tone: 'ik-toast--success' }])
    assert.equal(toasts[0].duration, TOAST_DURATION.success)
  })

  test(`${entry.name}: Select failed and Select succeeded take the selection from the results and say what they selected`, async () => {
    const selected = await renderRunner(entry, finished)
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


  test(`${entry.name}: pasted logins select the matching rows and say how many, as a success toast`, async () => {
    const selected = await renderRunner(entry, { showSelectByLogin: true })
    await pasteLogins(entry, 'BOB:hunter2\n\ncy\nnobody')
    assert.deepEqual(selected.value, [2, 3], 'matched without case, the password part ignored')
    assert.deepEqual(shownToasts(), [{ text: 'Selected 2 accounts', role: 'status', tone: 'ik-toast--success' }])
    assert.equal(isOpen(document.querySelector(entry.logins)), false, 'the dialog closed')
  })

  test(`${entry.name}: pasted logins that match nothing warn, and the selection is emptied`, async () => {
    const selected = await renderRunner(entry, { showSelectByLogin: true })
    selected.value = [1]
    await settle()
    await pasteLogins(entry, 'nobody')
    assert.deepEqual(selected.value, [])
    assert.deepEqual(shownToasts(), [{ text: 'No matching accounts found', role: 'alert', tone: 'ik-toast--warning' }])
    assert.equal(toasts[0].duration, TOAST_DURATION.warning)
  })

  test(`${entry.name}: a resolver that fails is an error toast with its message, and the dialog stays open`, async () => {
    const selected = await renderRunner(entry, {
      showSelectByLogin: true,
      resolveByLogin: async () => { throw new Error('Accounts service is down') },
    })
    await pasteLogins(entry, 'ann')
    assert.deepEqual(selected.value, [])
    assert.deepEqual(shownToasts(), [{ text: 'Accounts service is down', role: 'alert', tone: 'ik-toast--error' }])
    assert.equal(toasts[0].duration, TOAST_DURATION.error)
    assert.ok(isOpen(document.querySelector(entry.logins)), 'still open to try again')
  })
}

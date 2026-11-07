import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { withClipboard } from './support/clipboard.mjs'

const { BatchActionBar } = await loadModule('/dist/index.js')
// The bar's messages are v2 toasts: the queue is the module's own, shared
// with `dist/index.js` (one module per source file), so no provider wraps it.
const { Toaster, clearToasts, toasts, TOAST_DURATION } = await loadModule('/dist/v2.js')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { h, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const items = [{ id: 1, login: 'a' }, { id: 2, login: 'b' }, { id: 3, login: 'c' }]

/** A page's bar with a Delete action under the app's Toaster; `selected` drives it like v-model. */
async function renderBar(props = {}) {
  const selected = ref([])
  mounted = mount({
    render: () => [
      h(Toaster),
      h(BatchActionBar, {
        items,
        selected: selected.value,
        'onUpdate:selected': value => { selected.value = value },
        ...props,
      }, {
        default: ({ selected: keys }) =>
          h('button', { type: 'button', disabled: keys.length === 0 }, 'Delete'),
      }),
    ],
  })
  await settle()
  return selected
}

const bar = () => document.querySelector('.inator-batch-action-bar')
const buttons = () => [...document.querySelectorAll('button')]
  .map(element => element.textContent.trim())
const shownToasts = () => [...document.querySelectorAll('.ik-toast')]
  .map(el => ({ text: el.querySelector('.ik-toast__text').textContent, role: el.getAttribute('role'), tone: [...el.classList].find(c => c.startsWith('ik-toast--')) }))

test('BatchActionBar appears only with a selection by default', async () => {
  const selected = await renderBar()
  assert.equal(button('Delete'), undefined)

  selected.value = [1]
  await settle()
  assert.ok(button('Delete'))
})

// netruninator3000's inventory: the bar appearing on the first selected row
// pushed the table down under the pointer, so the next click hit another row.
test('a persistent BatchActionBar is there with nothing selected', async () => {
  await renderBar({ persistent: true })
  assert.ok(bar())
  assert.match(bar().textContent, /\b0 selected\b/)
  assert.equal(button('Delete').disabled, true)
  assert.equal(button('Clear').disabled, true)
  assert.equal(button('Copy Logins').disabled, true)
  assert.equal(button('Select All').disabled, false)
})

test('selecting rows in a persistent BatchActionBar adds and removes no element', async () => {
  const selected = await renderBar({ persistent: true })
  const before = buttons()

  selected.value = [1, 2]
  await settle()
  assert.match(bar().textContent, /\b2 selected\b/)
  assert.deepEqual(buttons(), before)
  assert.equal(button('Delete').disabled, false)
  assert.equal(button('Clear').disabled, false)

  selected.value = items.map(item => item.id)
  await settle()
  assert.deepEqual(buttons(), before)
  assert.equal(button('Select All').disabled, true)
})

test('a persistent BatchActionBar clears the selection', async () => {
  const selected = await renderBar({ persistent: true })
  selected.value = [1, 3]
  await settle()

  button('Clear').click()
  await settle()
  assert.deepEqual(selected.value, [])
  assert.match(bar().textContent, /\b0 selected\b/)
})

test('a persistent BatchActionBar shows only the helpers a page asks for', async () => {
  await renderBar({ persistent: true, helpers: ['clear'] })
  assert.deepEqual(buttons(), ['Clear', 'Delete'])
})

test('Select All stays available while the selection holds only rows a filter hid', async () => {
  const selected = await renderBar({ persistent: true })
  selected.value = [7, 8, 9]
  await settle()
  assert.equal(button('Select All').disabled, false)

  button('Select All').click()
  await settle()
  assert.deepEqual(selected.value, [1, 2, 3])
})

test('Copy Logins puts the selected logins on the clipboard and says how many, as a success toast', async () => {
  const selected = await renderBar({ persistent: true })
  selected.value = [3, 1]
  await settle()
  const written = await withClipboard(async () => {
    button('Copy Logins').click()
    await settle()
  })
  assert.deepEqual(written, ['a\nc'], 'sorted, one per line')
  assert.deepEqual(shownToasts(), [{ text: 'Logins (2) copied', role: 'status', tone: 'ik-toast--success' }])
  assert.equal(toasts[0].duration, TOAST_DURATION.success, 'a timed toast, not one that stands')
})

test('Copy Logins with a selection of rows the list no longer holds warns that there is nothing to copy', async () => {
  const selected = await renderBar({ persistent: true })
  selected.value = [7, 8]
  await settle()
  const written = await withClipboard(async () => {
    button('Copy Logins').click()
    await settle()
  })
  assert.deepEqual(written, [])
  assert.deepEqual(shownToasts(), [{ text: 'Nothing to copy', role: 'alert', tone: 'ik-toast--warning' }])
})

test('Select OK and Select Failed take the selection from the results and say what they selected', async () => {
  const results = [
    { account_id: 1, login: 'a', type: 'success' },
    { account_id: 2, login: 'b', type: 'fail' },
    { account_id: 3, login: 'c', type: 'fail' },
  ]
  const selected = await renderBar({ persistent: true, results })
  button('Select Failed').click()
  await settle()
  assert.deepEqual(selected.value, [2, 3])
  assert.deepEqual(shownToasts(), [{ text: 'Selected 2 failed', role: 'status', tone: 'ik-toast--info' }])
  clearToasts()

  button('Select OK').click()
  await settle()
  assert.deepEqual(selected.value, [1])
  assert.deepEqual(shownToasts(), [{ text: 'Selected 1 OK', role: 'status', tone: 'ik-toast--info' }])
})

test('Select OK with no OK result leaves the selection and says so', async () => {
  const selected = await renderBar({ persistent: true, results: [{ account_id: 2, login: 'b', type: 'fail' }] })
  selected.value = [1]
  await settle()
  button('Select OK').click()
  await settle()
  assert.deepEqual(selected.value, [1])
  assert.deepEqual(shownToasts(), [{ text: 'No OK results', role: 'status', tone: 'ik-toast--info' }])
})

test('Copy Failed copies the failed logins (an id for a result without a login) and says so', async () => {
  await renderBar({ persistent: true, results: [
    { account_id: 1, login: 'a', type: 'success' },
    { account_id: 9, type: 'fail' },
    { account_id: 2, login: 'b', type: 'fail' },
  ] })
  const written = await withClipboard(async () => {
    button('Copy Failed').click()
    await settle()
  })
  assert.deepEqual(written, ['ID 9\nb'])
  assert.deepEqual(shownToasts(), [{ text: 'Failed logins (2) copied', role: 'status', tone: 'ik-toast--success' }])
})

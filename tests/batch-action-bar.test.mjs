import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { BatchActionBar } = await loadModule('/dist/index.js')
const { NMessageProvider } = await loadModule('naive-ui')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { h, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const items = [{ id: 1, login: 'a' }, { id: 2, login: 'b' }, { id: 3, login: 'c' }]

/** A page's bar with a Delete action; `selected` drives it like v-model. */
async function renderBar(props = {}) {
  const selected = ref([])
  mounted = mount({
    render: () => h(NMessageProvider, null, () =>
      h(BatchActionBar, {
        items,
        selected: selected.value,
        'onUpdate:selected': value => { selected.value = value },
        ...props,
      }, {
        default: ({ selected: keys }) =>
          h('button', { type: 'button', disabled: keys.length === 0 }, 'Delete'),
      })),
  })
  await settle()
  return selected
}

const bar = () => document.querySelector('.inator-batch-action-bar')
const buttons = () => [...document.querySelectorAll('button')]
  .map(element => element.textContent.trim())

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

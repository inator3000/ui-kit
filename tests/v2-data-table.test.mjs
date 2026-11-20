import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// A v2 DataTable shows each row's value of each column, an em dash for an
// empty one, the `cell` slot for the rest; a sortable header is a button
// whose press asks for the column's first direction, then the other way,
// and the sorted header says so (aria-sort). A ColumnPicker lists the shown
// columns in order with Move up/down and Remove (not for a locked one),
// and the others grouped under their class, found by a search; each change
// emits the whole new order. Layout (the sticky column, the sideways
// scroll, where the panel lands) is the browser test.
const { DataTable, ColumnPicker } = await loadModule('/dist/v2.js')
const { h, reactive, createApp } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function mount(render) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render })
  app.mount(root)
  mounted = { unmount() { app.unmount(); root.remove() } }
}

const columns = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'ram', label: 'RAM', sortable: true, align: 'end', firstDirection: 'desc' },
  { key: 'notes', label: 'Notes' },
]
const rows = [
  { id: 'a', name: 'Rack 1', ram: 64, notes: '' },
  { id: 'b', name: 'NUC', ram: null, notes: 'shelf' },
]
const cells = () => [...document.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent.trim()))
const header = label => [...document.querySelectorAll('thead th')].find(th => th.textContent.trim() === label)

test('each cell shows the row\'s value of its column; null and blank show an em dash; the cell slot draws the rest', async () => {
  mount(() => h(DataTable, { columns, rows, rowKey: row => row.id }, {
    cell: ({ column, value }) => column.key === 'ram' ? `${value} GB` : String(value),
  }))
  await settle()
  assert.deepEqual(cells(), [['Rack 1', '64 GB', '—'], ['NUC', '—', 'shelf']])
  assert.equal(document.querySelectorAll('td .ik-data-table__empty').length, 2, 'the dash is marked empty, not passed to the slot')
})

test('value(row, column) gives the cells instead of the row\'s own fields', async () => {
  mount(() => h(DataTable, { columns, rows, value: (row, column) => (column.key === 'notes' ? row.id : row[column.key]) }))
  await settle()
  assert.deepEqual(cells().map(row => row[2]), ['a', 'b'])
})

test('a sortable header is a button: the first press asks for the column\'s first direction, a second the other; the sorted one has aria-sort', async () => {
  const state = reactive({ sort: { key: 'name', direction: 'asc' }, asked: [] })
  mount(() => h(DataTable, {
    columns, rows, sort: state.sort,
    'onUpdate:sort': (sort) => { state.sort = sort; state.asked.push(sort) },
  }))
  await settle()
  assert.equal(header('Name').getAttribute('aria-sort'), 'ascending')
  assert.equal(header('RAM').getAttribute('aria-sort'), null)
  assert.equal(header('Notes').querySelector('button'), null, 'a column that is not sortable has no button')
  header('RAM').querySelector('button').click()
  await settle()
  assert.deepEqual(state.asked.at(-1), { key: 'ram', direction: 'desc' }, 'its firstDirection')
  assert.equal(header('RAM').getAttribute('aria-sort'), 'descending')
  assert.equal(header('Name').getAttribute('aria-sort'), null)
  header('RAM').querySelector('button').click()
  await settle()
  assert.deepEqual(state.asked.at(-1), { key: 'ram', direction: 'asc' })
  header('Name').querySelector('button').click()
  await settle()
  assert.deepEqual(state.asked.at(-1), { key: 'name', direction: 'asc' }, 'asc without a firstDirection')
})

const options = [
  { key: 'name', label: 'Name', locked: true },
  { key: 'status', label: 'Status' },
  { key: 'maker', label: 'Maker' },
  { key: 'server.ram', label: 'RAM', group: 'Server' },
  { key: 'server.motherboard', label: 'Motherboard', group: 'Server' },
  { key: 'phone.storage', label: 'Storage', group: 'Phone' },
]

function mountPicker(state) {
  mount(() => h(ColumnPicker, {
    modelValue: state.keys,
    options,
    'onUpdate:modelValue': (keys) => { state.keys = keys; state.emitted.push(keys) },
  }))
}
const button = () => document.querySelector('.ik-column-picker__button')
const shownNames = () => [...document.querySelectorAll('.ik-column-picker__row')].map(row => row.dataset.key)
const addRows = () => [...document.querySelectorAll('.ik-column-picker__addable > *')].map(el => `${el.tagName === 'H4' ? '#' : '+'}${el.textContent.trim()}`)
const tool = (key, name) => document.querySelector(`.ik-column-picker__row[data-key="${key}"] [data-tool="${name}"]`)

test('the picker lists the shown columns in order and the others grouped by class, ungrouped first; it focuses the search on opening', async () => {
  const state = reactive({ keys: ['name', 'server.ram'], emitted: [] })
  mountPicker(state)
  await settle()
  assert.equal(button().getAttribute('aria-expanded'), 'false')
  button().click()
  await settle()
  assert.equal(button().getAttribute('aria-expanded'), 'true')
  assert.equal(document.activeElement, document.querySelector('.ik-column-picker__search'))
  assert.deepEqual(shownNames(), ['name', 'server.ram'])
  assert.deepEqual(addRows(), ['+Status', '+Maker', '#Server', '+Motherboard', '#Phone', '+Storage'])
  assert.equal(tool('name', 'remove'), null, 'a locked column cannot be removed')
  assert.equal(tool('name', 'up').disabled, true)
  assert.equal(tool('server.ram', 'down').disabled, true)
  assert.equal(tool('server.ram', 'remove').getAttribute('aria-label'), 'Remove Server RAM')
})

test('the search keeps the columns whose label or class has every word, in any case and without accents', async () => {
  const state = reactive({ keys: ['name'], emitted: [] })
  mountPicker(state)
  await settle()
  button().click()
  await settle()
  const search = document.querySelector('.ik-column-picker__search')
  search.value = 'SERVER mother'
  search.dispatchEvent(new window.Event('input'))
  await settle()
  assert.deepEqual(addRows(), ['#Server', '+Motherboard'])
  search.value = 'stórage'
  search.dispatchEvent(new window.Event('input'))
  await settle()
  assert.deepEqual(addRows(), ['#Phone', '+Storage'])
  search.value = 'gpu'
  search.dispatchEvent(new window.Event('input'))
  await settle()
  assert.deepEqual(addRows(), ['+No field matches'], 'no rows, and the words say why')
})

test('add, move and remove each emit the whole new order; a moved column keeps the focus', async () => {
  const state = reactive({ keys: ['name', 'status'], emitted: [] })
  mountPicker(state)
  await settle()
  button().click()
  await settle()
  document.querySelector('[aria-label="Add Server RAM"]').click()
  await settle()
  assert.deepEqual(state.keys, ['name', 'status', 'server.ram'])
  tool('server.ram', 'up').click()
  await settle()
  assert.deepEqual(state.keys, ['name', 'server.ram', 'status'])
  assert.equal(document.activeElement, tool('server.ram', 'up'), 'focus stays on the moved row')
  tool('server.ram', 'up').click()
  await settle()
  assert.deepEqual(state.keys, ['server.ram', 'name', 'status'], 'a locked column can still be moved past')
  assert.equal(document.activeElement, tool('server.ram', 'down'), 'at the top the other arrow takes the focus')
  tool('status', 'remove').click()
  await settle()
  assert.deepEqual(state.keys, ['server.ram', 'name'])
  assert.equal(state.emitted.length, 4)
})

// thinginator3000: a column the application put there ("auto") or keeps out
// for now ("Hidden: all Owned") says so in the panel, to a screen reader too.
test('an option\'s badge stands beside its name and its note under it, shown or to add; the note is read with Add', async () => {
  const state = reactive({ keys: ['name', 'server.ram'], emitted: [] })
  mount(() => h(ColumnPicker, {
    modelValue: state.keys,
    options: options.map(option => option.key === 'server.ram'
      ? { ...option, badge: 'auto', note: 'From the class filter' }
      : option.key === 'status' ? { ...option, note: 'Hidden: all Owned' } : option),
    'onUpdate:modelValue': (keys) => { state.keys = keys; state.emitted.push(keys) },
  }))
  await settle()
  button().click()
  await settle()
  const ram = document.querySelector('.ik-column-picker__row[data-key="server.ram"]')
  assert.equal(ram.querySelector('.ik-column-picker__badge')?.textContent.trim(), 'auto')
  assert.equal(ram.querySelector('.ik-column-picker__note')?.textContent.trim(), 'From the class filter')
  assert.equal(document.querySelector('.ik-column-picker__row[data-key="name"] .ik-column-picker__badge'), null, 'none without one')
  const status = document.querySelector('[aria-label="Add Status, Hidden: all Owned"]')
  assert.ok(status, 'the note is part of the button\'s name')
  assert.equal(status.querySelector('.ik-column-picker__note')?.textContent.trim(), 'Hidden: all Owned')
  status.click()
  await settle()
  assert.deepEqual(state.keys, ['name', 'server.ram', 'status'])
})

test('each shown column has a grip to drag it by, out of the screen reader\'s way (the arrows are its way)', async () => {
  const state = reactive({ keys: ['name', 'status', 'maker'], emitted: [] })
  mountPicker(state)
  await settle()
  button().click()
  await settle()
  const grips = [...document.querySelectorAll('.ik-column-picker__row .ik-column-picker__grip')]
  assert.equal(grips.length, 3)
  assert.ok(grips.every(grip => grip.getAttribute('aria-hidden') === 'true' && grip.title === 'Drag to move'))
})

test('Escape closes the panel and gives the focus back to the button', async () => {
  const state = reactive({ keys: ['name'], emitted: [] })
  mountPicker(state)
  await settle()
  button().click()
  await settle()
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(button().getAttribute('aria-expanded'), 'false')
  assert.equal(document.activeElement, button())
  assert.equal(state.emitted.length, 0)
})

test('a later sort (thenBy) tells a screen reader its order and way, without aria-sort; one for the first sort\'s column is ignored', async () => {
  mount(() => h(DataTable, {
    columns, rows,
    sort: { key: 'name', direction: 'asc' },
    thenBy: [{ key: 'ram', direction: 'desc' }, { key: 'name', direction: 'desc' }],
  }))
  await settle()
  const button = label => header(label).querySelector('button')
  assert.equal(button('RAM').getAttribute('aria-description'), 'then by, descending')
  assert.equal(header('RAM').getAttribute('aria-sort'), null)
  assert.equal(header('Name').getAttribute('aria-sort'), 'ascending')
  assert.equal(button('Name').getAttribute('aria-description'), null, 'the first sort is not a later one too')
})

test('thenByLabel words a later sort\'s description in the application\'s language', async () => {
  mount(() => h(DataTable, {
    columns, rows,
    sort: { key: 'name', direction: 'asc' },
    thenBy: [{ key: 'ram', direction: 'desc' }],
    thenByLabel: direction => (direction === 'asc' ? 'далі за зростанням' : 'далі за спаданням'),
  }))
  await settle()
  assert.equal(header('RAM').querySelector('button').getAttribute('aria-description'), 'далі за спаданням')
})

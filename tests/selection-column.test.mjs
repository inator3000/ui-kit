import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package, as an application receives it.
const { selectionColumn } = await loadModule('/dist/index.js')
const { NConfigProvider, NDataTable, darkTheme } = await loadModule('naive-ui')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { h, shallowRef } = await import('vue')
useBuiltStyles()
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const HOSTS = ['alpha.example', 'beta.example', 'gamma.example', 'delta.example']

/**
 * An application's selectable table: the checked keys live in the app, as
 * with naive's `checked-row-keys`, and `locked` rows cannot be selected.
 */
function renderTable({ checked = [], locked = [], options = {} } = {}) {
  const rows = HOSTS.map((name, index) => ({ id: `id-${index}`, name }))
  const keys = shallowRef(checked)
  const updates = []
  const changes = []
  const column = selectionColumn({
    rowKey: row => row.id,
    rows: () => rows,
    checkedRowKeys: () => keys.value,
    onUpdateCheckedRowKeys: (next, change) => {
      updates.push(next)
      changes.push([change?.action, change?.rows.map(row => row.name)])
      keys.value = next
    },
    rowLabel: row => `Select ${row.name}`,
    disabled: row => locked.includes(row.name),
    ...options,
  })
  mounted = mount({
    render: () => h(NDataTable, {
      columns: [column, { title: 'Domain', key: 'name' }],
      data: rows,
      rowKey: row => row.id,
    }),
  })
  return { changes, keys, updates }
}

function checkboxes() {
  return [...document.querySelectorAll('input[type="checkbox"]')]
}

/** What a screen reader says of the box: "true", "false" or "mixed". */
function state(box) {
  return box.indeterminate ? 'mixed' : String(box.checked)
}

function checkbox(name) {
  const found = checkboxes().find(candidate => accessibleName(candidate) === name)
  assert.ok(found, `no checkbox named "${name}"`)
  return found
}

async function click(name, init = {}) {
  checkbox(name).dispatchEvent(new window.MouseEvent('click', { bubbles: true, ...init }))
  await settle()
}

test('every checkbox has a name a screen reader can say', async () => {
  renderTable()
  await settle()

  assert.deepEqual(checkboxes().map(accessibleName), [
    'Select all rows',
    ...HOSTS.map(name => `Select ${name}`),
  ])
  // Still reachable with Tab, in row order.
  const stops = tabStops().filter(element => element.type === 'checkbox')
  assert.deepEqual(stops.map(accessibleName), checkboxes().map(accessibleName))
})

test('the header checkbox name can be the application’s', async () => {
  renderTable({ options: { allLabel: 'Select every listed domain' } })
  await settle()

  assert.ok(checkbox('Select every listed domain'))
})

test('a row checkbox selects and unselects its row', async () => {
  const { keys } = renderTable()
  await settle()

  await click('Select beta.example')
  assert.deepEqual(keys.value, ['id-1'])
  assert.equal(state(checkbox('Select beta.example')), 'true')

  await click('Select beta.example')
  assert.deepEqual(keys.value, [])
  assert.equal(state(checkbox('Select beta.example')), 'false')
})

test('the header shows none, some or all, and selects or clears the shown rows', async () => {
  // `elsewhere` is selected but not in the table (another search's result).
  const { keys } = renderTable({ checked: ['elsewhere', 'id-0'] })
  await settle()
  assert.equal(state(checkbox('Select all rows')), 'mixed')

  await click('Select all rows')
  assert.deepEqual(keys.value, ['elsewhere', 'id-0', 'id-1', 'id-2', 'id-3'])
  assert.equal(state(checkbox('Select all rows')), 'true')

  await click('Select all rows')
  assert.deepEqual(keys.value, ['elsewhere'])
  assert.equal(state(checkbox('Select all rows')), 'false')
})

test('a disabled row cannot be selected, and select-all leaves it out', async () => {
  const { keys, updates } = renderTable({ locked: ['gamma.example'] })
  await settle()

  assert.equal(checkbox('Select gamma.example').disabled, true)
  await click('Select gamma.example')
  assert.deepEqual(updates, [])

  await click('Select all rows')
  assert.deepEqual(keys.value, ['id-0', 'id-1', 'id-3'])
  // Every selectable row is selected: the header says all.
  assert.equal(state(checkbox('Select all rows')), 'true')
})

test('shift-click selects every selectable row between the last clicked one and this one', async () => {
  const { keys } = renderTable({ locked: ['gamma.example'] })
  await settle()

  await click('Select alpha.example')
  await click('Select delta.example', { shiftKey: true })

  assert.deepEqual(keys.value, ['id-0', 'id-1', 'id-3'])

  await click('Select alpha.example', { shiftKey: true })
  assert.deepEqual(keys.value, [])
})

// The keys alone cannot tell these apart: an application with an "all
// matching" selection drops it on the header's clear, not on a row's.
test('the application is told what changed the selection: a row, a range or the header', async () => {
  const { changes } = renderTable({ locked: ['gamma.example'] })
  await settle()

  await click('Select beta.example')
  await click('Select beta.example')
  await click('Select alpha.example')
  await click('Select delta.example', { shiftKey: true })
  await click('Select alpha.example', { shiftKey: true })
  await click('Select all rows')
  await click('Select all rows')

  const shown = ['alpha.example', 'beta.example', 'delta.example']
  assert.deepEqual(changes, [
    ['check', ['beta.example']],
    ['uncheck', ['beta.example']],
    ['check', ['alpha.example']],
    ['check', shown],
    ['uncheck', shown],
    ['checkAll', shown],
    ['uncheckAll', shown],
  ])
})

test('unticking the last selected row is a row\'s uncheck, not the header\'s clear', async () => {
  const { changes, keys } = renderTable({ checked: ['id-2'] })
  await settle()

  await click('Select gamma.example')

  assert.deepEqual(keys.value, [])
  assert.deepEqual(changes, [['uncheck', ['gamma.example']]])
})

test('with every row disabled the header cannot select anything', async () => {
  const { updates } = renderTable({ locked: HOSTS })
  await settle()

  await click('Select all rows')

  assert.deepEqual(updates, [])
  assert.equal(state(checkbox('Select all rows')), 'false')
})

test('the column looks like naive-ui’s own selection column', async () => {
  const rows = [{ id: 1, name: 'alpha.example' }]
  const named = selectionColumn({
    rowKey: row => row.id,
    rows: () => rows,
    checkedRowKeys: () => [],
    onUpdateCheckedRowKeys: () => {},
    rowLabel: row => `Select ${row.name}`,
  })
  const cells = {}
  for (const [kind, column] of [['naive', { type: 'selection' }], ['named', named]]) {
    mounted = mount({
      render: () => h(NConfigProvider, { theme: darkTheme }, () => h(NDataTable, {
        columns: [column, { title: 'Domain', key: 'name' }],
        data: rows,
        rowKey: row => row.id,
        size: 'small',
      })),
    })
    await settle()
    const style = selector => {
      const computed = getComputedStyle(document.querySelector(selector))
      // The width comes from the <col>, compared below.
      return Object.fromEntries(['paddingLeft', 'paddingRight', 'paddingTop', 'textAlign', 'lineHeight']
        .map(property => [property, computed[property]]))
    }
    cells[kind] = {
      head: style('.n-data-table-th'),
      body: style('.n-data-table-td'),
      col: document.querySelector('col').style.width,
    }
    mounted.unmount()
    mounted = undefined
    await settle()
  }

  assert.deepEqual(cells.named, cells.naive)
})

test('a selection the application refuses leaves the boxes as the application says', async () => {
  const rows = [{ id: 1, name: 'alpha.example' }, { id: 2, name: 'beta.example' }]
  const keys = shallowRef([2])
  mounted = mount({
    render: () => h(NDataTable, {
      columns: [selectionColumn({
        rowKey: row => row.id,
        rows: () => rows,
        checkedRowKeys: () => keys.value,
        // Busy elsewhere: the application keeps its selection.
        onUpdateCheckedRowKeys: () => {},
        rowLabel: row => `Select ${row.name}`,
      }), { title: 'Domain', key: 'name' }],
      data: rows,
      rowKey: row => row.id,
    }),
  })
  await settle()

  await click('Select alpha.example')
  await click('Select all rows')

  assert.equal(state(checkbox('Select alpha.example')), 'false')
  assert.equal(state(checkbox('Select beta.example')), 'true')
  assert.equal(state(checkbox('Select all rows')), 'mixed')
})

import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { useCursorPager, useTableAutoLoad } = await loadModule('/src/composables/index.ts')
const { NDataTable } = await loadModule('naive-ui')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { computed, h, shallowRef } = await import('vue')

const ROW_PX = 40
const VIEWPORT_PX = 300
const AHEAD_PX = 100

// happy-dom lays nothing out, so the table body reports the height its rows
// would take in a browser: ROW_PX per shown row in a VIEWPORT_PX window.
const layout = { rows: 0, scrollTop: 0, hidden: false }
const isTableBody = element => element.classList?.contains('v-vl')
function inheritedDescriptor(prototype, name) {
  for (let owner = prototype; owner; owner = Object.getPrototypeOf(owner)) {
    const descriptor = Object.getOwnPropertyDescriptor(owner, name)
    if (descriptor) return descriptor
  }
  return undefined
}

// On HTMLElement, below where happy-dom defines each of them.
const patched = ['scrollHeight', 'clientHeight', 'scrollTop'].map((name) => {
  const own = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, name)
  const original = inheritedDescriptor(window.HTMLElement.prototype, name)
  Object.defineProperty(window.HTMLElement.prototype, name, {
    configurable: true,
    get() {
      if (!isTableBody(this)) return original?.get?.call(this) ?? 0
      if (layout.hidden) return 0
      if (name === 'scrollHeight') return layout.rows * ROW_PX
      if (name === 'clientHeight') return VIEWPORT_PX
      return layout.scrollTop
    },
    set(value) {
      if (isTableBody(this) && name === 'scrollTop') layout.scrollTop = value
      else original?.set?.call(this, value)
    },
  })
  return [name, own]
})

after(async () => {
  for (const [name, original] of patched) {
    if (original) Object.defineProperty(window.HTMLElement.prototype, name, original)
    else delete window.HTMLElement.prototype[name]
  }
  await closeDom()
})

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  layout.rows = 0
  layout.scrollTop = 0
  layout.hidden = false
  await settle()
})

/**
 * A server with `total` rows in pages of `pageSize`; `fail(cursor)` makes a
 * page request fail.
 */
function server({ total, pageSize = 5, fail = () => false }) {
  const requests = []
  async function fetchPage(cursor) {
    requests.push(cursor)
    if (fail(cursor)) throw new Error('Could not load more items')
    const start = cursor === null ? 0 : Number(cursor)
    const end = Math.min(total, start + pageSize)
    const items = Array.from({ length: end - start }, (_, index) => ({
      id: start + index,
      name: `host-${start + index}.example`,
    }))
    return { items, next_cursor: end < total ? String(end) : null, has_more: end < total }
  }
  return { requests, fetchPage }
}

/**
 * An application table: a pager, rows the app may hide locally (a delete),
 * NDataTable with a bounded height inside a container the composable reads.
 */
function renderTable(backend) {
  const state = {}
  const Table = {
    setup() {
      const pager = useCursorPager({ fetchPage: backend.fetchPage })
      const hidden = shallowRef(new Set())
      const rows = computed(() => pager.items.value.filter(row => !hidden.value.has(row.id)))
      const container = shallowRef(null)
      const autoLoad = useTableAutoLoad(pager, { container, aheadPx: AHEAD_PX, rows: () => rows.value })
      Object.assign(state, { pager, hidden, rows, autoLoad })
      void pager.reset()
      return () => {
        layout.rows = rows.value.length
        return h('div', { ref: container }, h(NDataTable, {
          columns: [{ title: 'Name', key: 'name' }],
          data: rows.value,
          rowKey: row => row.id,
          maxHeight: VIEWPORT_PX,
          virtualScroll: true,
          onScroll: autoLoad.onScroll,
        }))
      }
    },
  }
  mounted = mount(Table)
  return state
}

function tableBody() {
  return document.querySelector('.n-data-table-base-table-body .v-vl')
}

async function scrollTo(top) {
  const body = tableBody()
  body.scrollTop = top
  body.dispatchEvent(new window.Event('scroll'))
  await settle()
}

test('pages load until the rows fill the table and reach past the look-ahead', async () => {
  // 5 rows (200 px) leave the 300 px table short; 10 rows (400 px) end
  // within 100 px of its bottom; 15 rows (600 px) reach 300 px past it.
  const backend = server({ total: 100 })

  const { rows } = renderTable(backend)
  await settle()

  assert.deepEqual(backend.requests, [null, '5', '10'])
  assert.equal(rows.value.length, 15)
})

test('scrolling within the look-ahead of the last row loads the next page, once', async () => {
  const backend = server({ total: 100 })
  const { rows } = renderTable(backend)
  await settle()
  assert.equal(backend.requests.length, 3)

  await scrollTo(150) // 600 - 150 - 300 = 150 px left: not yet
  assert.equal(backend.requests.length, 3)

  const body = tableBody()
  body.scrollTop = 220 // 80 px left
  body.dispatchEvent(new window.Event('scroll'))
  body.dispatchEvent(new window.Event('scroll'))
  await settle()

  assert.deepEqual(backend.requests.slice(3), ['15'])
  assert.equal(rows.value.length, 20)
})

test('rows removed locally load the next page without a scroll', async () => {
  const backend = server({ total: 100 })
  const { hidden, rows } = renderTable(backend)
  await settle()
  assert.equal(backend.requests.length, 3)

  // A delete removes 10 of the 15 rows: the table no longer fills.
  hidden.value = new Set(rows.value.slice(0, 10).map(row => row.id))
  await settle()

  assert.deepEqual(backend.requests.slice(3), ['15', '20'])
  assert.equal(rows.value.length, 15)
})

test('nothing is requested past the last page', async () => {
  const backend = server({ total: 7 })
  const { rows } = renderTable(backend)
  await settle()

  await scrollTo(1000)

  assert.deepEqual(backend.requests, [null, '5'])
  assert.equal(rows.value.length, 7)
})

test('a failed page stops auto-load until the application retries it', async () => {
  let failing = true
  const backend = server({ total: 100, fail: cursor => failing && cursor === '10' })
  const { pager, rows } = renderTable(backend)
  await settle()
  assert.deepEqual(backend.requests, [null, '5', '10'])
  assert.equal(pager.loadMoreError.value, 'Could not load more items')

  await scrollTo(200)
  await scrollTo(250)
  assert.equal(backend.requests.length, 3)

  failing = false
  await pager.append() // the application's "Try again"
  await settle()
  // Scrolled to 250 px, 15 rows end 50 px below the view: auto-load is back.
  assert.deepEqual(backend.requests.slice(3), ['10', '15'])
  assert.equal(rows.value.length, 20)
})

test('a hidden table loads only the first page until it is shown and checked', async () => {
  // Mounted under v-show or in an inactive tab: the body measures 0.
  layout.hidden = true
  const backend = server({ total: 100 })
  const { autoLoad, rows } = renderTable(backend)
  await settle()
  assert.deepEqual(backend.requests, [null])

  layout.hidden = false
  autoLoad.check()
  await settle()
  assert.deepEqual(backend.requests, [null, '5', '10'])
  assert.equal(rows.value.length, 15)
})

test('a negative look-ahead counts as none: the next page loads at the very end', async () => {
  const backend = server({ total: 100, pageSize: 10 })
  const Table = {
    setup() {
      const pager = useCursorPager({ fetchPage: backend.fetchPage })
      const container = shallowRef(null)
      const autoLoad = useTableAutoLoad(pager, { container, aheadPx: -50 })
      void pager.reset()
      return () => {
        layout.rows = pager.items.value.length
        return h('div', { ref: container }, h(NDataTable, {
          columns: [{ title: 'Name', key: 'name' }],
          data: pager.items.value,
          rowKey: row => row.id,
          maxHeight: VIEWPORT_PX,
          virtualScroll: true,
          onScroll: autoLoad.onScroll,
        }))
      }
    },
  }
  mounted = mount(Table)
  await settle()
  assert.deepEqual(backend.requests, [null])

  await scrollTo(99) // 1 px left
  assert.equal(backend.requests.length, 1)
  await scrollTo(100)
  assert.deepEqual(backend.requests, [null, '10'])
})

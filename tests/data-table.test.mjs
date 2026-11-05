import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package with its stylesheet, as an application receives it.
const { PageCard } = await loadModule('/dist/index.js')
const { NConfigProvider, NDataTable, darkTheme } = await loadModule('naive-ui')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { h } = await import('vue')
useBuiltStyles()
after(closeDom)

// happy-dom keeps computed styles across a viewport change; touching the root
// element drops them, as a browser would recompute after a resize.
function setViewport(width) {
  window.happyDOM.setViewport({ width })
  document.documentElement.dataset.viewport = String(width)
}

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  setViewport(1024)
  await settle()
})

const columns = [
  { title: 'Domain', key: 'name' },
  { title: 'Seen', key: 'seen' },
  { title: 'Site', key: 'site' },
]

function inCard(card, table) {
  return {
    render: () => h(NConfigProvider, { theme: darkTheme }, () =>
      h(PageCard, { flush: true, ...card }, () =>
        h(NDataTable, {
          ...table,
          columns,
          data: [{ id: 1, name: 'example.com', seen: 3, site: 'open' }],
          rowKey: row => row.id,
          bordered: false,
        }))),
  }
}

async function renderTable(card = {}, table = {}) {
  mounted = mount(inCard(card, table))
  await settle()
  const cells = selector => [...document.querySelectorAll(selector)].map(cell => getComputedStyle(cell))
  return {
    titles: cells('.n-data-table-th__title'),
    heads: cells('.n-data-table-th'),
    body: cells('.n-data-table-td'),
  }
}

// steaminator3000 and netruninator3000 each carried a copy of these rules,
// and an app without one (mailinator3000) showed naive-ui's plain table
// inside the fleet's cards.
test('a data table has mono uppercase column titles', async () => {
  const { titles } = await renderTable()
  assert.equal(titles.length, columns.length)
  for (const title of titles) {
    assert.equal(title.textTransform, 'uppercase')
    assert.match(title.fontFamily, /^['"]?JetBrains Mono/)
    assert.equal(title.fontSize, '12px')
    assert.equal(title.fontWeight, '700')
  }
})

test('a data table in a flush card insets its outer cells by the card padding', async () => {
  const { heads, body } = await renderTable()
  for (const row of [heads, body]) {
    assert.equal(row.at(0).paddingLeft, '20px')
    assert.equal(row.at(-1).paddingRight, '20px')
  }
})

test('a data table follows a padding its card sets for itself', async () => {
  const { body } = await renderTable({ style: '--inator-page-card-padding: 14px' })
  assert.equal(body.at(0).paddingLeft, '14px')
  assert.equal(body.at(-1).paddingRight, '14px')
})

// On a phone the outer cells stay on the (16px) card padding and every inner
// cell edge is 12px, whatever the table's size: a small table pads its cells
// 8px on its own (a default one already pads 12px).
test('a data table on a phone keeps the card inset outside and 12px inside', async () => {
  setViewport(390)
  const { heads, body } = await renderTable({}, { size: 'small' })
  for (const row of [heads, body]) {
    assert.equal(row.at(0).paddingLeft, '16px')
    assert.equal(row.at(0).paddingRight, '12px')
    assert.equal(row.at(1).paddingLeft, '12px')
    assert.equal(row.at(1).paddingRight, '12px')
    assert.equal(row.at(-1).paddingLeft, '12px')
    assert.equal(row.at(-1).paddingRight, '16px')
  }
})

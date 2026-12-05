// ui-kit#444's shape (steaminator Pipeline → Live results): accounts whose
// row opens onto the items the run sold, listed and skipped. For
// v2-data-table-expand-browser.test.mjs. `window.state`: the card's width,
// `controlled` (the page holds the open keys in `state.open`), `select`
// (a check column too), `wide` (a long note column, so a phone scrolls).
import { computed, createApp, h, reactive } from 'vue'
import { Card, DataTable, useRowSelection } from '../../dist/v2.js'

const state = reactive({ width: 900, controlled: false, open: [], select: false, wide: false, told: [], custom: false, keyless: false, order: 'asc', more: false })
window.state = state
const base = [
  { id: 'a', name: 'trader_01', sold: 3, items: ['AK-47 | Redline', 'Glock-18 | Fade', 'AWP | Asiimov'] },
  { id: 'b', name: 'trader_02', sold: 0, items: [] },
  { id: 'c', name: 'trader_03', sold: 1, items: ['M4A4 | Howl'] },
]
// `state.order`: 'desc' hands the rows back the other way (a server re-sort).
// `state.more`: a next page appended (the same rows first, as `pager` does).
const extra = { id: 'd', name: 'trader_04', sold: 2, items: ['P250 | Asiimov'] }
const all = computed(() => {
  const rows = state.order === 'asc' ? base : [...base].reverse()
  return state.more ? [...rows, extra] : rows
})
const selection = useRowSelection(all, all)

createApp({
  render: () => h(Card, { id: 'card', style: { width: `${state.width}px` } }, () => h(DataTable, {
    ariaLabel: 'Live results',
    columns: [
      { key: 'name', label: 'Account' },
      { key: 'sold', label: 'Sold', align: 'end' },
      ...(state.wide ? [{ key: 'note', label: 'Note' }] : []),
    ],
    rows: all.value,
    rowKey: state.keyless ? undefined : row => row.id,
    value: (row, column) => (column.key === 'note' ? 'A note far wider than a phone, held on one line in its cell' : row[column.key]),
    selection: state.select ? selection : null,
    expandable: row => row.items.length > 0,
    ...(state.controlled ? { expanded: state.open } : {}),
    'onUpdate:expanded': (keys) => { state.told.push(keys); if (state.controlled) state.open = keys },
    ...(state.custom ? { expandHeader: 'Items', expandLabel: 'Items of' } : {}),
  }, {
    cell: ({ row, column, value }) => (column.key === 'note' ? h('span', { style: { whiteSpace: 'nowrap' } }, value) : String(value)),
    expand: ({ row }) => h('ul', { class: 'items' }, row.items.map(item => h('li', item))),
  })),
}).mount('#app')

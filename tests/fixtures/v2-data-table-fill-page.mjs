// ui-kit#434's repro: a 302px Card holding a DataTable of a name, a compact
// ToneChip and a row's ActionMenu, one name very long; `window.state.fill`
// makes the name column give way. For v2-data-table-fill-browser.test.mjs.
import { createApp, h, reactive } from 'vue'
import { ActionMenu, Card, DataTable, ToneChip } from '../../dist/v2.js'

const state = reactive({ fill: true, width: 302 })
window.state = state
const rows = [
  { id: 'a', name: 'Rambler with a very long provider name', type: 'IMAP' },
  { id: 'b', name: 'Gmail', type: 'API' },
]

createApp({
  render: () => h(Card, { id: 'card', style: { width: `${state.width}px` } }, () => h(DataTable, {
    ariaLabel: 'Providers',
    columns: [
      { key: 'name', label: 'Name', fill: state.fill },
      { key: 'type', label: 'Type' },
      { key: 'actions', label: '' },
    ],
    rows,
    rowKey: row => row.id,
    value: (row, column) => (column.key === 'actions' ? 'menu' : row[column.key]),
  }, {
    cell: ({ row, column }) => (column.key === 'type'
      ? h(ToneChip, { size: 'small' }, () => row.type)
      : column.key === 'actions'
        ? h(ActionMenu, { 'aria-label': `Actions for ${row.name}`, options: [{ key: 'edit', label: 'Edit' }] })
        : row.name),
  })),
}).mount('#app')

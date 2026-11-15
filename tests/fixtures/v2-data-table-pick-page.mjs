// A DataTable whose rows are a useReorder list (`rowAttrs`) and carry a
// selection column (`selection`), for v2-data-table-pick-browser.test.mjs.
import { computed, createApp, h, ref } from 'vue'
import { DataTable, useReorder, useRowSelection } from '../../dist/v2.js'

const rows = ref(['Lamp', 'Desk', 'Chair', 'Shelf'].map((name, i) => ({ id: `t${i}`, name, place: `Room ${i}`, price: 10 * i, note: 'a long note to make the table scroll sideways in a narrow box' })))
const columns = [
  { key: 'name', label: 'Name' },
  { key: 'place', label: 'Place', minWidth: '220px' },
  { key: 'price', label: 'Price', align: 'end', minWidth: '160px' },
  { key: 'note', label: 'Note', minWidth: '420px' },
]
const table = ref(null)
const reorder = useReorder({
  container: () => table.value?.$el,
  label: index => rows.value[index]?.name ?? '',
  onMove: (from, to) => {
    const next = [...rows.value]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    rows.value = next
  },
})
const sel = useRowSelection(rows, rows, row => row.id !== 't3')
window.state = { reorder, sel, picked: computed(() => [...sel.picked.value].sort()) }

createApp({
  render: () => h('div', { id: 'card', style: 'width: 600px; padding: 16px; background: #161618' }, [
    h(DataTable, {
      ref: table,
      id: 'table',
      columns,
      rows: rows.value,
      rowKey: row => row.id,
      rowAttrs: (_row, index) => reorder.item(index),
      selection: sel,
      ariaLabel: 'Things',
    }),
  ]),
}).mount('#app')

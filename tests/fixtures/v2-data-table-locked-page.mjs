// A DataTable with a selection column whose bulk action runs for a while
// (`window.state.busy`, the selection's `locked`), with the page's
// SelectionBar, for v2-data-table-locked-browser.test.mjs.
import { createApp, h, ref } from 'vue'
import { DataTable, SelectionBar, useRowSelection } from '../../dist/v2.js'

const rows = ref(['Lamp', 'Desk', 'Chair'].map((name, i) => ({ id: `t${i}`, name })))
const busy = ref(false)
const sel = useRowSelection(rows, rows, undefined, { locked: busy })
window.state = { busy, sel }

createApp({
  render: () => h('div', { style: 'width: 600px; padding: 16px' }, [
    h(DataTable, { columns: [{ key: 'name', label: 'Name' }], rows: rows.value, rowKey: row => row.id, selection: sel, ariaLabel: 'Things' }),
    sel.count.value ? h(SelectionBar, {
      count: sel.count.value,
      allPicked: sel.allPicked.value,
      busy: busy.value,
      label: 'Selected things',
      onPickAll: on => sel.pickAll(on),
    }) : null,
  ]),
}).mount('#app')

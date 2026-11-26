// A v2 DataTable twelve columns wide and forty rows long in a Card, its
// header held (`stickyHeader`), Name and the pinned columns held at the
// left edge (`pinned`), with a ColumnPicker above it that pins them, for
// v2-data-table-pin-browser.test.mjs. `window.state` holds the shown keys
// and the pinned ones; `window.setRows(name, model)` swaps the rows for ones
// with names (and models) that long, the columns given to the table staying
// the same array. `state.selecting` gives the table a `selection` (its
// checkbox column).
import { computed, createApp, h, reactive, shallowRef } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, ColumnPicker, DataTable, pinnedOrder, useRowSelection } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const options = [
  { key: 'name', label: 'Name', locked: true, held: true },
  { key: 'class', label: 'Class' },
  { key: 'place', label: 'Place' },
  { key: 'status', label: 'Status' },
  { key: 'maker', label: 'Maker' },
  { key: 'model', label: 'Model' },
  { key: 'part', label: 'Part code' },
  { key: 'power', label: 'Power' },
  { key: 'link', label: 'Connectivity' },
  { key: 'price', label: 'Price' },
  { key: 'bought', label: 'Bought' },
  { key: 'warranty', label: 'Warranty' },
]
const state = reactive({ keys: options.map(option => option.key), pinned: [], selecting: false })
window.state = state

const rowsNamed = (name, model = 'X13SAE-F rev') => Array.from({ length: 40 }, (_, i) => ({
  id: String(i),
  name: `${name} ${i}`,
  class: 'Electronics',
  place: 'Garage › Rack',
  status: 'owned',
  maker: 'Supermicro',
  model: `${model} ${i}`,
  part: `PN-${1000 + i}`,
  power: '65 W',
  link: 'Ethernet 2×1G, Wi-Fi 7, Bluetooth 5.3, Zigbee and Thread',
  price: `${100 + i} €`,
  bought: '2026-01-02',
  warranty: '2028-01-02',
}))

const rows = shallowRef(rowsNamed('Thing with a long name'))
window.setRows = (name, model) => { rows.value = rowsNamed(name, model) }
const selection = useRowSelection(rows, rows)
// As a real page passes them: the same array until the keys or the pins change.
const shown = computed(() => pinnedOrder(state.keys, state.pinned, ['name']))
const columns = computed(() => shown.value.keys.map(key => ({ key, label: options.find(o => o.key === key).label, sortable: true })))

createApp({
  render: () => {
    return h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
      h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)' } }, [
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' } }, [
          h(ColumnPicker, {
            modelValue: state.keys,
            options,
            pinned: state.pinned,
            'onUpdate:modelValue': (keys) => { state.keys = keys },
            'onUpdate:pinned': (keys) => { state.pinned = keys },
          }),
        ]),
        h(Card, { id: 'card' }, () => h(DataTable, {
          id: 'table',
          ariaLabel: 'Things',
          columns: columns.value,
          rows: rows.value,
          rowKey: row => row.id,
          pinned: 1 + shown.value.pinned.length,
          stickyHeader: true,
          selection: state.selecting ? selection : null,
          sort: { key: 'name', direction: 'asc' },
        })),
        h('div', { style: { height: '600px' } }),
      ]),
    )
  },
}).mount('#app')

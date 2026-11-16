// A v2 DataTable in a Card, eight columns wide, with a ColumnPicker above it,
// for v2-data-table-browser.test.mjs. `window.state` holds the shown keys.
import { createApp, h, reactive } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, ColumnPicker, DataTable } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const state = reactive({ keys: ['name', 'class', 'place', 'status', 'qty', 'server.ram', 'server.motherboard', 'maker'] })
window.state = state

const options = [
  { key: 'name', label: 'Name', locked: true },
  { key: 'class', label: 'Class' },
  { key: 'place', label: 'Place' },
  { key: 'status', label: 'Status' },
  { key: 'qty', label: 'Qty' },
  { key: 'maker', label: 'Maker' },
  { key: 'server.ram', label: 'RAM', group: 'Server' },
  { key: 'server.motherboard', label: 'Motherboard', group: 'Server' },
  { key: 'phone.storage', label: 'Storage', group: 'Phone' },
]
const rows = Array.from({ length: 6 }, (_, i) => ({
  id: String(i),
  name: `Thing with a long name ${i}`,
  class: 'Server',
  place: 'Garage › Rack',
  status: 'owned',
  qty: 1,
  'server.ram': i % 2 ? null : `${32 * (i + 1)} GB`,
  'server.motherboard': 'ASUS Pro WS W790E-SAGE SE',
  maker: 'Supermicro',
}))

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)' } }, [
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' } }, [
        h(ColumnPicker, { modelValue: state.keys, options, 'onUpdate:modelValue': (keys) => { state.keys = keys } }),
      ]),
      h(Card, { id: 'card' }, () => h(DataTable, {
        id: 'table',
        ariaLabel: 'Things',
        columns: state.keys.map(key => ({ key, label: options.find(o => o.key === key).label, sortable: true })),
        rows,
        rowKey: row => row.id,
        sort: { key: 'name', direction: 'asc' },
        thenBy: [{ key: 'status', direction: 'desc' }, { key: 'name', direction: 'desc' }],
      })),
    ]),
  ),
}).mount('#app')

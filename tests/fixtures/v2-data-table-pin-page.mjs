// A v2 DataTable twelve columns wide and forty rows long in a Card, its
// header held (`stickyHeader`), Name and the pinned columns held at the
// left edge (`pinned`), with a ColumnPicker above it that pins them, for
// v2-data-table-pin-browser.test.mjs. `window.state` holds the shown keys
// and the pinned ones.
import { createApp, h, reactive } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, ColumnPicker, DataTable, pinnedOrder } from '../../dist/v2.js'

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
const state = reactive({ keys: options.map(option => option.key), pinned: [] })
window.state = state

const rows = Array.from({ length: 40 }, (_, i) => ({
  id: String(i),
  name: `Thing with a long name ${i}`,
  class: 'Electronics',
  place: 'Garage › Rack',
  status: 'owned',
  maker: 'Supermicro',
  model: `X13SAE-F rev ${i}`,
  part: `PN-${1000 + i}`,
  power: '65 W',
  link: 'Ethernet, Wi-Fi',
  price: `${100 + i} €`,
  bought: '2026-01-02',
  warranty: '2028-01-02',
}))

createApp({
  render: () => {
    const shown = pinnedOrder(state.keys, state.pinned, ['name'])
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
          columns: shown.keys.map(key => ({ key, label: options.find(o => o.key === key).label, sortable: true })),
          rows,
          rowKey: row => row.id,
          pinned: 1 + shown.pinned.length,
          stickyHeader: true,
          sort: { key: 'name', direction: 'asc' },
        })),
        h('div', { style: { height: '600px' } }),
      ]),
    )
  },
}).mount('#app')

// A v2 DataTable whose Name column is `resizable`, as thinginator3000's Things
// table has it, in a Card, for v2-data-table-width-browser.test.mjs.
// `window.state` holds the shown keys, the names, the pinned count and the
// widths set by hand; `window.log` counts sorts and row presses.
import { computed, createApp, defineComponent, h, nextTick, onMounted, reactive, ref } from 'vue'
import { brandCssVars, Frame } from '../support/brand.mjs'
import { Card, ColumnPicker, DataTable, useRowSelection } from '../../dist/v2.js'

const theme = brandCssVars({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const labels = { order: '#', name: 'Name', changed: 'Changed', class: 'Class', place: 'Place', status: 'Status', model: 'Model', maker: 'Maker', part: 'Part code', link: 'Connectivity' }
const short = ['name', 'changed', 'class', 'place', 'status', 'model']
const state = reactive({ keys: short, names: [], place: '', pinned: 1, widths: {}, selecting: false, resizable: ['name'], shown: true, box: '' })
const log = { sorts: 0, presses: 0 }
Object.assign(window, { state, log, nextTick })
const rows = computed(() => state.names.map((name, i) => ({
  id: name + i, name, order: String(i + 1), changed: '26.12.2026', class: 'Filament', status: 'Owned', model: String(10100 + i),
  place: i >= 40 ? state.place : '', maker: 'Orbit Works', part: `PN-${1000 + i}`, link: 'Ethernet 2×1G, Wi-Fi 7, Bluetooth 5.3',
})))
const selection = useRowSelection(rows, rows)
const columns = computed(() => state.keys.map(key => ({ key, label: labels[key], sortable: true, ...(state.resizable.includes(key) ? { resizable: true } : {}) })))

// A path that folds its middle once it has seen its room, as the application's does.
const Path = defineComponent({
  props: { text: { type: String, required: true } },
  setup(props) {
    const folded = ref(false)
    onMounted(() => requestAnimationFrame(() => { folded.value = true }))
    return () => h('span', folded.value ? props.text.split(' › ').at(-1) : props.text)
  },
})

createApp({
  render: () => h(Frame, null, () => h('div', { style: { ...theme, padding: '16px', height: '1400px', width: state.box || 'auto', boxSizing: 'border-box', background: 'var(--color-surface-0)' } }, [
    h(ColumnPicker, {
      modelValue: state.keys,
      options: state.keys.map(key => ({ key, label: labels[key] })),
      resetLabel: Object.keys(state.widths).length ? 'Reset width' : undefined,
      onReset: () => { state.widths = {} },
    }),
    h('div', { style: { display: state.shown ? 'block' : 'none' } }, h(Card, null, () => h(DataTable, {
      id: 'table',
      columns: columns.value,
      rows: rows.value,
      rowKey: row => row.id,
      pinned: state.pinned,
      stickyHeader: true,
      selection: state.selecting ? selection : null,
      rowAttrs: () => ({ onPointerdown: () => { log.presses += 1 }, onClick: () => { log.presses += 1 } }),
      sort: { key: 'changed', direction: 'desc' },
      'onUpdate:sort': () => { log.sorts += 1 },
      widths: state.widths,
      'onUpdate:widths': (widths) => { state.widths = widths },
    }, {
      // A link with a picture, cut on its own inside the cell, as the application's names are.
      cell: ({ column, value }) => column.key === 'name'
        ? h('a', { href: '#x', class: 'name', style: { display: 'flex', alignItems: 'center', gap: '10px', width: 'fit-content', maxWidth: '100%' } }, [
          h('i', { style: { width: '28px', height: '28px', flex: 'none', background: '#456' } }),
          h('span', { class: 'text', style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, value),
        ])
        : column.key === 'place' ? h(Path, { text: value }) : value,
    }))),
  ])),
}).mount('#app')

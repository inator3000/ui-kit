// v2 SortChips for v2-sort-chip-browser.test.mjs: a field with its direction
// (#sorted), a manual order without one (#manual), a disabled one (#off).
import { createApp, h, ref } from 'vue'
import { SortChip } from '../../dist/v2.js'

const options = [
  { value: 'name', label: 'Name' },
  { value: 'added', label: 'Added' },
  { value: 'warranty', label: 'Warranty' },
]
const field = ref('added')
const direction = ref('desc')
const app = document.createElement('div')
app.style.cssText = 'display: flex; align-items: center; gap: 12px; padding: 24px'
document.body.append(app)
createApp({
  render: () => [
    h(SortChip, { id: 'sorted', options, field: field.value, direction: direction.value, 'onUpdate:field': (v) => { field.value = v }, 'onUpdate:direction': (v) => { direction.value = v } }),
    h(SortChip, { id: 'manual', options, field: 'name' }),
    h(SortChip, { id: 'off', options, field: 'name', direction: 'asc', disabled: true }),
  ],
}).mount(app)

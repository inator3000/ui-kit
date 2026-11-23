// v2 SortChips for v2-sort-chip-browser.test.mjs: a field with its direction
// (#sorted), a manual order without one (#manual), a disabled one (#off);
// beside a view picker, as a toolbar has them, at each size (#pair-small,
// #pair-medium) and with neither given one (#pair-default), the picker's
// icons alone on a phone; a small pair in the 242px a 320px phone's toolbar
// line has, wrapping as that line does (#pair-narrow).
import { createApp, h, ref } from 'vue'
import { icons, installInputModality, SegmentedPicker, SortChip } from '../../dist/v2.js'

// The kit's rings follow the last input, as in an app (AppScaffold installs it).
installInputModality()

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

const views = [
  { value: 'rows', label: 'Rows', icon: icons.rowsView },
  { value: 'cards', label: 'Cards', icon: icons.cardsView },
  { value: 'table', label: 'Table', icon: icons.tableView },
]
for (const size of ['small', 'medium', 'default', 'narrow']) {
  const pair = document.createElement('div')
  pair.id = `pair-${size}`
  pair.style.cssText = size === 'narrow'
    ? 'display: flex; flex-wrap: wrap; align-items: center; gap: 8px; width: 242px; margin: 0 24px 24px'
    : 'display: flex; align-items: center; gap: 8px; padding: 0 24px 24px'
  document.body.append(pair)
  createApp({
    render: () => [
      h(SortChip, { options, field: 'added', direction: 'desc', ...(size === 'default' ? {} : { size: size === 'narrow' ? 'small' : size }) }),
      h(SegmentedPicker, { modelValue: 'cards', options: views, ...(size === 'default' ? {} : { size: size === 'narrow' ? 'small' : size }), fit: 'content', iconOnly: 'phone', ariaLabel: 'View', style: 'width: auto' }),
    ],
  }).mount(pair)
}

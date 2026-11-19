// v2 SegmentedPickers with icons alone, for v2-segment-icon-only-browser.test.mjs:
// a list's view switch (Rows / Cards / Table) always as icons (#always),
// the same only at a phone's width (#phone), one small with a count and a
// segment without an icon (#mixed).
import { createApp, h, ref } from 'vue'
import { icons, SegmentedPicker } from '../../dist/v2.js'

const views = [
  { value: 'rows', label: 'Rows', icon: icons.rowsView },
  { value: 'cards', label: 'Cards', icon: icons.cardsView },
  { value: 'table', label: 'Table', icon: icons.tableView },
]
const always = ref('rows')
const phone = ref('cards')
const mixed = ref('a')
const app = document.createElement('div')
app.style.cssText = 'display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px; padding: 24px'
document.body.append(app)
createApp({
  render: () => [
    h(SegmentedPicker, { id: 'always', iconOnly: true, ariaLabel: 'View', options: views, modelValue: always.value, 'onUpdate:modelValue': (v) => { always.value = v } }),
    h(SegmentedPicker, { id: 'phone', iconOnly: 'phone', ariaLabel: 'View', options: views, modelValue: phone.value, 'onUpdate:modelValue': (v) => { phone.value = v } }),
    h(SegmentedPicker, {
      id: 'mixed', iconOnly: true, size: 'small', ariaLabel: 'Kind', modelValue: mixed.value, 'onUpdate:modelValue': (v) => { mixed.value = v },
      options: [{ value: 'a', label: 'Tokens', icon: icons.rowsView, count: 4 }, { value: 'b', label: 'Invites' }],
    }),
  ],
}).mount(app)

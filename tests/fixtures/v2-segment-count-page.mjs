// A v2 SegmentedPicker with counts, for v2-segment-count-browser.test.mjs:
// the status filter of a list (Active / Expired / All), small and fitted
// to its labels, the counts set by `window.counts({ active, expired, all })`;
// and one without counts beside it.
import { createApp, h, reactive, ref } from 'vue'
import { SegmentedPicker } from '../../dist/v2.js'

const counts = reactive({ active: 5, expired: 2, all: 7 })
const value = ref('active')
window.counts = (next) => Object.assign(counts, next)
const app = document.createElement('div')
app.style.cssText = 'display: flex; gap: 12px; padding: 24px'
document.body.append(app)
createApp({
  render: () => [
    h(SegmentedPicker, {
      id: 'status', size: 'small', fit: 'content', ariaLabel: 'Status', modelValue: value.value, 'onUpdate:modelValue': (v) => { value.value = v },
      options: [{ value: 'active', label: 'Active', count: counts.active }, { value: 'expired', label: 'Expired', count: counts.expired }, { value: 'all', label: 'All', count: counts.all }],
    }),
    h(SegmentedPicker, { id: 'plain', size: 'small', fit: 'content', ariaLabel: 'Kind', modelValue: 'a', options: [{ value: 'a', label: 'Tokens' }, { value: 'b', label: 'Invites' }] }),
  ],
}).mount(app)

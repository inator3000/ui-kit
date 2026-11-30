// Two v2 DateInputs for v2-date-input-browser.test.mjs: one with no bounds
// (as thinginator's "Expiry date") and one whose application sets its own
// `max`. Each model is mirrored on `window.values` as the input emits it.
import { createApp, h, reactive } from 'vue'
import { DateInput } from '../../dist/v2.js'

const values = reactive({ open: null, capped: null })
window.values = values

createApp({
  render: () => h('div', { style: 'display: grid; gap: 16px; padding: 16px; width: 280px' }, [
    h(DateInput, { id: 'open', 'aria-label': 'Expiry date', modelValue: values.open, 'onUpdate:modelValue': (value) => { values.open = value } }),
    h(DateInput, { id: 'capped', 'aria-label': 'Bought on', max: '2030-06-30', modelValue: values.capped, 'onUpdate:modelValue': (value) => { values.capped = value } }),
  ]),
}).mount('#app')

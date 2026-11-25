// v2 QuickChips for v2-quick-chips-browser.test.mjs: dates under a field
// (#dates), the second chip holding the value.
import { createApp, h, ref } from 'vue'
import { installInputModality, QuickChips } from '../../dist/v2.js'

installInputModality()

const value = ref('2026-11-24')
const app = document.createElement('div')
app.style.cssText = 'padding: 24px'
document.body.append(app)
createApp({
  render: () =>
    h(QuickChips, {
      id: 'dates',
      label: 'Bought on',
      options: [
        { label: 'Today', value: '2026-11-25' },
        { label: 'Yesterday', value: '2026-11-24' },
      ],
      modelValue: value.value,
      'onUpdate:modelValue': (next) => {
        value.value = next
      },
    }),
}).mount(app)

// The root FormField, for v2-field-caption-browser.test.mjs: a date field
// whose caption `window.fixture.done` swaps from "Due on · optional" to
// "Done on", and #after the box that follows it.
import { createApp, h, ref } from 'vue'
import { FormField, FormStack } from '../../dist/index.js'

createApp({
  setup() {
    const done = ref(false)
    window.fixture = { done }
    return () => h('div', { style: { width: '436px', padding: '22px' } }, [
      h(FormStack, null, () => [
        h(FormField, { label: 'What' }, () => h('input', { style: { height: '36px' } })),
        h(FormField, { label: done.value ? 'Done on' : 'Due on', optional: !done.value }, () => h('input', { style: { height: '36px' } })),
        h(FormField, { label: 'Cost', optional: true }, () => h('input', { id: 'cost', style: { height: '36px' } })),
      ]),
      h('button', { id: 'after', type: 'button' }, 'Save'),
    ])
  },
}).mount('#app')

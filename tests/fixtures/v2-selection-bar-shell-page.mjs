// A PageShell with a PageAction and, while `window.state.selecting`, a
// SelectionBar, for v2-selection-bar-browser.test.mjs (a phone's floating
// button and the bar share the bottom of the screen).
import { createApp, h, reactive } from 'vue'
import { Button, PageAction, PageHeader, PageShell, SelectionBar } from '../../dist/v2.js'

const state = reactive({ selecting: false })
window.state = state

createApp({
  render: () => h(PageShell, null, () => [
    h(PageHeader, { title: 'Things' }, {
      actions: () => h(PageAction, { label: 'Add thing' }, { icon: () => h('svg', { viewBox: '0 0 16 16' }) }),
    }),
    h('div', { id: 'card', style: 'background: #161618; border-radius: 12px; padding: 8px' },
      Array.from({ length: 3 }, (_, i) => h('div', { style: 'height: 48px' }, `Row ${i + 1}`))),
    state.selecting
      ? h(SelectionBar, { count: 1, label: 'Selected things' }, {
          actions: () => h(Button, { size: 'small' }, () => 'Move'),
        })
      : null,
  ]),
}).mount('#app')

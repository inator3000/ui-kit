// A phone page whose rows scroll inside a fixed-height pane of their own
// (a live stream), not the page, with the page's PageAction: `compact` from
// `window.state.compact`, for v2-page-action-compact-browser.test.mjs.
import { createApp, h, reactive } from 'vue'
import { PageAction, PageHeader } from '../../dist/v2.js'

const state = reactive({ compact: true, icon: true, clicks: 0 })
window.state = state

const glyph = () => h('svg', { viewBox: '0 0 16 16' }, h('path', { d: 'M3 8h10M8 3v10', stroke: 'currentColor' }))

createApp({
  render: () => h('main', { style: 'padding: 12px' }, [
    h(PageHeader, { title: 'Live stream' }, {
      actions: () => h(PageAction, { label: 'Start a new stream', compact: state.compact, onClick: () => { state.clicks += 1 } },
        state.icon ? { icon: glyph } : {}),
    }),
    h('div', { id: 'pane', style: 'height: 60vh; overflow-y: auto' },
      Array.from({ length: 100 }, (_, i) => h('div', { style: 'height: 40px' }, `Event ${i + 1}`))),
  ]),
}).mount('#app')

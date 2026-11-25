// A page column beside a sidebar with a short list and a SelectionBar, for
// v2-selection-bar-browser.test.mjs; `window.state.rows` makes the list long,
// `window.state.allCount` how many Select all picks ("Select all 214"),
// `window.state.actions` (words; `!` before one makes it `tone="danger"`) its actions.
import { createApp, h, reactive } from 'vue'
import { Button, SelectionBar } from '../../dist/v2.js'

const state = reactive({ rows: 2, count: 2, all: false, loadedOf: '', allCount: null, picks: [], done: 0, actions: ['Move', '!Delete'] })
window.state = state

createApp({
  render: () => h('div', { style: 'display: flex; min-height: 100vh; background: #0f1012' }, [
    h('nav', { id: 'sidebar', style: 'flex: none; width: 200px; background: #151517' }),
    h('main', { id: 'column', style: 'flex: 1; min-width: 0; padding: 16px; box-sizing: border-box' }, [
      h('div', { id: 'card', style: 'background: #161618; border-radius: 12px; padding: 8px' },
        Array.from({ length: state.rows }, (_, i) => h('div', { class: 'row', style: 'height: 48px; border-bottom: 1px solid #333' }, `Row ${i + 1}`))),
      h(SelectionBar, {
        count: state.count,
        allPicked: state.all,
        loadedOf: state.loadedOf,
        allCount: state.allCount,
        label: 'Selected things',
        onPickAll: on => state.picks.push(on),
        onDone: () => { state.done += 1 },
      }, {
        actions: () => state.actions.map(word => h(Button, { size: 'small', tone: word.startsWith('!') ? 'danger' : 'neutral' }, {
          icon: () => h('svg', { viewBox: '0 0 16 16' }, h('path', { d: 'M3 8h10', stroke: 'currentColor' })),
          default: () => word.replace('!', ''),
        })),
      }),
    ]),
  ]),
}).mount('#app')

// Lists the keys move over, for v2-list-keys-browser.test.mjs:
// `#grid`, `state.tiles` tiles in a CSS grid of 160px columns (as many as
// its width holds, `state.width`), each a button marked `data-list-item`
// with its `data-key` (`useListKeys` with `layout: 'grid'`, `open` and
// `toggle` recorded in `state.opened` / `state.toggled`, `state.selecting`
// its selection mode); `#rows`, a CardRows of Rows that `@activate`
// (recorded in `state.activated`), one of them disabled.
import { createApp, h, reactive, ref } from 'vue'
import { Card, CardRows, Row, useListKeys } from '../../dist/v2.js'

const state = reactive({ tiles: 10, width: 680, selecting: false, opened: [], toggled: [], activated: [], clicks: [], start: 0 })
window.state = state

const Grid = {
  setup() {
    const root = ref(null)
    useListKeys(root, {
      layout: 'grid',
      selecting: () => state.selecting,
      open: item => state.opened.push(item.dataset.key),
      toggle: item => state.toggled.push(item.dataset.key),
    })
    return () => h('div', { id: 'grid', ref: root, style: `display: grid; grid-template-columns: repeat(auto-fill, 160px); gap: 8px; width: ${state.width}px` },
      Array.from({ length: state.tiles }, (_, i) => {
        const key = `t${state.start + i}`
        return h('button', { key, type: 'button', 'data-list-item': '', 'data-key': key, style: 'height: 80px', onClick: () => state.clicks.push(key) }, key)
      }))
  },
}

createApp({
  render: () => h('main', { style: 'padding: 16px; background: #0f1012; color: #eee' }, [
    h('button', { id: 'before', type: 'button' }, 'Before'),
    h(Grid),
    h('button', { id: 'between', type: 'button' }, 'Between'),
    h(Card, { id: 'rows-card', style: 'width: 400px' }, () => h(CardRows, { id: 'rows' }, () => ['One', 'Two', 'Off', 'Four'].map(name => h(Row, {
      key: name,
      disabled: name === 'Off',
      onActivate: () => state.activated.push(name),
    }, () => name)))),
    h('button', { id: 'after', type: 'button' }, 'After'),
  ]),
}).mount('#app')

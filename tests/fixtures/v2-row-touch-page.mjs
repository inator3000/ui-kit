// Pressable rows for v2-row-touch-browser.test.mjs: a card of Rows tall
// enough to scroll (an "add" row with a dashed tile first, then one with
// actions), a CardEmpty "add"
// line and a table row ending in an `ik-row-action`.
import { createApp, h } from 'vue'
import { ActionMenu, Card, CardEmpty, CardRows, Row, RowTile } from '../../dist/v2.js'

// A phone's page, as wide as the screen; the kit's body does not scroll, so
// #scroller does, as an application's main pane does.
const meta = Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' })
document.head.append(meta)
window.state = { activations: [] }
const options = [{ key: 'revoke', label: 'Revoke', onSelect: () => {} }]
createApp({
  render: () => h('div', { id: 'scroller', style: 'box-sizing: border-box; height: 100vh; overflow: auto; padding: 16px' }, [
    h(Card, null, () => [
      h(CardRows, null, () => [
        h(Row, { id: 'add', onActivate: () => window.state.activations.push('add') }, {
          leading: () => h(RowTile, { dashed: true }, () => '+'),
          default: () => h('span', null, 'Add a thing'),
        }),
        h(Row, { id: 'acts', onActivate: () => window.state.activations.push('acts') }, {
          default: () => h('span', null, 'A row with actions'),
          actions: () => h('button', { id: 'acts-menu', type: 'button', 'aria-label': 'Actions' }, '⋮'),
        }),
        ...Array.from({ length: 12 }, (_, i) => h(Row, { id: `row-${i}`, onActivate: () => window.state.activations.push(`row-${i}`) }, {
          default: () => h('span', null, `Warranty ${i}`),
        })),
      ]),
      h(CardEmpty, { id: 'empty-add' }, () => 'Add notes'),
    ]),
    h('table', [h('tbody', [h('tr', { id: 'tr' }, [
      h('td', { style: 'width: 240px' }, 'table row'),
      h('td', [h(ActionMenu, { class: 'ik-row-action', options, variant: 'quiet', size: 'small', 'aria-label': 'Actions' })]),
    ])])]),
    h('div', { style: 'height: 1200px' }),
  ]),
}).mount('#app')

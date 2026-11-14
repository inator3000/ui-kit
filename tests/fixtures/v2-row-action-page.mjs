// A table whose rows end in a ⋮ marked `ik-row-action`, for
// v2-row-action-browser.test.mjs: two rows (each focusable, as a list's
// rows are), the second `aria-expanded` (its details open).
import { createApp, h } from 'vue'
import { ActionMenu } from '../../dist/v2.js'

const options = [{ key: 'revoke', label: 'Revoke', tone: 'danger', onSelect: () => {} }]
const row = (id, expanded) => h('tr', { id, tabindex: 0, 'aria-expanded': String(expanded) }, [
  h('td', { style: 'width: 300px' }, `row ${id}`),
  h('td', [h(ActionMenu, { class: 'ik-row-action', options, variant: 'quiet', size: 'small', 'aria-label': `Actions ${id}` })]),
])
createApp({
  render: () => h('div', { style: 'padding: 24px' }, [
    h('table', [h('tbody', [row('one', false), row('two', true)])]),
    h('button', { id: 'elsewhere' }, 'elsewhere'),
  ]),
}).mount('#app')

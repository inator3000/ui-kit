// AccountIdentity in each state for v2-account-identity-browser.test.mjs:
// side by side at their natural width, then each in a 170px table cell
// (`[data-cell]`), where a long name has to give way to its chips.
import { createApp, h } from 'vue'
import { AccountIdentity } from '../../dist/v2.js'

const people = [
  ['active', { name: 'misaka', you: true }],
  ['disabled', { name: 'shinji', state: 'disabled' }],
  ['pending', { name: 'toji', state: 'pending' }],
  ['long', { name: 'kaworu_nagisa_the_fifth_child_long_username', state: 'disabled', you: true }],
  ['sub', { name: 'asuka', sub: 'Editor · joined 4 d ago' }],
]

createApp({
  render: () => h('div', { style: 'padding:16px;background:var(--color-surface-1,#1d1d20);color:var(--color-text,#f0f0f2);font:14px/20px system-ui' }, [
    ...people.map(([id, props]) => h('div', { 'data-free': id, style: 'margin:6px 0' }, h(AccountIdentity, props))),
    h('table', { style: 'table-layout:fixed;width:170px;border-collapse:collapse' }, h('tbody', people.map(([id, props]) => h('tr', h('td', { 'data-cell': id, style: 'padding:0;overflow:hidden' }, h(AccountIdentity, props)))))),
  ]),
}).mount('#app')

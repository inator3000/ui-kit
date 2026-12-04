// v2's credential bar (2.58.0) in a frame of a chosen width, for credential-bar.test.mjs;
// the same page as credential-bar-page.mjs, which draws the root's.
// `window.show({ width, items, trailingLabel, trailing })` renders it:
// an item with `label` is a CredentialBarItem, one with `text` is a plain
// child of the bar (a countdown, a link), as applications place them.
import { createApp, h, nextTick, reactive } from 'vue'
import { CredentialBar, CredentialBarItem } from '../../dist/v2.js'

const state = reactive({ width: 800, items: [], trailingLabel: '', trailing: [] })

function child(item) {
  return item.text
    ? h('span', { 'data-plain': item.text, style: 'white-space: nowrap' }, item.text)
    : h(CredentialBarItem, item)
}

createApp({
  render: () => h(
    'div',
    { id: 'frame', style: { width: `${state.width}px` } },
    h(CredentialBar, { trailingLabel: state.trailingLabel }, {
      default: () => state.items.map(child),
      ...(state.trailing.length ? { trailing: () => state.trailing.map(child) } : {}),
    }),
  ),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { items: [], trailingLabel: '', trailing: [] }, next)
  await nextTick()
}

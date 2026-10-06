// A credential bar in a frame of a chosen width, for credential-bar.test.mjs.
// `window.show({ width, items, trailingLabel, trailing })` renders it:
// an item with `label` is a CredentialBarItem, one with `text` is a plain
// child of the bar (a countdown, a link), as applications place them.
import { createApp, h, nextTick, reactive } from 'vue'
import { NMessageProvider } from 'naive-ui'
import { CredentialBar, CredentialBarItem } from '../../dist/index.js'

const state = reactive({ width: 800, items: [], trailingLabel: '', trailing: [] })

function child(item) {
  return item.text
    ? h('span', { 'data-plain': item.text, style: 'white-space: nowrap' }, item.text)
    : h(CredentialBarItem, item)
}

createApp({
  render: () => h(NMessageProvider, null, () => h(
    'div',
    { id: 'frame', style: { width: `${state.width}px` } },
    h(CredentialBar, { trailingLabel: state.trailingLabel }, {
      default: () => state.items.map(child),
      ...(state.trailing.length ? { trailing: () => state.trailing.map(child) } : {}),
    }),
  )),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { items: [], trailingLabel: '', trailing: [] }, next)
  await nextTick()
}

// A ModalCard whose footer holds the given actions, for
// sheet-footer.test.mjs. `window.show(actions)` re-renders it, each action
// `{ label, primary? }`.
import { createApp, h, nextTick, reactive } from 'vue'
import { ActionButton, ModalCard, ModalFooter, SoftButton } from '../../dist/index.js'

const state = reactive({ actions: [] })

createApp({
  render: () => h(ModalCard, { show: state.actions.length > 0, title: 'Document' }, {
    default: () => h('p', 'Body'),
    footer: () => h(ModalFooter, null, {
      default: () => state.actions.map(({ label, primary }) =>
        h(primary ? ActionButton : SoftButton, { key: label }, { default: () => label })),
    }),
  }),
}).mount('#app')

window.show = async (actions) => {
  state.actions = actions
  await nextTick()
}

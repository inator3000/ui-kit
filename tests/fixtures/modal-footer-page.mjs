// A ModalCard holding a long form, for modal-footer-layout.test.mjs: 24
// fields and a row that runs edge to edge with the public body inset.
// `window.show({ footer, mobileSheet, fields })` opens it; `footer` is
// 'modal' (a ModalFooter in #footer), 'empty' (#footer content that renders
// nothing), 'teleport' (#footer holds a target the body fills by Teleport)
// or 'none'.
import { createApp, h, nextTick, reactive, Teleport } from 'vue'
import { ActionButton, FormField, FormStack, ModalCard, ModalFooter, SoftButton } from '../../dist/index.js'

const state = reactive({ show: false, footer: 'modal', mobileSheet: true, fields: 24 })

const actions = () => h(ModalFooter, null, () => [
  h(SoftButton, { id: 'cancel' }, () => 'Cancel'),
  h(ActionButton, { id: 'save' }, () => 'Save'),
])

const footers = {
  modal: () => actions(),
  empty: () => (state.fields < 0 ? actions() : null),
  teleport: () => h('div', { id: 'footer-target', class: 'app-footer' }),
}

createApp({
  render: () => h(ModalCard, {
    show: state.show,
    title: 'Edit person',
    mobileSheet: state.mobileSheet,
    'onUpdate:show': (value) => { state.show = value },
  }, {
    default: () => [
      h('div', { id: 'bleed', style: 'margin-inline: calc(-1 * var(--inator-modal-body-inset)); height: 8px' }),
      h(FormStack, null, () => Array.from({ length: state.fields }, (_, index) =>
        h(FormField, { label: `Name ${index + 1}` }, () => h('input', { class: 'field' })))),
      state.footer === 'teleport'
        ? h(Teleport, { to: '#footer-target', defer: true }, actions())
        : null,
    ],
    ...(footers[state.footer] ? { footer: footers[state.footer] } : {}),
  }),
}).mount('#app')

window.show = async (options) => {
  state.show = false
  await nextTick()
  Object.assign(state, { footer: 'modal', mobileSheet: true, fields: 24 }, options)
  state.show = true
  await nextTick()
}

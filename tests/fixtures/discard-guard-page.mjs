// Forms with unsaved changes for discard-guard.test.mjs: a ModalCard "Edit
// thing" and a ResponsiveDrawer "Edit place", each with a field, a Cancel
// that calls the slot's `requestClose` and a Save that closes directly, in an
// app with a dialog provider as AppScaffold gives one. "Bare form" is a
// ModalCard in a second app without a provider. `window.state` drives them.
import { createApp, h, reactive } from 'vue'
import { NDialogProvider } from 'naive-ui'
import { ModalCard, ModalFooter, ResponsiveDrawer, SoftButton } from '../../dist/index.js'

const state = reactive({ modal: false, drawer: false, bare: false, dirty: false, prompt: undefined })
window.state = state

const footer = (id, requestClose, close) => h(ModalFooter, null, () => [
  h(SoftButton, { id: `${id}-cancel`, onClick: requestClose }, () => 'Cancel'),
  h(SoftButton, { id: `${id}-save`, onClick: close }, () => 'Save'),
])

createApp({
  render: () => h(NDialogProvider, null, () => [
    h(ModalCard, {
      show: state.modal,
      title: 'Edit thing',
      size: 'compact',
      dirty: state.dirty,
      discardPrompt: state.prompt,
      'onUpdate:show': (value) => { state.modal = value },
    }, {
      default: () => h('input', { id: 'modal-name' }),
      footer: ({ requestClose }) => footer('modal', requestClose, () => { state.modal = false }),
    }),
    h(ResponsiveDrawer, {
      modelValue: state.drawer,
      title: 'Edit place',
      dirty: state.dirty,
      'onUpdate:modelValue': (value) => { state.drawer = value },
    }, {
      default: () => h('input', { id: 'drawer-name' }),
      footer: ({ requestClose }) => footer('drawer', requestClose, () => { state.drawer = false }),
    }),
  ]),
}).mount('#app')

const bare = document.createElement('div')
document.body.append(bare)
createApp({
  render: () => h(ModalCard, {
    show: state.bare,
    title: 'Bare form',
    dirty: state.dirty,
    'onUpdate:show': (value) => { state.bare = value },
  }, () => h('input', { id: 'bare-name' })),
}).mount(bare)

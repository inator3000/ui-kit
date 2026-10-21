// Two ModalCards for modal-focus.test.mjs, shaped like familyinator3000's
// family editor: "Edit family" holds a form, or "Loading…" until
// `state.loaded`, and its Delete opens "Delete this family?" over it, a
// confirmation with only text in its body. A page button (#page-button) has
// the focus before either opens. `window.state` drives both.
import { createApp, h, reactive } from 'vue'
import { FormField, FormStack, ModalCard, ModalFooter, SoftButton } from '../../dist/index.js'

const state = reactive({ editing: false, loaded: true, confirming: false, ownFocus: false, afterEnter: [] })
window.state = state

createApp({
  render: () => [
    h('button', { id: 'page-button', type: 'button' }, 'Edit family'),
    h(ModalCard, {
      show: state.editing,
      title: 'Edit family',
      subtitle: 'Petro Kovalenko and Liudmyla Sydorenko',
      size: 'compact',
      // `ownFocus`: the application places focus itself, as the kit's
      // credential dialogs do.
      ...(state.ownFocus ? { autoFocus: false } : {}),
      'onUpdate:show': (value) => { state.editing = value },
      // Where focus is when the application's own after-enter runs.
      onAfterEnter: () => {
        const active = document.activeElement
        const card = active?.closest('.inator-modal-card')
        state.afterEnter.push(!card ? 'outside' : active === card ? 'dialog' : `#${active.id}`)
      },
    }, {
      default: () => state.loaded
        ? h(FormStack, null, () => [
          h(FormField, { label: 'Marriage place' }, () => h('input', { id: 'place' })),
          h(FormField, { label: 'Note' }, () => h('textarea', { id: 'note' })),
        ])
        : h('p', { id: 'loading' }, 'Loading the family…'),
      footer: () => h(ModalFooter, null, () => [
        h(SoftButton, { id: 'delete', tone: 'danger', onClick: () => { state.confirming = true } }, () => 'Delete'),
        h(SoftButton, { id: 'done', onClick: () => { state.editing = false } }, () => 'Done'),
      ]),
    }),
    h(ModalCard, {
      show: state.confirming,
      title: 'Delete this family?',
      size: 'compact',
      'onUpdate:show': (value) => { state.confirming = value },
    }, {
      default: () => h('p', { id: 'confirm-text' }, 'Its marriage and divorce go with it.'),
      footer: () => h(ModalFooter, null, () => [
        h(SoftButton, { id: 'cancel', onClick: () => { state.confirming = false } }, () => 'Cancel'),
        h(SoftButton, { id: 'confirm-delete', tone: 'danger' }, () => 'Delete'),
      ]),
    }),
  ],
}).mount('#app')

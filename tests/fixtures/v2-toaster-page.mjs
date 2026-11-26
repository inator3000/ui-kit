// A Toaster beside a v2 Modal, for v2-toaster.test.mjs: the Toaster mounts
// when a test asks (so a toast can be raised before it), the modal's Save
// raises an error toast, and `dirty` makes Escape ask "Discard changes?"
// (a ConfirmDialog, a modal dialog of its own over the form).
import { createApp, h, ref } from 'vue'
import * as v2 from '../../dist/v2.js'
import { Button, Modal, ModalFooter, Toaster, clearToasts, showToast, toasts } from '../../dist/v2.js'

createApp({
  setup() {
    const open = ref(false)
    const dirty = ref(false)
    const toaster = ref(false)
    const undone = ref(0)
    window.fixture = { open, dirty, toaster, undone, showToast, clearToasts, toasts, TOAST_ACTION_DURATION: v2.TOAST_ACTION_DURATION }
    return () => h('div', { style: { padding: '16px', minHeight: '100vh', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
      h('button', { id: 'open', type: 'button', onClick: () => { open.value = true } }, 'Open'),
      h(Modal, {
        id: 'form',
        show: open.value,
        'onUpdate:show': v => { open.value = v },
        title: 'Edit thing',
        size: 'compact',
        dirty: dirty.value,
      }, {
        default: () => h('input', { id: 'name', style: { width: '100%', height: '36px', boxSizing: 'border-box' } }),
        footer: ({ requestClose }) => h(ModalFooter, null, () => [
          h(Button, { id: 'cancel', onClick: requestClose }, () => 'Cancel'),
          h(Button, { id: 'save', variant: 'primary', onClick: () => { showToast('error', 'Could not save', { duration: 0 }) } }, () => 'Save'),
        ]),
      }),
      toaster.value ? h(Toaster) : null,
    ])
  },
}).mount('#app')

// An application's own full-screen `<dialog>` (healthinator's ECG viewer)
// built on the kit's `useDialog`, imported from the published v2 entry, with
// a kit `Modal` beside it, for app-dialog-browser.test.mjs.
// #open opens the application's dialog, #own-kit a kit `Modal` over it;
// `window.state` holds what it was asked (`dismissed`).
import { createApp, defineComponent, h, reactive, ref } from 'vue'
import { Modal, useDialog } from '../../dist/v2.js'

const state = reactive({ own: false, kit: false, dismissed: 0 })
window.state = state

const Own = defineComponent({
  setup() {
    const dialog = ref(null)
    const { onCancel, onClose, onPointerdown, onClick } = useDialog({
      dialog,
      show: () => state.own,
      dismiss: () => {
        state.dismissed += 1
        state.own = false
      },
    })
    return () => h('dialog', {
      ref: dialog,
      id: 'own',
      'aria-label': 'Viewer',
      onCancel,
      onClose,
      onPointerdown,
      onClick,
    }, [
      h('button', { id: 'own-kit', type: 'button', onClick: () => { state.kit = true } }, 'Details'),
      h(Modal, { show: state.kit, title: 'Details', 'onUpdate:show': (value) => { state.kit = value } }, () => h('p', 'Over the viewer')),
    ])
  },
})

createApp({
  render: () => [
    h('button', { id: 'open', type: 'button', onClick: () => { state.own = true } }, 'Open'),
    h(Own),
  ],
}).mount('#app')

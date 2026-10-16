// A ModalCard whose long body ends with a ModalFooter instead of using
// #footer, for sheet-body-footer.test.mjs. `window.open()` shows it.
import { createApp, h, nextTick, ref } from 'vue'
import { ActionButton, ModalCard, ModalFooter, SoftButton } from '../../dist/index.js'

const show = ref(false)

createApp({
  render: () => h(ModalCard, { show: show.value, title: 'Schedule' }, {
    default: () => [
      ...Array.from({ length: 30 }, (_, index) => h('p', { class: 'field' }, `Field ${index + 1}`)),
      h(ModalFooter, null, {
        default: () => [
          h(SoftButton, null, { default: () => 'Cancel' }),
          h(ActionButton, null, { default: () => 'Save schedule' }),
        ],
      }),
    ],
  }),
}).mount('#app')

window.open = async () => {
  show.value = true
  await nextTick()
}

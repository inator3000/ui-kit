// A confirm and a Modal whose title and text hold one long unbroken word
// (a URL as a member's name), for long-word-dialogs-browser.test.mjs:
// `window.ask()` opens the confirm through `useConfirmAction`, `window.show()`
// the Modal with the word in its title, subtitle and body.
import { createApp, h, ref } from 'vue'
import { ConfirmHost, Modal, useConfirmAction } from '../../dist/v2.js'

export const WORD = `https://tablet.cli.example.test/hooks/acjd44/${'grafana-deploy'.repeat(6)}`.slice(0, 120)
window.WORD = WORD
const shown = ref(false)
const confirmAction = useConfirmAction()
window.ask = () => confirmAction({ title: `Remove ${WORD} from Office?`, content: `${WORD} loses access to Office at once.`, confirmLabel: 'Remove', tone: 'danger' })
window.show = () => { shown.value = true }

createApp({
  render: () => [
    h(ConfirmHost),
    h(Modal, { show: shown.value, title: `Password reset for ${WORD}`, subtitle: WORD, size: 'compact', 'onUpdate:show': (value) => { shown.value = value } }, {
      default: () => h('p', { id: 'modal-text' }, `Hand it to ${WORD} privately.`),
    }),
  ],
}).mount('#app')

// A dialog's footer for v2-keyboard-hint-browser.test.mjs, as moneyinator
// and movieinator write it: a KeyboardHint in a ModalFooter's #meta.
import { createApp, h } from 'vue'
import { Button, KeyboardHint, ModalFooter } from '../../dist/v2.js'

createApp({
  render: () => h('div', { style: 'width: 480px; padding: 16px' }, [
    h(ModalFooter, null, {
      meta: () => h(KeyboardHint, { id: 'hint' }, () => [h('kbd', null, '↵'), ' save · ', h('kbd', null, 'Esc'), ' close']),
      default: () => [h(Button, null, () => 'Cancel'), h(Button, { variant: 'primary' }, () => 'Save')],
    }),
  ]),
}).mount('#app')

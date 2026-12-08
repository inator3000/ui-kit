// Dialog footers for v2-keyboard-hint-browser.test.mjs, as moneyinator and
// movieinator write them: a KeyboardHint alone in a ModalFooter's #meta, on
// a card (`#card`) and on a phone's sheet (`#sheet`), and a sheet's footer
// with no meta (`#bare`) to compare the actions' place with, and a meta
// with words of its own in a `<span>` beside the hint (`#worded`).
import { createApp, h } from 'vue'
import { Button, KeyboardHint, ModalFooter } from '../../dist/v2.js'

const actions = () => [h(Button, null, () => 'Cancel'), h(Button, { variant: 'primary' }, () => 'Save')]
const hint = id => () => h(KeyboardHint, { id }, () => [h('kbd', null, '↵'), ' save · ', h('kbd', null, 'Esc'), ' close'])

createApp({
  render: () => h('div', { style: 'display: grid; gap: 24px; width: 600px; padding: 16px' }, [
    h('div', { id: 'card', class: 'ik-modal' }, [h(ModalFooter, null, { meta: hint('hint'), default: actions })]),
    h('div', { id: 'sheet', class: 'ik-modal ik-modal--sheet' }, [h(ModalFooter, null, { meta: hint('sheet-hint'), default: actions })]),
    h('div', { id: 'bare', class: 'ik-modal ik-modal--sheet' }, [h(ModalFooter, null, { default: actions })]),
    h('div', { id: 'worded', class: 'ik-modal' }, [h(ModalFooter, null, {
      meta: () => [h('span', { id: 'words' }, '3 selected'), hint('worded-hint')()],
      default: actions,
    })]),
  ]),
}).mount('#app')

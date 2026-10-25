// InfoTips for info-tip.test.mjs: one in the page (#price), one inside an
// open ModalCard (#modal-price) when `state.modal`, a plain button before it
// (#before-price) to Tab from, and one after it (#elsewhere) to tap away to.
import { createApp, h, reactive } from 'vue'
import { InfoTip, ModalCard } from '../../dist/index.js'

const state = reactive({ modal: false })
window.state = state

const tip = (id, text) => h(InfoTip, { id }, {
  trigger: () => h('span', { class: 'chip' }, '€120 inside'),
  default: () => h('p', { class: `tip-${id}` }, text),
})

createApp({
  render: () => [
    h('div', { style: 'padding: 40px' }, [
      h('button', { id: 'before-price', type: 'button', style: 'margin-right: 12px' }, 'Before'),
      tip('price', 'Parts and slots €80'),
      h('button', { id: 'elsewhere', type: 'button', style: 'margin-left: 300px' }, 'Elsewhere'),
    ]),
    h(ModalCard, {
      show: state.modal,
      title: 'Edit thing',
      'onUpdate:show': (value) => { state.modal = value },
    }, () => tip('modal-price', 'Inside €40')),
  ],
}).mount('#app')

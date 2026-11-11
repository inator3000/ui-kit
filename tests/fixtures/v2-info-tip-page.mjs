// v2 InfoTips with a long tip where an application puts them: in a
// CardHeader's #title slot beside the title (#card-tip, the title one
// line, cut with an ellipsis), and the same Card inside an open Modal
// (#modal-tip) when `window.fixture.modal`. For v2-info-tip-layout.test.mjs.
import { createApp, h, reactive } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, CardHeader, InfoTip, Modal } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const fixture = reactive({ modal: false })
window.fixture = fixture

const TIP = 'Fields every thing of this class has, on top of the built-in ones: their names, their types and the order they are shown in on the thing\'s page.'

const card = (id) => h(Card, null, () => [
  h(CardHeader, { title: 'Fields', hint: '3' }, {
    title: () => [
      'Fields ',
      h(InfoTip, { id, 'aria-label': 'About fields' }, {
        trigger: () => h('span', { id: `${id}-term` }, 'ⓘ'),
        default: () => TIP,
      }),
    ],
  }),
  h(CardContent, null, () => 'Model, Serial number, Colour'),
])

createApp({
  render: () => h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', background: 'var(--color-surface-0)', color: 'var(--color-text)', maxWidth: '640px' } }, [
    card('card-tip'),
    h(Modal, { show: fixture.modal, title: 'Edit class', 'onUpdate:show': (value) => { fixture.modal = value } }, () => card('modal-tip')),
  ]),
}).mount('#app')

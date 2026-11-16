// v2 InfoTips with a long tip where an application puts them: in a
// CardHeader's #title slot beside the title (#card-tip, the title one
// line, cut with an ellipsis), and the same Card inside an open Modal
// (#modal-tip) when `window.fixture.modal`; and a reference card of query
// examples 400px wide (#ref-tip, `width`, `window.fixture.width`), long enough to be capped and
// scroll on a phone. For v2-info-tip-layout.test.mjs.
import { createApp, h, reactive } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, CardHeader, InfoTip, Modal } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const fixture = reactive({ modal: false, width: 400 })
window.fixture = fixture
// The reference card's tip (on the top layer, a child of its InfoTip).
window.refTip = () => document.getElementById('ref-tip').closest('.ik-info-tip').querySelector('.ik-info-tip__tip')

const TIP = 'Fields every thing of this class has, on top of the built-in ones: their names, their types and the order they are shown in on the thing\'s page.'

const EXAMPLES = [
  ['eva', 'any field contains "eva"'],
  ['class:robot', 'things of the class Robot, and its subclasses'],
  ['tag:spare -tag:broken', 'tagged spare and not tagged broken'],
  ['location:"Hangar 7"', 'kept in Hangar 7 or anywhere inside it'],
  ['serial:A12*', 'a serial number that starts with A12'],
  ['added:>2026-01-01', 'added after the first of January 2026'],
  ['has:photo', 'has at least one photo attached to it'],
  ['owner:me', 'things you own in this workspace'],
  ['status:lent', 'lent out to someone at the moment'],
  ['sort:-added', 'newest first; sort:name for A to Z, sort:-name for Z to A'],
]

const reference = () => h('div', null, EXAMPLES.map(([example, meaning]) => h('div', { style: { display: 'flex', gap: '10px', margin: '0 0 6px' } }, [
  h('code', { style: { whiteSpace: 'nowrap' } }, example),
  h('span', null, meaning),
])))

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
    h('p', null, [
      'Search ',
      h(InfoTip, { id: 'ref-tip', width: fixture.width, 'aria-label': 'Search syntax' }, {
        trigger: () => h('span', null, '?'),
        default: reference,
      }),
    ]),
    card('card-tip'),
    h(Modal, { show: fixture.modal, title: 'Edit class', 'onUpdate:show': (value) => { fixture.modal = value } }, () => card('modal-tip')),
  ]),
}).mount('#app')

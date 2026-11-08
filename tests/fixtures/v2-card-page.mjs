// v2 cards for v2-card-layout.test.mjs: one of key/value text with an
// action, one with a hint and two contents, one without a header, one of
// rows, one empty, one that is only its header; and the same ends with a
// dialog among the card's children (a Modal renders its <dialog> in place,
// so an app's modal declared inside the card lands there), or another
// element that renders nothing; and cards with an element of the app's own
// beside a part, which does render.
import { createApp, h } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { AddOutline, CreateOutline, DocumentTextOutline } from '@vicons/ionicons5'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardAction, CardContent, CardEmpty, CardHeader, CardRows, Icon, Modal, Row, RowTile } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const row = id => h(Row, { id }, {
  leading: () => h(RowTile, null, () => h(DocumentTextOutline)),
  default: () => h('span', null, `${id}.pdf`),
})
const own = id => h('div', { id: `${id}-own`, style: { padding: '4px 20px' } }, h('p', { style: { margin: 0 } }, 'No entries left.'))
// Each kind of element that renders nothing.
const inert = () => [h('div', { hidden: true }, 'Dropped files'), h('template'), h('script', { type: 'application/json' }, '{}'), h('style', null, '')]
const modal = () => h(Modal, { show: false, title: 'Add maintenance' }, () => 'Form')

const text = (id, copy) => h(CardContent, { id: `${id}-content` }, () => h('p', { id: `${id}-text`, style: { margin: 0, lineHeight: '20px' } }, copy))

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', display: 'grid', gap: '14px', alignContent: 'start', width: '372px' } }, [
      h(Card, { id: 'kv' }, () => [
        h(CardHeader, { title: 'Purchase & warranty' }, {
          actions: () => h(CardAction, { id: 'kv-edit', label: 'Edit purchase' }, () => h(CreateOutline)),
        }),
        text('kv', 'Bought 10 May 2024'),
      ]),
      h(Card, { id: 'two' }, () => [
        h(CardHeader, { title: 'Notes & tags', hint: '3' }),
        text('two', 'Proxmox host.'),
        text('two-b', 'homelab · proxmox'),
      ]),
      h(Card, { id: 'bare' }, () => text('bare', 'No header above this.')),
      h(Card, { id: 'list' }, () => [
        h(CardHeader, { title: 'Documents', hint: '3' }),
        h(CardRows, { id: 'list-rows' }, () => [1, 2, 3].map(i => h(Row, { id: `list-row-${i}` }, {
          leading: () => h(RowTile, null, () => h(DocumentTextOutline)),
          default: () => h('span', { id: `list-row-${i}-text` }, `invoice-${i}.pdf`),
          actions: () => h(CardAction, { id: `list-row-${i}-menu`, label: `invoice-${i} actions` }, () => h(CreateOutline)),
        }))),
      ]),
      h(Card, { id: 'empty' }, () => [
        h(CardHeader, { title: 'Notes' }),
        h(CardEmpty, { id: 'empty-add' }, () => 'Add notes'),
      ]),
      h(Card, { id: 'plain' }, () => [
        h(CardHeader, { title: 'Warranties ending', hint: 'next 60 days' }),
        h(CardEmpty, { id: 'plain-line', interactive: false }, () => 'Nothing ends in the next 60 days.'),
      ]),
      h(Card, { id: 'only' }, () => h(CardHeader, { title: 'Parts & slots', hint: '0 recorded' })),
      h(Card, { id: 'one' }, () => [
        h(CardHeader, { title: 'Maintenance', hint: '1' }),
        h(CardRows, null, () => row('one-row')),
      ]),
      h(Card, { id: 'one-modal' }, () => [
        h(CardHeader, { title: 'Maintenance', hint: '1' }),
        h(CardRows, null, () => row('one-modal-row')),
        modal(),
      ]),
      h(Card, { id: 'empty-dialog' }, () => [
        h(CardHeader, { title: 'Notes' }),
        h(CardEmpty, null, () => 'Add notes'),
        h('dialog'),
      ]),
      h(Card, { id: 'only-dialog' }, () => [
        h(CardHeader, { title: 'Parts & slots', hint: '0 recorded' }),
        h('dialog'),
      ]),
      h(Card, { id: 'kv-dialog' }, () => [
        h(CardHeader, { title: 'Purchase & warranty' }),
        text('kv-dialog', 'Bought 10 May 2024'),
        h('dialog'),
      ]),
      h(Card, { id: 'bare-dialog' }, () => [h('dialog'), text('bare-dialog', 'No header above this.')]),
      h(Card, { id: 'rows-bare' }, () => h(CardRows, null, () => row('rows-bare-row'))),
      h(Card, { id: 'rows-bare-dialog' }, () => [h('dialog'), h(CardRows, null, () => row('rows-bare-dialog-row')), h('dialog')]),
      h(Card, { id: 'one-hidden' }, () => [
        h(CardHeader, { title: 'Maintenance', hint: '1' }),
        h(CardRows, null, () => row('one-hidden-row')),
        ...inert(),
      ]),
      h(Card, { id: 'only-inert' }, () => [h(CardHeader, { title: 'Parts & slots', hint: '0 recorded' }), ...inert()]),
      h(Card, { id: 'empty-inert' }, () => [h(CardHeader, { title: 'Notes' }), h(CardEmpty, null, () => 'Add notes'), ...inert()]),
      h(Card, { id: 'bare-inert' }, () => [...inert(), text('bare-inert', 'No header above this.')]),
      h(Card, { id: 'rows-bare-inert' }, () => [...inert(), h(CardRows, null, () => row('rows-bare-inert-row'))]),
      h(Card, { id: 'empty-bare-inert' }, () => [...inert(), h(CardEmpty, null, () => 'Add notes')]),
      h(Card, { id: 'own-header' }, () => [h(CardHeader, { title: 'History' }), own('own-header'), h('dialog')]),
      h(Card, { id: 'own-rows' }, () => [h(CardHeader, { title: 'Documents' }), h(CardRows, null, () => row('own-rows-row')), own('own-rows'), h('dialog')]),
      h(Card, { id: 'own-empty' }, () => [h(CardHeader, { title: 'Notes' }), h(CardEmpty, null, () => 'Add notes'), own('own-empty')]),
      h(Card, { id: 'own-lead' }, () => [own('own-lead'), text('own-lead', 'After the app\'s own line.'), h('dialog')]),
      h(Card, { id: 'own-lead-rows' }, () => [own('own-lead-rows'), h(CardRows, null, () => row('own-lead-rows-row'))]),
      h(Card, { id: 'icon-bare' }, () => h(CardHeader, { title: 'Documents' }, {
        icon: () => h(DocumentTextOutline),
        actions: () => h(CardAction, { label: 'Edit' }, () => h(CreateOutline)),
      })),
      h(Card, { id: 'icon-wrapped' }, () => h(CardHeader, { title: 'Documents' }, {
        icon: () => h(Icon, null, () => h(AddOutline)),
        actions: () => h(CardAction, { label: 'Add a document' }, () => h(Icon, null, () => h(AddOutline))),
      })),
      h(Card, { id: 'empty-bare' }, () => h(CardEmpty, null, () => 'Add notes')),
      h(Card, { id: 'empty-bare-dialog' }, () => [h('dialog'), h(CardEmpty, null, () => 'Add notes')]),
    ]),
  ),
}).mount('#app')

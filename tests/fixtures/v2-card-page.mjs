// v2 cards for v2-card-layout.test.mjs: one of key/value text with an
// action, one with a hint and two contents, one without a header. The action
// is the legacy CardAction: an application passes its own into the slot.
import { createApp, h } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { CreateOutline } from '@vicons/ionicons5'
import { CardAction, createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, CardHeader } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const text = (id, copy) => h(CardContent, { id: `${id}-content` }, () => h('p', { id: `${id}-text`, style: { margin: 0, lineHeight: '20px' } }, copy))

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', display: 'grid', gap: '14px', alignContent: 'start', width: '372px' } }, [
      h(Card, { id: 'kv' }, () => [
        h(CardHeader, { title: 'Purchase & warranty' }, {
          actions: () => h(CardAction, { id: 'kv-edit', label: 'Edit purchase', icon: CreateOutline }),
        }),
        text('kv', 'Bought 10 May 2024'),
      ]),
      h(Card, { id: 'two' }, () => [
        h(CardHeader, { title: 'Notes & tags', hint: '3' }),
        text('two', 'Proxmox host.'),
        text('two-b', 'homelab · proxmox'),
      ]),
      h(Card, { id: 'bare' }, () => text('bare', 'No header above this.')),
    ]),
  ),
}).mount('#app')

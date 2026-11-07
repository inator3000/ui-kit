// v2 ToneChips for v2-tone-chip-layout.test.mjs: a plain one, a compact
// one, one with the dot, one with a glyph, a long one in a narrow box, and
// one at a row's trailing end beside a name.
import { createApp, h } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardRows, Row, ToneChip } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', display: 'grid', gap: '14px', alignContent: 'start', justifyItems: 'start', width: '372px' } }, [
      h(ToneChip, { id: 'plain', tone: 'brand' }, () => h('span', { id: 'plain-text' }, 'Place')),
      h(ToneChip, { id: 'compact', tone: 'warning', compact: true }, () => h('span', { id: 'compact-text' }, 'wanted')),
      h(ToneChip, { id: 'dot', tone: 'success', dot: true }, () => h('span', { id: 'dot-text' }, 'in place')),
      h(ToneChip, { id: 'glyph', compact: true }, { leading: glyph, default: () => h('span', { id: 'glyph-text' }, 'homelab') }),
      h('div', { id: 'box', style: { width: '120px' } }, [
        h(ToneChip, { id: 'long', compact: true }, () => 'a label far too long for the box it is in'),
      ]),
      h(Card, { id: 'card', style: { width: '100%' } }, () => h(CardRows, null, () => h(Row, { id: 'row' }, {
        default: () => h('span', { id: 'row-name' }, 'Proxmox host'),
        trailing: () => h(ToneChip, { id: 'row-chip', tone: 'warning', compact: true }, () => 'wanted'),
      }))),
    ]),
  ),
}).mount('#app')

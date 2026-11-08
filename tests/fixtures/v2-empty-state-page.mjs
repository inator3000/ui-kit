// v2 EmptyStates for v2-empty-state-layout.test.mjs, each filling a Card:
// a title and a description with one action, the same with an icon, and a
// compact one with a title and a line only; and an app's icon (a plus in an
// `Icon`) in a full and a compact one.
import { createApp, h } from 'vue'
import { AddOutline } from '@vicons/ionicons5'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Button, Card, EmptyState, Icon } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', display: 'grid', gap: '14px', alignContent: 'start', width: '372px' } }, [
      h(Card, { id: 'plain' }, () => h(EmptyState, { id: 'plain-state', title: 'No things yet', description: 'Start with a place (Garage, Office) and put things inside it, or add a thing on its own.' }, {
        actions: () => h(Button, { id: 'plain-button', variant: 'primary' }, () => 'Add thing'),
      })),
      h(Card, { id: 'icon' }, () => h(EmptyState, { id: 'icon-state', title: 'No places yet', description: 'A room, a shelf, a box: anything that holds things.' }, {
        icon: glyph,
        actions: () => h(Button, { id: 'icon-button', variant: 'primary' }, () => 'Add place'),
      })),
      h(Card, { id: 'compact' }, () => h(EmptyState, { id: 'compact-state', title: 'Nothing matches', description: 'Try another word, or clear a filter.', compact: true })),
      h(Card, { id: 'wrapped' }, () => h(EmptyState, { id: 'wrapped-state', title: 'No places yet' }, { icon: () => h(Icon, null, () => h(AddOutline)) })),
      h(Card, { id: 'wrapped-compact' }, () => h(EmptyState, { id: 'wrapped-compact-state', title: 'Nothing matches', compact: true }, { icon: () => h(Icon, null, () => h(AddOutline)) })),
      h(Card, { id: 'short' }, () => h(EmptyState, { id: 'short-state', title: 'No classes of your own yet' })),
    ]),
  ),
}).mount('#app')

// v2 InlineNotices for v2-inline-notice-layout.test.mjs: one line, two
// lines, one with an icon, one with an action beside the words, the same
// in a column too narrow for both, one with a title, and one with an icon
// and an action both; and one with an app's icon (a plus in an `Icon`).
import { createApp, h } from 'vue'
import { AddOutline } from '@vicons/ionicons5'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Button, Icon, InlineNotice } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])
const words = (id, copy) => h('span', { id: `${id}-text` }, copy)

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', display: 'grid', gap: '14px', alignContent: 'start', justifyItems: 'start', width: '372px' } }, [
      h(InlineNotice, { id: 'one', tone: 'error', style: { width: '100%' } }, () => words('one', 'Could not save the thing.')),
      h(InlineNotice, { id: 'two', tone: 'warning', style: { width: '100%' } }, () => words('two', 'The slot takes a Display; this is a Server. It can still go in, and the page says so until it is moved.')),
      h(InlineNotice, { id: 'icon', tone: 'info', style: { width: '100%' } }, {
        icon: glyph,
        default: () => words('icon', 'Photos went to documents, and the rest of this line wraps onto a second one to show it.'),
      }),
      h(InlineNotice, { id: 'act', tone: 'warning', style: { width: '100%' } }, {
        default: () => words('act', '3 warnings'),
        actions: () => h(Button, { id: 'act-button', size: 'small' }, () => 'Show all'),
      }),
      h(InlineNotice, { id: 'narrow', tone: 'warning', style: { width: '200px' } }, {
        default: () => words('narrow', '3 warnings'),
        actions: () => h(Button, { id: 'narrow-button', size: 'small' }, () => 'Show all'),
      }),
      h(InlineNotice, { id: 'titled', tone: 'info', title: 'Already imported', style: { width: '100%' } }, () => words('titled', 'This export was imported on 3 May; importing it again adds nothing.')),
      h(InlineNotice, { id: 'both', tone: 'error', style: { width: '100%' } }, {
        icon: glyph,
        default: () => words('both', 'Could not load'),
        actions: () => h(Button, { id: 'both-button', size: 'small' }, () => 'Retry'),
      }),
      h(InlineNotice, { id: 'wrapped', tone: 'info', style: { width: '100%' } }, {
        icon: () => h(Icon, null, () => h(AddOutline)),
        default: () => words('wrapped', 'Added to the shelf.'),
      }),
    ]),
  ),
}).mount('#app')

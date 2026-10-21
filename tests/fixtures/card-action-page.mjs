// CardActions in a card's SectionHeader (both title sizes, one with a hint)
// and in a PageHeader beside an ActionMenu, under naive's dark theme, for
// card-action-layout.test.mjs and the release screenshots.
// `window.state.clicks` lists the labels of the actions clicked.
// `#inline` carries an application's own phone rules for its header (the
// hint stays on the title's line, the actions centred), as familyinator's
// `.fam-head-inline` does.
import { createApp, h, reactive } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { AddOutline, CreateOutline } from '@vicons/ionicons5'
import {
  ActionMenu, CardAction, PageCard, PageHeader, SectionHeader, createInatorTheme, inatorBrandCssVars,
} from '../../dist/index.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const state = reactive({ clicks: [] })
window.state = state

const action = (id, label, icon, extra = {}) => h(CardAction, {
  id, label, icon, ...extra, onClick: () => { state.clicks.push(label) },
})

const card = (id, size, hint, headerClass) => h(PageCard, { id }, () => h(SectionHeader, { title: 'Events', size, hint, class: headerClass }, {
  actions: () => [
    action(`${id}-edit`, 'Edit events', CreateOutline),
    action(`${id}-add`, 'Add an event', AddOutline),
  ],
}))

const appStyle = document.createElement('style')
appStyle.textContent = `@media (max-width: 420px) {
  .app-inline.inator-section-header { align-items: center; }
  .app-inline .inator-section-header__main { flex-wrap: nowrap; }
  .app-inline .inator-section-header__hint { flex: 0 1 auto; }
}`
document.head.append(appStyle)

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', display: 'grid', gap: '14px', alignContent: 'start' } }, [
      h(PageHeader, { id: 'page', title: 'Ada Lovelace' }, {
        actions: () => [
          action('page-edit', 'Edit person', CreateOutline, { page: true }),
          h(ActionMenu, { ariaLabel: 'Person actions', options: [{ key: 'delete', label: 'Delete' }] }),
        ],
      }),
      card('sm', 'sm', ''),
      card('md', 'md', ''),
      card('hinted', 'sm', '12 events'),
      card('inline', 'sm', '12', 'app-inline'),
      h(PageCard, null, () => h(SectionHeader, { title: 'Off', size: 'sm' }, {
        actions: () => action('disabled', 'Add a photo', AddOutline, { disabled: true }),
      })),
    ]),
  ),
}).mount('#app')

// Page headers whose ⋮ is declared before the primary action, for
// v2-page-header-actions-browser.test.mjs: thinginator's list page (a ⋮ and
// "Add things"), a Thing's header (Move, Edit and a ⋮ declared first), one
// whose ⋮ asks for `soft` and has a labelled "Export" menu, and a ⋮
// outside any header.
import { createApp, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { ActionMenu, Button, PageAction, PageHeader } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] })
const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])
const options = [{ key: 'rename', label: 'Rename' }, { key: 'delete', label: 'Delete list', tone: 'danger' }]

createApp({
  render: () => h('div', { style: { ...inatorBrandCssVars(theme), padding: '24px', display: 'grid', gap: '40px', width: '900px' } }, [
    h('section', { id: 'list' }, h(PageHeader, { title: 'Wishlist' }, {
      actions: () => [
        h(ActionMenu, { options, ariaLabel: 'List actions' }),
        h(PageAction, { label: 'Add things' }, { icon: glyph }),
      ],
    })),
    h('section', { id: 'thing' }, h(PageHeader, { title: 'Desk PC' }, {
      actions: () => [
        h(ActionMenu, { options, ariaLabel: 'Thing actions' }),
        h(Button, { iconOnly: true, ariaLabel: 'Move to' }, { icon: glyph }),
        h(Button, { iconOnly: true, ariaLabel: 'Edit' }, { icon: glyph }),
      ],
    })),
    h('section', { id: 'asked' }, h(PageHeader, { title: 'Accounts' }, {
      actions: () => [
        h(ActionMenu, { options, ariaLabel: 'Soft actions', variant: 'soft' }),
        h(ActionMenu, { options, label: 'Export' }),
      ],
    })),
    h('section', { id: 'outside' }, [h(ActionMenu, { options, ariaLabel: 'Card actions' })]),
    h('button', { id: 'elsewhere' }, 'elsewhere'),
  ]),
}).use(router).mount('#app')

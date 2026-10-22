// InteractiveRows under naive's dark theme and a router, for
// interactive-row-browser.test.mjs and the release screenshots.
// `#portrait` and `#icon` lead with what applications put there: an
// inline-block portrait (familyinator's relatives) and an icon.
// `#link` and `#link-actions` open a route; `#plain` emits `activate`.
// `window.state` lists the activations and the route the application is on.
import { createApp, h, reactive } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { NConfigProvider, NIcon, darkTheme } from 'naive-ui'
import { CreateOutline, PersonOutline } from '@vicons/ionicons5'
import { InteractiveRow, PageCard, SoftButton, createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const state = reactive({ activations: [], route: '/' })
window.state = state

const Page = { render: () => null }
const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/', component: Page }, { path: '/person/:id', component: Page }],
})
router.afterEach((to) => { state.route = to.fullPath })

const portrait = () => h('span', {
  class: 'portrait',
  style: { display: 'inline-block', width: '28px', height: '28px', borderRadius: '50%', background: '#7a5a3c' },
})
const lines = (title, sub) => [
  h('span', { style: { display: 'block', fontSize: '14px', fontWeight: 600 } }, title),
  h('span', { style: { display: 'block', fontSize: '12px', opacity: 0.7 } }, sub),
]

const row = (id, props, leading, extra = {}) => h(InteractiveRow, {
  id,
  onActivate: () => { state.activations.push(id) },
  ...props,
}, {
  leading,
  default: () => lines('Olena Kovalenko', 'mother · 1950–2019'),
  ...extra,
})

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)' } }, [
      h(PageCard, { flush: true, style: { maxWidth: '420px' } }, () => [
        row('portrait', {}, portrait),
        row('icon', {}, () => h(NIcon, { component: PersonOutline, size: 18 })),
        row('plain', { interactive: true }, portrait),
        row('link', { to: '/person/olena' }, portrait),
        row('link-actions', { to: { path: '/person/taras' }, ariaLabel: 'Taras Kovalenko, 1948–2001' }, portrait, {
          actions: () => h(SoftButton, { id: 'edit', size: 'small', variant: 'quiet', iconOnly: true, ariaLabel: 'Edit Taras' }, { icon: () => h(NIcon, { component: CreateOutline }) }),
        }),
        row('link-disabled', { to: '/person/ivan', disabled: true }, portrait),
        row('static', { interactive: false }, portrait),
      ]),
    ])),
}).use(router).mount('#app')

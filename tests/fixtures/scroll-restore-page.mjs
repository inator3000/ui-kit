// AppScaffold under a history router with the router lifecycle, for
// scroll-restore-browser.test.mjs: a long list whose rows arrive after
// `state.delay` ms (as an API answer does) and link to a long detail page.
// `?shell=v2` renders the v2 AppScaffold and its lifecycle export instead.
import { createApp, defineComponent, h, onMounted, reactive, ref } from 'vue'
import { createRouter, createWebHistory, RouterLink, RouterView } from 'vue-router'
import { AppScaffold, menuItem } from '../../dist/index.js'
import { installInatorRouterLifecycle } from '../../dist/runtime.js'
import * as v2 from '../../dist/v2.js'

const query = new URLSearchParams(window.location.search)
const delay = Number(query.get('delay') ?? 0)
const onV2 = query.get('shell') === 'v2'
const state = reactive({ delay, route: '' })
window.state = state

const ROWS = 80
const List = defineComponent({
  setup() {
    const rows = ref(null)
    onMounted(() => {
      setTimeout(() => { rows.value = Array.from({ length: ROWS }, (_, index) => index) }, state.delay)
    })
    return () => rows.value === null
      ? h('p', { id: 'loading' }, 'Loading…')
      : h('ul', { id: 'list', style: 'list-style: none; margin: 0; padding: 0' }, rows.value.map(index => h('li', { key: index }, [
          h(RouterLink, {
            id: `row-${index}`,
            to: `/items/${index}`,
            style: 'display: block; height: 56px; line-height: 56px; border-bottom: 1px solid #333; color: inherit',
          }, () => `Row ${index}`),
        ])))
  },
})

const Detail = defineComponent({
  props: { id: { type: String, required: true } },
  setup(props) {
    return () => h('article', { id: 'detail' }, [
      h('h1', `Item ${props.id}`),
      h('div', { style: 'height: 3000px' }, 'A long page'),
      h(RouterLink, { id: 'to-anchor', to: '/list#row-60' }, () => 'Row 60 in the list'),
    ])
  },
})

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/list' },
    { path: '/list', component: List },
    { path: '/items/:id', component: Detail, props: true },
  ],
})
window.router = router
router.afterEach((to) => { state.route = to.fullPath })

;(onV2 ? v2.installInatorRouterLifecycle : installInatorRouterLifecycle)({
  router,
  bootstrap: () => {},
  isAuthenticated: () => true,
  appTitle: 'Testinator',
})

createApp({
  render: () => onV2
    ? h(v2.AppScaffold, {
        authenticated: true,
        brandName: 'Testinator',
        nav: [v2.menuItem('List', '/list')],
        persistSidebar: false,
      }, { default: () => h(RouterView) })
    : h(AppScaffold, {
        authenticated: true,
        brandName: 'Testinator',
        menuOptions: [menuItem('List', '/list')],
        'onMenu-select': (key) => { void router.push(key) },
      }, { default: () => h(RouterView) }),
}).use(router).mount('#app')

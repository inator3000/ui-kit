// A routed editor inside the v2 AppScaffold, for v2-discard-guard.test.mjs:
// /classes/:id holds a field and calls the v2 useDiscardGuard({ dirty,
// route: true }); /things is another page, in the nav too. No naive provider
// anywhere, and the browser's own confirm() throws (and is counted), so a
// question that falls back to it shows. `window.state` drives it,
// `window.router` navigates, `window.ask` is useConfirmAction()'s function;
// `window.mountBare()` mounts the editor alone, on no scaffold and no
// ConfirmHost.
import { createApp, defineComponent, h, reactive } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { AppScaffold, menuItem, navIcons, useConfirmAction, useDiscardGuard } from '../../dist/v2.js'

const state = reactive({ dirty: false, prompt: undefined, nativeAsked: 0, nativeAnswer: null })
window.state = state
window.confirm = (message) => {
  state.nativeAsked += 1
  if (state.nativeAnswer === null) throw new Error(`window.confirm used: ${message}`)
  return state.nativeAnswer
}

const Editor = defineComponent({
  setup() {
    const guard = useDiscardGuard({ dirty: () => state.dirty, prompt: () => state.prompt, route: true })
    window.guard = guard
    return () => h('input', { id: 'class-name' })
  },
})
const Things = defineComponent({ render: () => h('p', { id: 'things' }, 'Things') })

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/classes/:id', component: Editor },
    { path: '/things', component: Things },
  ],
})
window.router = router
window.ask = useConfirmAction()

const nav = [menuItem('Classes', '/classes/a', navIcons.tasks), menuItem('Things', '/things', navIcons.inventory)]

let app
window.mountScaffold = async () => {
  app?.unmount()
  app = createApp({
    render: () => h(AppScaffold, { authenticated: true, brandName: 'Testinator', nav, persistSidebar: false }, { default: () => h(RouterView) }),
  })
  app.use(router)
  app.mount('#app')
  await router.isReady()
}
window.mountBare = async () => {
  app?.unmount()
  app = createApp({ render: () => h(RouterView) })
  app.use(router)
  app.mount('#app')
  await router.isReady()
}
window.ready = router.push('/things').then(() => window.mountScaffold())

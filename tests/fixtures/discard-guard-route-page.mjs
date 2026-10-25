// A routed editor page for discard-guard.test.mjs: /classes/:id holds a
// field and calls useDiscardGuard({ dirty, route: true }); /things is
// another page. `window.state.dirty` and `window.router` drive it.
import { createApp, defineComponent, h, reactive } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { NDialogProvider } from 'naive-ui'
import { useDiscardGuard } from '../../dist/index.js'

const state = reactive({ dirty: false })
window.state = state

const Editor = defineComponent({
  setup() {
    useDiscardGuard({ dirty: () => state.dirty, route: true })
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

createApp({ render: () => h(NDialogProvider, null, () => h(RouterView)) }).use(router).mount('#app')

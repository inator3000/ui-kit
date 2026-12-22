// A form whose session ends while it is open, for
// session-ended-browser.test.mjs: createInatorApiContext on its own transport
// and a server the test plays. /items holds a Modal with `dirty`; /editor a
// full-page editor with a SessionEndedNotice of its own; /login signs in.
import { createApp, defineComponent, h, reactive, ref } from 'vue'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import { createInatorApiContext, requestFailureMessage } from '../../dist/api.js'
import { Modal, SessionEndedNotice } from '../../dist/v2.js'

const context = createInatorApiContext({ storageNamespace: 'testinator' })
const login = async () => {
  context.setTokensFromResponse(await context.request('/auth/login', { method: 'POST', json: {}, auth: false, workspace: false }))
}
window.login = login
window.api = context
context.workspaceStore.sync({ workspaces: [{ id: 'w1', name: 'Family' }], default_workspace_id: 'w1' })

const state = reactive({ show: false, text: '', busy: false, failure: '', saved: [] })
window.state = state
async function save() {
  state.busy = true
  state.failure = ''
  try {
    state.saved.push(await context.request('/items/1', { method: 'PUT', json: { text: state.text } }))
    state.show = false
    state.text = ''
  } catch (error) {
    state.failure = requestFailureMessage(error, 'It could not be saved')
  } finally {
    state.busy = false
  }
}
window.poll = () => context.request('/items').then(() => 'ok', error => error.name)

const input = () => h('input', { id: 'text', value: state.text, onInput: (event) => { state.text = event.target.value } })
const Items = defineComponent({
  setup: () => () => h('div', [
    h('button', { id: 'open', onClick: () => { state.show = true } }, 'Edit'),
    h(Modal, { show: state.show, title: 'Edit item', dirty: state.text !== '', busy: state.busy, 'onUpdate:show': (value) => { state.show = value; state.text = '' } }, {
      default: () => [input(), h('p', { id: 'failure' }, state.failure)],
      footer: () => h('button', { id: 'save', onClick: save }, 'Save'),
    }),
  ]),
})
const Editor = defineComponent({
  setup: () => () => h('div', [input(), h(SessionEndedNotice, { active: state.text !== '' }), h('button', { id: 'save', onClick: save }, 'Save')]),
})
const Login = defineComponent({ setup: () => () => h('h1', { id: 'login' }, 'Sign in') })

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/items', component: Items }, { path: '/editor', component: Editor }, { path: '/login', component: Login }],
})
createApp({ render: () => h(RouterView) }).use(router).mount('#app')

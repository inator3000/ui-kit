// A form whose session ends while it is open, for
// session-ended-browser.test.mjs: createInatorApiContext on its own transport
// and a server the test plays. /items holds a Modal with `dirty`; /editor a
// full-page editor with a SessionEndedNotice of its own; /login signs in.
import { createApp, defineComponent, h, reactive, ref } from 'vue'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import { createAuthStoreController, createInatorApiContext, requestFailureMessage } from '../../dist/api.js'
import { Modal, SessionEndedNotice } from '../../dist/v2.js'

const context = createInatorApiContext({
  storageNamespace: 'testinator',
  // Kept past the redirect, for the test to read.
  onClearCredentials: () => { sessionStorage.setItem('cleared', '1') },
})
const auth = createAuthStoreController({
  loadUser: () => context.request('/auth/me'),
  hasCredentials: context.hasCredentials,
  restoreSession: context.restoreSession,
  clearCredentials: context.clearTokens,
  logoutSession: context.logoutSession,
  revokeAllSessions: context.revokeAllSessions,
  workspace: context.workspaceStore,
})
const login = (username = 'aunt') => auth.authenticate(
  () => context.request('/auth/login', { method: 'POST', json: { username }, auth: false, workspace: false }),
  context.setTokensFromResponse,
)
window.login = login
window.api = context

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
// The verb methods go the same way as `request`.
window.put = () => context.transport.put('/items/1', { text: 'by put' }).then(() => 'ok', error => error.name)
window.publicPage = () => context.request('/public', { auth: false, workspace: false }).then(() => 'ok', error => error.name)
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

// K2-P3-3: createAuthSessionController and AppLayout have no application user
// (0/10); the kit uses both only inside createAuthStoreController and
// AppScaffold. They warn once in 0.10.0 and go in 0.11.0. The kit's own use
// must stay silent, or every application would see a warning it cannot fix.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const api = await import('../dist/api.js')
const { default: AppScaffold } = await loadModule('/src/components/AppScaffold.vue')
const { AppLayout } = await loadModule('/src/layout/index.ts')
after(closeDom)

let warnings = []
const originalWarn = console.warn
console.warn = (...args) => {
  const text = args.map(String).join(' ')
  if (text.includes('[inator-ui-kit]')) warnings.push(text)
  else originalWarn(...args)
}
after(() => { console.warn = originalWarn })

let mounted
afterEach(async () => {
  mounted?.()
  mounted = undefined
  await settle()
  warnings = []
})

async function mount(component, props, slots) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: { render: () => h('p', 'page') } }],
  })
  await router.push('/')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(component, props, slots) })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = () => { app.unmount(); root.remove() }
  return root
}

const sessionOptions = {
  loadUser: async () => ({ id: 1 }),
  hasCredentials: () => true,
  clearCredentials: () => {},
  applyUser: () => {},
}

// The silent cases run first: each name warns only once per page load.
test('the auth store, which runs the same session probe, does not warn', async () => {
  const store = api.createAuthStoreController({
    loadUser: async () => ({ id: 1 }),
    hasCredentials: () => true,
    clearCredentials: () => {},
    logoutSession: async () => {},
  })
  await store.bootstrap()
  assert.deepEqual(store.user.value, { id: 1 })
  assert.deepEqual(warnings, [])
})

test('AppScaffold, which renders AppLayout, does not warn', async () => {
  const root = await mount(AppScaffold, { authenticated: true, brandName: 'Testinator', menuOptions: [] }, {
    default: () => h('main', { class: 'private' }, 'private'),
  })
  assert.ok(root.querySelector('.private'))
  assert.deepEqual(warnings, [])
})

test('createAuthSessionController warns once and still works', async () => {
  const session = api.createAuthSessionController(sessionOptions)
  assert.equal((await session.load()).status, 'authenticated')
  api.createAuthSessionController(sessionOptions)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /createAuthSessionController is deprecated and will be removed in 0\.11\.0/)
})

test('AppLayout warns once and still renders its slots', async () => {
  const root = await mount(AppLayout, { menuOptions: [] }, {
    default: () => h('main', { class: 'content' }, 'content'),
  })
  assert.ok(root.querySelector('.content'))
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /AppLayout is deprecated and will be removed in 0\.11\.0: use AppScaffold/)
})

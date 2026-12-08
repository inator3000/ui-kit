// K2-P3-3: createAuthSessionController has no application user (0/10); the
// kit uses it only inside createAuthStoreController. It warns once. The
// kit's own use must stay silent, or every application would see a warning
// it cannot fix.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, settle } from './support/dom.mjs'

const api = await import('../dist/api.js')
after(closeDom)

let warnings = []
const originalWarn = console.warn
console.warn = (...args) => {
  const text = args.map(String).join(' ')
  if (text.includes('[inator-ui-kit]')) warnings.push(text)
  else originalWarn(...args)
}
after(() => { console.warn = originalWarn })

afterEach(async () => {
  await settle()
  warnings = []
})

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

test('createAuthSessionController warns once and still works', async () => {
  const session = api.createAuthSessionController(sessionOptions)
  assert.equal((await session.load()).status, 'authenticated')
  api.createAuthSessionController(sessionOptions)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /createAuthSessionController is deprecated and will be removed in 0\.11\.0/)
})

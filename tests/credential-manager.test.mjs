import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
})
const {
  useInviteManager,
  useTokenManager,
} = await vite.ssrLoadModule('/src/v2/composables/useCredentialManager.ts')
after(() => vite.close())

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, reject, resolve }
}

const token = (id, status = 'active') => ({
  id,
  name: `Token ${id}`,
  prefix: 'ina',
  last4: id.padStart(4, '0').slice(-4),
  created: '2026-07-27T00:00:00Z',
  last_used: null,
  status,
})

const invite = (code, status = 'unused') => ({
  code,
  note: `Invite ${code}`,
  status,
  created: '2026-07-27T00:00:00Z',
  expires: null,
})

test('credential loads are latest-wins and abort the stale request', async () => {
  const requests = [deferred(), deferred()]
  const contexts = []
  const manager = useTokenManager({
    list(context) {
      contexts.push(context)
      return requests[contexts.length - 1].promise
    },
    create() {
      throw new Error('not used')
    },
    revoke() {
      throw new Error('not used')
    },
  })

  const stale = manager.load()
  await Promise.resolve()
  const current = manager.load()
  await Promise.resolve()
  assert.equal(contexts[0].signal.aborted, true)

  requests[1].resolve([token('new')])
  requests[0].resolve([token('old')])

  assert.equal((await stale).status, 'stale')
  assert.equal((await current).status, 'applied')
  assert.deepEqual(manager.tokens.value, [token('new')])
  assert.equal(manager.loading.value, false)
  assert.equal(manager.loadError.value, null)
  assert.equal(contexts.every(context => context.operation === 'load'), true)
})

test('token creation is single-flight, reveals once, upserts, and preserves success on refresh failure', async () => {
  const createRequest = deferred()
  const refreshFailure = new Error('refresh unavailable')
  let createCalls = 0
  let createContext
  const manager = useTokenManager({
    list() {
      return Promise.reject(refreshFailure)
    },
    create(payload, context) {
      createCalls += 1
      createContext = context
      return createRequest.promise.then(() => ({
        item: token('created'),
        reveal: {
          token: 'secret-once',
          meta: { name: payload.name, expires: '2026-08-01T00:00:00Z' },
        },
      }))
    },
    revoke() {
      throw new Error('not used')
    },
    errorMessage(error, operation) {
      return `${operation}: ${error.message}`
    },
  })

  assert.equal(manager.openCreate(), true)
  const first = manager.create({ name: 'Deploy', expiresIn: '30d' })
  const second = manager.create({ name: 'Ignored', expiresIn: 'never' })
  assert.equal(first, second)
  assert.equal(manager.creating.value, true)
  assert.equal(manager.busy.value, true)
  assert.equal(manager.closeCreate(), false)

  createRequest.resolve()
  const result = await first

  assert.equal(result.status, 'applied')
  assert.equal(result.refresh.status, 'failed')
  assert.equal(createCalls, 1)
  assert.equal(createContext.operation, 'create')
  assert.equal(createContext.signal.aborted, false)
  assert.deepEqual(manager.tokens.value, [token('created')])
  assert.deepEqual(manager.reveal.value, {
    token: 'secret-once',
    meta: { name: 'Deploy', expires: '2026-08-01T00:00:00Z' },
  })
  assert.equal(manager.createOpen.value, false)
  assert.equal(manager.creating.value, false)
  assert.equal(manager.createError.value, null)
  assert.equal(manager.loadError.value, 'load: refresh unavailable')

  manager.closeReveal()
  assert.equal(manager.reveal.value, null)
})

test('failed token creation keeps its modal open with a retryable operation error', async () => {
  const failure = new Error('name already exists')
  const manager = useTokenManager({
    list() {
      return Promise.resolve([])
    },
    create() {
      return Promise.reject(failure)
    },
    revoke() {
      throw new Error('not used')
    },
  })

  manager.openCreate()
  const result = await manager.create({ name: 'Duplicate', expiresIn: 'never' })

  assert.equal(result.status, 'failed')
  assert.equal(result.error, failure)
  assert.equal(manager.createOpen.value, true)
  assert.equal(manager.createError.value, 'name already exists')
  assert.equal(manager.creating.value, false)
  assert.equal(manager.reveal.value, null)
})

test('token revocation locks its target, marks it revoked, and reports refresh independently', async () => {
  const revokeRequest = deferred()
  const refreshFailure = new Error('list lagged')
  let listCalls = 0
  let revokeContext
  const manager = useTokenManager({
    list() {
      listCalls += 1
      if (listCalls === 1) return Promise.resolve([token('target')])
      return Promise.reject(refreshFailure)
    },
    create() {
      throw new Error('not used')
    },
    revoke(_target, context) {
      revokeContext = context
      return revokeRequest.promise
    },
  })

  await manager.load()
  assert.equal(manager.openRevoke(manager.tokens.value[0]), true)
  const first = manager.revoke()
  const second = manager.revoke()
  assert.equal(first, second)
  assert.equal(manager.revoking.value, true)
  assert.equal(manager.closeRevoke(), false)

  revokeRequest.resolve()
  const result = await first

  assert.equal(result.status, 'applied')
  assert.equal(result.refresh.status, 'failed')
  assert.equal(revokeContext.operation, 'revoke')
  assert.equal(manager.tokens.value[0].status, 'revoked')
  assert.equal(manager.revokeTarget.value, null)
  assert.equal(manager.revoking.value, false)
  assert.equal(manager.revokeError.value, null)
  assert.equal(manager.loadError.value, 'list lagged')
})

test('failed revocation keeps the confirmation target and exposes a retryable error', async () => {
  const failure = new Error('permission changed')
  const original = token('target')
  const manager = useTokenManager({
    list() {
      return Promise.resolve([original])
    },
    create() {
      throw new Error('not used')
    },
    revoke() {
      return Promise.reject(failure)
    },
  })

  await manager.load()
  manager.openRevoke(original)
  const result = await manager.revoke()

  assert.equal(result.status, 'failed')
  assert.equal(result.error, failure)
  assert.equal(manager.revokeTarget.value, original)
  assert.equal(manager.revokeError.value, 'permission changed')
  assert.equal(manager.closeRevoke(), true)
  assert.equal(manager.revokeTarget.value, null)
  assert.deepEqual(await manager.revoke(), {
    status: 'skipped',
    reason: 'missing-target',
  })
})

test('describeError words a page\'s own refusal as the manager words its own: the app\'s errorMessage, else the default', async () => {
  const routes = { list: () => Promise.resolve([]), create() { throw new Error('not used') }, revoke() { throw new Error('not used') } }
  const plain = useTokenManager(routes)
  const worded = useTokenManager({
    ...routes,
    errorMessage: (error, operation) => (operation === 'remove' ? `Token deletion failed (${error.message || 'no reason'})` : 'other'),
  })
  const broken = useTokenManager({ ...routes, errorMessage: () => { throw new Error('formatter bug') } })

  assert.equal(plain.describeError(new Error('read-only'), 'remove'), 'read-only')
  assert.equal(plain.describeError({}, 'remove'), 'Credential deletion failed')
  assert.equal(worded.describeError(new Error(''), 'remove'), 'Token deletion failed (no reason)')
  assert.equal(broken.describeError({}, 'remove'), 'Credential deletion failed')
})

test('invite manager applies canonical invite keys and revoked status', async () => {
  let current = [invite('JOIN-1')]
  const manager = useInviteManager({
    list() {
      return Promise.resolve(current)
    },
    create(payload) {
      const created = invite('JOIN-2')
      current = [created, ...current]
      return Promise.resolve({
        item: created,
        reveal: { code: created.code, meta: payload },
      })
    },
    revoke(target) {
      current = current.map(item =>
        item.code === target.code ? { ...item, status: 'revoked' } : item,
      )
      return Promise.resolve()
    },
  })

  await manager.load()
  manager.openCreate()
  const created = await manager.create({ note: 'Friend' })
  assert.equal(created.status, 'applied')
  assert.equal(manager.invites.value[0].code, 'JOIN-2')
  assert.deepEqual(manager.reveal.value, {
    code: 'JOIN-2',
    meta: { note: 'Friend' },
  })

  manager.openRevoke(manager.invites.value[0])
  const revoked = await manager.revoke()
  assert.equal(revoked.status, 'applied')
  assert.equal(manager.invites.value[0].status, 'revoked')
})

test('clear aborts a pending mutation and removes secret and modal state', async () => {
  const request = deferred()
  let context
  const manager = useTokenManager({
    list() {
      return Promise.resolve([])
    },
    create(_payload, requestContext) {
      context = requestContext
      return request.promise
    },
    revoke() {
      throw new Error('not used')
    },
  })

  manager.openCreate()
  const resultPromise = manager.create({ name: 'Deploy', expiresIn: 'never' })
  await Promise.resolve()
  manager.clear()
  assert.equal(context.signal.aborted, true)
  request.resolve({
    item: token('stale'),
    reveal: { token: 'must-not-leak', meta: { name: 'Deploy' } },
  })

  assert.equal((await resultPromise).status, 'stale')
  assert.deepEqual(manager.tokens.value, [])
  assert.equal(manager.createOpen.value, false)
  assert.equal(manager.creating.value, false)
  assert.equal(manager.reveal.value, null)
})

test('clear during a create refresh makes the outer mutation stale', async () => {
  const refresh = deferred()
  const manager = useTokenManager({
    list() {
      return refresh.promise
    },
    create() {
      return Promise.resolve({
        item: token('created'),
        reveal: { token: 'secret-once', meta: { name: 'Deploy' } },
      })
    },
    revoke() {
      throw new Error('not used')
    },
  })

  manager.openCreate()
  const result = manager.create({ name: 'Deploy', expiresIn: 'never' })
  await Promise.resolve()
  await Promise.resolve()
  manager.clear()
  refresh.resolve([token('created')])

  assert.deepEqual(await result, { status: 'stale' })
  assert.deepEqual(manager.tokens.value, [])
  assert.equal(manager.reveal.value, null)
  assert.equal(manager.creating.value, false)
})

test('clear during a revoke refresh makes the outer mutation stale', async () => {
  const refresh = deferred()
  let listCalls = 0
  const manager = useTokenManager({
    list() {
      listCalls += 1
      return listCalls === 1
        ? Promise.resolve([token('target')])
        : refresh.promise
    },
    create() {
      throw new Error('not used')
    },
    revoke() {
      return Promise.resolve()
    },
  })

  await manager.load()
  manager.openRevoke(manager.tokens.value[0])
  const result = manager.revoke()
  await Promise.resolve()
  await Promise.resolve()
  manager.clear()
  refresh.resolve([])

  assert.deepEqual(await result, { status: 'stale' })
  assert.deepEqual(manager.tokens.value, [])
  assert.equal(manager.revokeTarget.value, null)
  assert.equal(manager.revoking.value, false)
})

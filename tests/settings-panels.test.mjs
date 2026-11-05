import assert from './support/assert.mjs'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

async function settingsActions() {
  const source = await readFile(
    new URL('../src/components/settings/credentialSettings.ts', import.meta.url),
    'utf8',
  )
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

function managerFixture(overrides = {}) {
  const calls = []
  const manager = {
    load: async () => {
      calls.push('load')
      return { status: 'applied', value: [] }
    },
    openCreate: () => {
      calls.push('open-create')
      return true
    },
    closeCreate: () => {
      calls.push('close-create')
      return true
    },
    create: async payload => {
      calls.push(['create', payload])
      return { status: 'applied', value: payload }
    },
    closeReveal: () => calls.push('close-reveal'),
    openRevoke: item => {
      calls.push(['open-revoke', item])
      return true
    },
    closeRevoke: () => {
      calls.push('close-revoke')
      return true
    },
    revoke: async () => {
      calls.push('revoke')
      return { status: 'applied' }
    },
    ...overrides,
  }
  return { calls, manager }
}

test('credential settings actions do not cross hidden or read-only permission boundaries', async () => {
  const { createCredentialSettingsActions } = await settingsActions()
  const { calls, manager } = managerFixture()
  let visible = false
  let canCreate = true
  let canRevoke = true
  const actions = createCredentialSettingsActions({
    manager: () => manager,
    visible: () => visible,
    canCreate: () => canCreate,
    canRevoke: () => canRevoke,
  })

  assert.equal(await actions.reload(), undefined)
  assert.equal(actions.openCreate(), false)
  assert.equal(actions.openRevoke({ id: 'token-1' }), false)
  assert.deepEqual(calls, [])

  visible = true
  canCreate = false
  canRevoke = false
  assert.equal(await actions.create({ name: 'blocked' }), undefined)
  assert.equal(await actions.revoke(), undefined)
  assert.deepEqual(calls, ['close-create', 'close-reveal', 'close-revoke'])
})

test('credential settings actions expose manager results to application policy callbacks', async () => {
  const { createCredentialSettingsActions } = await settingsActions()
  const { calls, manager } = managerFixture()
  const observed = []
  const actions = createCredentialSettingsActions({
    manager: () => manager,
    visible: () => true,
    canCreate: () => true,
    canRevoke: () => true,
    onLoaded: result => observed.push(['loaded', result]),
    onCreated: result => observed.push(['created', result]),
    onRevoked: result => observed.push(['revoked', result]),
  })

  const payload = { name: 'home sync' }
  assert.equal(actions.openCreate(), true)
  assert.deepEqual(await actions.reload(), { status: 'applied', value: [] })
  assert.deepEqual(await actions.create(payload), { status: 'applied', value: payload })
  assert.equal(actions.openRevoke({ id: 'token-1' }), true)
  assert.deepEqual(await actions.revoke(), { status: 'applied' })

  assert.deepEqual(calls, [
    'open-create',
    'load',
    ['create', payload],
    ['open-revoke', { id: 'token-1' }],
    'revoke',
  ])
  assert.deepEqual(observed, [
    ['loaded', { status: 'applied', value: [] }],
    ['created', { status: 'applied', value: payload }],
    ['revoked', { status: 'applied' }],
  ])
})

test('credential settings actions discard a show-once secret after permission changes', async () => {
  const { createCredentialSettingsActions } = await settingsActions()
  let resolveCreate
  const pending = new Promise(resolve => { resolveCreate = resolve })
  const { calls, manager } = managerFixture({
    create: async payload => {
      calls.push(['create', payload])
      return pending
    },
  })
  let canCreate = true
  const observed = []
  const actions = createCredentialSettingsActions({
    manager: () => manager,
    visible: () => true,
    canCreate: () => canCreate,
    canRevoke: () => true,
    onCreated: result => observed.push(result),
  })

  const result = actions.create({ name: 'one-time secret' })
  canCreate = false
  resolveCreate({ status: 'applied', value: { token: 'secret' } })

  assert.deepEqual(await result, {
    status: 'applied',
    value: { token: 'secret' },
  })
  assert.deepEqual(calls, [
    ['create', { name: 'one-time secret' }],
    'close-reveal',
  ])
  assert.deepEqual(observed, [{ status: 'applied', value: { token: 'secret' } }])
})

test('credential settings permission reconciliation closes forbidden modal state', async () => {
  const { createCredentialSettingsActions } = await settingsActions()
  const { calls, manager } = managerFixture()
  let visible = true
  let canCreate = true
  let canRevoke = true
  const actions = createCredentialSettingsActions({
    manager: () => manager,
    visible: () => visible,
    canCreate: () => canCreate,
    canRevoke: () => canRevoke,
  })

  actions.dismissForbiddenState()
  assert.deepEqual(calls, [])

  canCreate = false
  actions.dismissForbiddenState()
  assert.deepEqual(calls, ['close-create', 'close-reveal'])

  calls.length = 0
  visible = false
  canCreate = true
  canRevoke = false
  actions.dismissForbiddenState()
  assert.deepEqual(calls, ['close-create', 'close-reveal', 'close-revoke'])
})

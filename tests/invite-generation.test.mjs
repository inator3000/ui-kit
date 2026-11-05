import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

import { createApiClient, requestFailureMessage } from '../dist/api.js'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
  // Node 22 imports the CommonJS entries of naive-ui and vueuc and cannot
  // detect their named exports; let Vite load their ES module builds instead.
  ssr: { noExternal: ['naive-ui', 'vueuc'] },
})
const { default: GenerateInviteModal } = await vite.ssrLoadModule(
  '/src/components/invites/GenerateInviteModal.vue',
)
const { default: InviteSettingsPanel } = await vite.ssrLoadModule(
  '/src/components/settings/InviteSettingsPanel.vue',
)
const { useInviteManager } = await vite.ssrLoadModule(
  '/src/composables/useCredentialManager.ts',
)
const { createCredentialSettingsActions } = await vite.ssrLoadModule(
  '/src/components/settings/credentialSettings.ts',
)
after(() => vite.close())

/** Render server-side, modal teleports included, as one HTML string. */
async function render(component, props) {
  const context = {}
  const html = await renderToString(createSSRApp({ render: () => h(component, props) }), context)
  return html + Object.values(context.teleports ?? {}).join('')
}

/** The expiry choices a user sees: each radio's label and whether it is selected. */
function expiryChoices(html) {
  return [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
    .filter(([, attributes]) => /\brole="radio"/.test(attributes))
    .map(([, attributes, content]) => ({
      label: content.replace(/<[^>]+>/g, '').trim(),
      selected: /\baria-checked="true"/.test(attributes),
    }))
}

function inviteManager() {
  return useInviteManager({
    list: async () => [],
    create: async () => {
      throw new Error('not used')
    },
    revoke: async () => {},
  })
}

const kitDefaults = [
  { label: '1 day', selected: false },
  { label: '7 days', selected: true },
  { label: '30 days', selected: false },
]

test('the generate-invite modal offers 1 day, 7 days and 30 days, 7 days selected', async () => {
  assert.deepEqual(expiryChoices(await render(GenerateInviteModal, {})), kitDefaults)
})

test('the generate-invite modal still offers an application its own presets', async () => {
  const html = await render(GenerateInviteModal, {
    presetExpiries: [
      ['1d', '1 day'],
      ['90d', '90 days'],
      ['never', 'never'],
    ],
    defaultExpiry: '90d',
  })

  assert.deepEqual(expiryChoices(html), [
    { label: '1 day', selected: false },
    { label: '90 days', selected: true },
    { label: 'never', selected: false },
  ])
})

test('the invite settings panel generates with the kit presets and its default expiry', async () => {
  const manager = inviteManager()
  assert.equal(manager.openCreate(), true)

  assert.deepEqual(expiryChoices(await render(InviteSettingsPanel, { manager })), kitDefaults)
  assert.deepEqual(
    expiryChoices(await render(InviteSettingsPanel, { manager, defaultExpiry: '30d' })),
    [
      { label: '1 day', selected: false },
      { label: '7 days', selected: false },
      { label: '30 days', selected: true },
    ],
  )
})

/** An API client whose every request gets the given backend error response. */
function refusingApi(status, detail) {
  const values = new Map()
  return createApiClient({
    baseUrl: '/api',
    storageNamespace: 'invites',
    storage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
    fetch: async () => new Response(JSON.stringify({ detail }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  })
}

for (const [status, detail] of [
  [409, 'You already have 5 unused invites (limit 5). Revoke one or wait for one to expire.'],
  [400, 'Invites can last at most 30 days'],
]) {
  test(`a ${status} from POST /invites keeps the backend detail as the failure message`, async () => {
    const api = refusingApi(status, detail)
    // The documented wiring: an adapter over the API client, with
    // requestFailureMessage turning a failure into copy.
    const manager = useInviteManager({
      list: async () => [],
      create: async (payload, { signal }) => {
        const invite = await api.post('/invites', payload, { auth: false, signal })
        return {
          item: invite,
          reveal: { code: invite.code, meta: { note: invite.note, expiresIn: payload.expiresIn } },
        }
      },
      revoke: async () => {},
      errorMessage: error => requestFailureMessage(error, 'Invite generation failed'),
    })
    // What InviteSettingsPanel emits as `created`, and what its modal submits.
    const created = []
    const actions = createCredentialSettingsActions({
      manager: () => manager,
      visible: () => true,
      canCreate: () => true,
      canRevoke: () => true,
      onCreated: result => created.push(result),
    })
    assert.equal(actions.openCreate(), true)

    const result = await actions.create({ note: '', expiresIn: '7d' })

    assert.equal(result.status, 'failed')
    assert.deepEqual(created, [result])
    // Applications toast either the manager's createError or
    // requestFailureMessage(result.error); both carry the backend detail.
    assert.equal(manager.createError.value, detail)
    assert.equal(requestFailureMessage(result.error, 'Invite generation failed'), detail)
    // Nothing was created, and the generate modal is still open to try again.
    assert.equal(manager.reveal.value, null)
    assert.deepEqual(manager.invites.value, [])
    assert.equal(manager.createOpen.value, true)
    assert.deepEqual(expiryChoices(await render(InviteSettingsPanel, { manager })), kitDefaults)
  })
}

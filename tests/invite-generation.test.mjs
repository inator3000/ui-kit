import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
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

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
  // Node 22 imports the CommonJS entries of naive-ui and vueuc and cannot
  // detect their named exports; let Vite load their ES module builds instead.
  ssr: { noExternal: ['naive-ui', 'vueuc'] },
})
const { default: PasswordSettingsPanel } = await vite.ssrLoadModule(
  '/src/components/settings/PasswordSettingsPanel.vue',
)
const { usePasswordChange } = await vite.ssrLoadModule('/src/composables/usePasswordChange.ts')
const { createApiClient } = await vite.ssrLoadModule('/src/api/index.ts')
after(() => vite.close())

async function render(props) {
  return renderToString(createSSRApp({ render: () => h(PasswordSettingsPanel, props) }))
}

/** Visible text of rendered HTML, whitespace collapsed. */
function text(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * The kit's API client signed in as a browser tab, answering every request
 * with `respond` and recording what it was sent.
 */
function signedInApi(respond) {
  const requests = []
  const values = new Map()
  const api = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'password',
    storage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
    fetch: async (url, init) => {
      requests.push({
        url: String(url),
        method: init.method,
        authorization: new Headers(init.headers).get('Authorization'),
        body: JSON.parse(init.body),
      })
      return respond()
    },
  })
  api.setTokens('access-1', 'refresh-1')
  return { api, requests }
}

const noContent = () => new Response(null, { status: 204 })

function refusal(status, detail) {
  return () => new Response(JSON.stringify({ detail }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function fill(manager, { current = 'old secret', next = 'new secret', confirm = next } = {}) {
  manager.currentPassword.value = current
  manager.newPassword.value = next
  manager.confirmPassword.value = confirm
}

test('a password change posts the current and new password to /auth/password as the signed-in tab', async () => {
  const { api, requests } = signedInApi(noContent)
  const manager = usePasswordChange({ api })
  fill(manager)

  assert.deepEqual(await manager.submit(), { status: 'applied' })

  assert.deepEqual(requests, [{
    url: '/api/auth/password',
    method: 'POST',
    authorization: 'Bearer access-1',
    body: { current_password: 'old secret', new_password: 'new secret' },
  }])
})

test('a confirmation that differs from the new password blocks the request and is shown', async () => {
  const { api, requests } = signedInApi(noContent)
  const manager = usePasswordChange({ api })
  fill(manager, { next: 'new secret', confirm: 'new secrte' })

  assert.equal(manager.canSubmit.value, false)
  assert.deepEqual(await manager.submit(), { status: 'invalid', reason: 'mismatch' })
  assert.deepEqual(requests, [])
  assert.match(text(await render({ manager })), /The new passwords do not match\./)

  manager.confirmPassword.value = 'new secret'
  assert.equal(manager.canSubmit.value, true)
  assert.doesNotMatch(text(await render({ manager })), /do not match/)
})

test('the server refusal is shown and the typed passwords are kept', async () => {
  const { api } = signedInApi(refusal(400, {
    code: 'current_password_invalid',
    message: 'The current password is incorrect',
  }))
  const manager = usePasswordChange({ api })
  fill(manager, { current: 'wrong secret' })

  const result = await manager.submit()

  assert.equal(result.status, 'failed')
  assert.equal(result.error.status, 400)
  assert.equal(result.error.body.detail.code, 'current_password_invalid')
  assert.equal(manager.error.value, 'The current password is incorrect')
  assert.equal(manager.currentPassword.value, 'wrong secret')
  assert.equal(manager.newPassword.value, 'new secret')
  assert.match(text(await render({ manager })), /The current password is incorrect/)
})

test('a server failure is shown as the kit’s service-unavailable copy', async () => {
  const { api } = signedInApi(refusal(500, 'Traceback: something private'))
  const manager = usePasswordChange({ api })
  fill(manager)

  await manager.submit()

  assert.equal(
    manager.error.value,
    'The service is temporarily unavailable. Try again in a moment.',
  )
})

test('a successful change clears the fields and says the other sessions were signed out', async () => {
  const { api } = signedInApi(noContent)
  const manager = usePasswordChange({ api })
  fill(manager)

  await manager.submit()

  assert.equal(manager.currentPassword.value, '')
  assert.equal(manager.newPassword.value, '')
  assert.equal(manager.confirmPassword.value, '')
  assert.equal(manager.error.value, null)
  assert.match(
    text(await render({ manager })),
    /Password changed\. Every other device has been signed out\./,
  )
})

test('a failure after a success replaces the success message', async () => {
  let respond = noContent
  const { api } = signedInApi(() => respond())
  const manager = usePasswordChange({ api })
  fill(manager)
  await manager.submit()

  respond = refusal(422, {
    code: 'password_policy_violation',
    message: 'The new password must be at least 6 characters and at most 72 UTF-8 bytes',
    params: { min_length: 6, max_bytes: 72 },
  })
  fill(manager, { next: 'short', confirm: 'short' })
  await manager.submit()

  assert.equal(manager.changed.value, false)
  const html = text(await render({ manager }))
  assert.match(html, /at least 6 characters/)
  assert.doesNotMatch(html, /Password changed/)
})

test('the panel names the signed-in account for password managers without showing it', async () => {
  const { api } = signedInApi(noContent)
  const manager = usePasswordChange({ api })

  const html = await render({ manager, username: 'asuka' })

  const [field] = html.match(/<input[^>]*autocomplete="username"[^>]*>/) ?? []
  assert.ok(field, 'no username field')
  assert.match(field, /\bvalue="asuka"/)
  assert.match(field, /\bhidden\b/)
  assert.doesNotMatch(text(html), /asuka/)
})

test('the empty password fields are named by their labels alone, with no stock placeholder', async () => {
  const { api } = signedInApi(noContent)
  const manager = usePasswordChange({ api })

  const html = await render({ manager, username: 'asuka' })

  // naive-ui fills an input without a placeholder with its locale's
  // "Please Input", which also ends up in the field's accessible name.
  assert.doesNotMatch(text(html), /Please Input/)
  const fields = html.match(/<input[^>]*type="password"[^>]*>/g) ?? []
  assert.equal(fields.length, 3)
  for (const field of fields) assert.doesNotMatch(field, /\bplaceholder="[^"]+"/)
})

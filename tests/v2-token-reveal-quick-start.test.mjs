import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// Settings → API tokens: a new token is shown once. By default the reveal
// has a quick start (a curl command asking whoami with the token); an
// application that does not want it (`quickStart: false` on the page) gets
// the token and its warning alone, no command anywhere. Its `#docs` slot is
// the place for a link to the application's API documentation, under the
// token, with or without the quick start.
const { SettingsTokensPage, useTokenManager } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

const TOKEN = 'tk_live_0123456789abcdef'

/** A page whose manager has just created a token, so the reveal is open. */
async function revealed(props = {}, slots = undefined) {
  const manager = useTokenManager({
    list: async () => [],
    create: async () => ({
      item: { id: 't1', name: 'backup', prefix: 'tk_', last4: 'cdef', created: '2026-11-26T10:00:00Z', status: 'active' },
      reveal: { token: TOKEN, meta: { name: 'backup' } },
    }),
    revoke: async () => {},
  })
  mounted = mount({ render: () => h(SettingsTokensPage, { manager, baseUrl: 'https://things.example', ...props }, slots) })
  await settle()
  await manager.create({ name: 'backup' })
  await settle()
  const dialog = document.querySelector('dialog.ik-modal[open]')
  assert.ok(dialog, 'the reveal is open')
  assert.ok(dialog.textContent.includes(TOKEN), 'the token is shown')
  return dialog
}

test('by default the reveal has a quick start: a curl command with the token, asking whoami', async () => {
  const dialog = await revealed()
  const snippet = dialog.querySelector('[data-quick-start]')
  assert.ok(snippet, 'the quick start')
  assert.match(snippet.textContent, /curl -H "X-API-Token: tk_live_0123456789abcdef"/)
})

test('with quickStart false the reveal shows the token and no quick start, no command', async () => {
  const dialog = await revealed({ quickStart: false })
  assert.equal(dialog.querySelector('[data-quick-start]'), null)
  assert.ok(!/quick start/i.test(dialog.textContent), 'no "quick start" heading')
  assert.ok(!dialog.textContent.includes('curl'), 'no curl line')
  assert.equal([...dialog.querySelectorAll('button')].some(one => /command/i.test(one.getAttribute('aria-label') ?? '')), false, 'no Copy command')
})

test('#docs puts the application\'s own line (an API docs link) in the reveal, without the quick start too', async () => {
  const dialog = await revealed({ quickStart: false }, { docs: () => h('a', { href: '/api/docs', 'data-docs': '' }, 'API docs') })
  const link = dialog.querySelector('[data-docs]')
  assert.ok(link, 'the docs line')
  assert.equal(link.textContent, 'API docs')
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, until } from './support/browser.mjs'

// The kit's settings pages say what failed where it failed, from their
// manager's errors: API tokens and Invites that could not load say so in a
// notice with Try again (not "No active tokens"), and so do Members and Users
// (which said "No members" under a toast, for good), a refused create is said
// in its dialog, which stays open with what was typed, a refused revoke in
// a toast. API tokens ask for no password, even with the old
// `requireCurrentPassword`, and send none. Account's password dialog offers "Also
// revoke all API tokens" (off with `offerTokenRevocation: false`). General's
// Leave question says what else leaving ends (`leaveConsequences`).
after(closeBrowser)

const FIXTURE = '../fixtures/v2-settings-failures-page.mjs'
const settle = (page, ms = 320) => page.evaluate(ms => new Promise(resolve => setTimeout(resolve, ms)), ms)

/** The page at `/`, `before` run there (a route set to fail), then Settings at `path`. */
async function open(path, before, arg) {
  const page = await openRoutedPage(FIXTURE, '/', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => window.ready)
  if (before) await page.evaluate(before, arg)
  await page.evaluate(path => window.router.push(path), path)
  await settle(page)
  return page
}

const notice = page => page.evaluate(() => {
  const element = document.querySelector('dialog[open] .ik-settings-list .ik-notice')
  return element ? { text: element.querySelector('.ik-notice__text')?.textContent.trim(), role: element.getAttribute('role'), retry: element.querySelector('.ik-notice__actions button')?.textContent.trim() ?? null } : null
})
const emptyTitle = page => page.evaluate(() => document.querySelector('dialog[open] .ik-settings-list .ik-empty-state, dialog[open] .ik-settings-list .ik-settings-list__empty:not(.ik-notice)')?.textContent.trim() ?? null)
const rowIds = page => page.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-settings-list-table__row')].map(row => row.dataset.rowId))
const toasts = page => page.evaluate(() => [...document.querySelectorAll('.ik-toast')].map(toast => toast.textContent.trim()))

for (const [what, path, key, message, rows] of [
  ['API tokens', '/settings/tokens', 'tokens', 'The tokens could not be loaded', ['t1', 't2']],
  ['Invites', '/settings/invites', 'invites', 'The invites could not be loaded', ['i1']],
  ['Members', '/settings/members', 'members', 'The members could not be loaded', ['m1']],
  ['Users', '/settings/users', 'users', 'The users could not be loaded', ['u1']],
]) {
  test(`${what} that could not load say so in a notice with Try again, not an empty list; Try again loads them`, { skip }, async () => {
    const page = await open(path, ([key, message]) => { window.server.failLoad[key] = message }, [key, message])
    const counted = await page.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-settings-list__status [role="radio"]')].map(one => one.textContent.trim()))
    const failed = { notice: await until(page, () => document.querySelector('dialog[open] .ik-settings-list .ik-notice') !== null, true) && await notice(page), empty: await emptyTitle(page), rows: await rowIds(page) }
    await page.evaluate(key => { window.server.failLoad[key] = '' }, key)
    await page.click('dialog[open] .ik-settings-list .ik-notice__actions button')
    const loaded = await until(page, () => [...document.querySelectorAll('dialog[open] .ik-settings-list-table__row')].map(row => row.dataset.rowId), rows)
    const after = await notice(page)
    await page.close()
    assert.deepEqual(failed, { notice: { text: message, role: 'alert', retry: 'Try again' }, empty: null, rows: [] })
    if (key === 'members' || key === 'users') assert.equal(counted.some(words => /\d/.test(words)), false, `counts nobody: ${counted}`)
    assert.deepEqual(loaded, rows, 'Try again: the rows')
    assert.equal(after, null, 'the notice goes once they load')
  })
}

test('API tokens: the kit\'s dialog asks for no password, even with the old requireCurrentPassword, and sends none', { skip }, async () => {
  // backend-kit 1.12 mints without one: an OIDC account has none.
  const page = await open('/settings/tokens', () => { window.state.tokenPassword = true })
  await page.click('dialog[open] button:has-text("+ Create token")')
  await page.waitForSelector('.ik-modal input[name="token-name"]')
  const fields = await page.locator('.ik-modal input[type="password"]').count()
  await page.fill('.ik-modal input[name="token-name"]', 'laptop')
  await page.click('.ik-modal button[type="submit"]')
  await until(page, () => window.calls.some(call => call[0] === 'createToken'), true)
  const sent = await page.evaluate(() => window.calls.find(call => call[0] === 'createToken')[1])
  await page.close()
  assert.equal(fields, 0)
  assert.deepEqual(sent, { name: 'laptop', expiresIn: '90d' })
})

test('API tokens: a refused create is said in the dialog, which stays open with what was typed', { skip }, async () => {
  const page = await open('/settings/tokens', () => { window.server.failCreate = 'That name is taken' })
  await page.click('dialog[open] button:has-text("+ Create token")')
  await page.waitForSelector('.ik-modal input[name="token-name"]')
  await page.fill('.ik-modal input[name="token-name"]', 'laptop')
  await page.click('.ik-modal button[type="submit"]')
  const said = await until(page, () => document.querySelector('.ik-modal .ik-notice')?.textContent.trim() ?? null, 'That name is taken')
  const left = await page.evaluate(() => ({ open: Boolean(document.querySelector('.ik-modal input[name="token-name"]')), name: document.querySelector('.ik-modal input[name="token-name"]')?.value, role: document.querySelector('.ik-modal .ik-notice')?.getAttribute('role') }))
  await page.close()
  assert.equal(said, 'That name is taken')
  assert.deepEqual(left, { open: true, name: 'laptop', role: 'alert' })
})

test('Invites: a refused generate is said in the dialog, which stays open', { skip }, async () => {
  const page = await open('/settings/invites', () => { window.server.failCreate = 'Invites are off on this server' })
  await page.click('dialog[open] button:has-text("+ New invite")')
  await page.waitForSelector('.ik-modal input[name="invite-note"]')
  await page.fill('.ik-modal input[name="invite-note"]', 'kaworu')
  await page.click('.ik-modal button[type="submit"]')
  const said = await until(page, () => document.querySelector('.ik-modal .ik-notice')?.textContent.trim() ?? null, 'Invites are off on this server')
  const note = await page.evaluate(() => document.querySelector('.ik-modal input[name="invite-note"]')?.value)
  await page.close()
  assert.equal(said, 'Invites are off on this server')
  assert.equal(note, 'kaworu')
})

for (const [what, path, row, title] of [
  ['API tokens', '/settings/tokens', 't1', 'Revoke backup server?'],
  ['Invites', '/settings/invites', 'i1', 'Revoke invite for sam?'],
]) {
  test(`${what}: a refused revoke says why in a toast and the row stays`, { skip }, async () => {
    const page = await open(path, () => { window.server.failRevoke = 'The server is read-only' })
    await page.waitForSelector(`[data-row-id="${row}"]`)
    await page.click(`[data-row-id="${row}"] .ik-action-menu__trigger`)
    await page.click('[role="menuitem"]:visible:has-text("Revoke")')
    await page.waitForSelector('.ik-confirm[open]')
    const asked = await page.textContent('.ik-confirm[open] h2, .ik-confirm[open] .ik-confirm__title')
    await page.click('.ik-confirm[open] .ik-button--danger')
    const said = await until(page, () => [...document.querySelectorAll('.ik-toast')].some(toast => toast.textContent.includes('The server is read-only')), true)
    const shown = { toasts: await toasts(page), rows: await rowIds(page) }
    await page.close()
    assert.equal(asked.trim(), title)
    assert.ok(said, `the reason in a toast: ${JSON.stringify(shown.toasts)}`)
    assert.ok(!shown.toasts.some(toast => /revoked/i.test(toast)), 'no "revoked" for what was not')
    assert.ok(shown.rows.includes(row), 'the row stays')
  })
}

/** Settings → API tokens with an expired "old script" (t3) whose Delete the server refuses, at the status filter `segment`. */
async function withRefusedDelete(segment) {
  const page = await open('/settings/tokens', () => {
    const gone = new Date(Date.now() - 86_400_000).toISOString()
    window.tokens.push({ id: 't3', name: 'old script', prefix: 'tk_', last4: 'e5f6', created: gone, last_used: null, status: 'expired', expires: gone })
    window.server.failRemove = 'The server is read-only'
  })
  const uncaught = []
  page.on('pageerror', error => uncaught.push(String(error)))
  await page.evaluate(segment => [...document.querySelectorAll('dialog[open] [role="radio"]')].find(one => one.textContent.trim().startsWith(segment)).click(), segment)
  await page.waitForSelector('[data-row-id="t3"]')
  return { page, uncaught }
}
const pickRow = (page, id, name) => page.evaluate(([id, name]) => document.querySelector(`[data-row-id="${id}"] [aria-label="Select ${name}"]`).click(), [id, name])
const isPicked = (page, id, name) => page.evaluate(([id, name]) => {
  const box = document.querySelector(`[data-row-id="${id}"] [aria-label="Select ${name}"]`)
  return box ? Boolean(box.checked ?? box.getAttribute('aria-checked') === 'true') : null
}, [id, name])
const removeCalls = page => page.evaluate(() => window.calls.filter(call => call[0] === 'removeToken').length)

for (const [how, pick, said] of [
  ['its row menu', async (page) => {
    await page.click('[data-row-id="t3"] .ik-action-menu__trigger')
    await page.click('[role="menuitem"]:visible:has-text("Delete")')
  }, 'The server is read-only'],
  ['Select → Delete 1', async (page) => {
    await page.click('dialog[open] .ik-settings-list__select')
    await pickRow(page, 't3', 'old script')
    await page.click('dialog[open] .ik-settings-list__bulk .ik-button--danger')
  }, 'old script: The server is read-only'],
]) {
  test(`API tokens: a refused Delete of an expired token (${how}) says why in a toast, worded as a revoke's, nothing "deleted", the row stays, no uncaught error`, { skip }, async () => {
    const { page, uncaught } = await withRefusedDelete('Expired')
    await pick(page)
    await page.waitForSelector('.ik-confirm[open]')
    await page.click('.ik-confirm[open] .ik-button--danger')
    await until(page, () => document.querySelectorAll('.ik-toast').length > 0, true)
    await settle(page)
    const shown = { toasts: await toasts(page), rows: await rowIds(page), calls: await removeCalls(page) }
    await page.close()
    assert.deepEqual(shown.toasts, [said])
    assert.ok(shown.rows.includes('t3'), 'the row stays')
    assert.equal(shown.calls, 1)
    assert.deepEqual(uncaught, [])
  })
}

test('API tokens: Remove 2 with one refused counts only what went, names the refused one, and keeps it picked', { skip }, async () => {
  const { page, uncaught } = await withRefusedDelete('All')
  await page.click('dialog[open] .ik-settings-list__select')
  await pickRow(page, 't1', 'backup server')
  await pickRow(page, 't3', 'old script')
  await page.click('dialog[open] .ik-settings-list__bulk .ik-button--danger')
  await page.waitForSelector('.ik-confirm[open]')
  await page.click('.ik-confirm[open] .ik-button--danger')
  await until(page, () => document.querySelectorAll('.ik-toast').length > 1, true)
  await settle(page)
  const shown = { toasts: await toasts(page), rows: await rowIds(page), picked: await isPicked(page, 't3', 'old script') }
  await page.close()
  assert.deepEqual(shown.toasts.slice().sort(), ['1 of 2 tokens removed', 'old script: The server is read-only'])
  assert.ok(shown.rows.includes('t3'), 'the refused row stays')
  assert.equal(shown.picked, true, 'the refused row stays picked')
  assert.deepEqual(uncaught, [])
})

test('API tokens: Remove 2 with both refused names each refusal, the revoke\'s too, and says nothing went', { skip }, async () => {
  const { page, uncaught } = await withRefusedDelete('All')
  await page.evaluate(() => { window.server.failRevoke = 'Tokens are frozen' })
  await page.click('dialog[open] .ik-settings-list__select')
  await pickRow(page, 't1', 'backup server')
  await pickRow(page, 't3', 'old script')
  await page.click('dialog[open] .ik-settings-list__bulk .ik-button--danger')
  await page.waitForSelector('.ik-confirm[open]')
  await page.click('.ik-confirm[open] .ik-button--danger')
  await until(page, () => document.querySelectorAll('.ik-toast').length > 1, true)
  await settle(page)
  const shown = { toasts: await toasts(page), picked: [await isPicked(page, 't1', 'backup server'), await isPicked(page, 't3', 'old script')] }
  await page.close()
  assert.deepEqual(shown.toasts.slice().sort(), ['backup server: Tokens are frozen', 'old script: The server is read-only'])
  assert.deepEqual(shown.picked, [true, true])
  assert.deepEqual(uncaught, [])
})

test('Account: the password dialog offers "Also revoke all API tokens", off until ticked, and sends it; passwordChanged says so', { skip }, async () => {
  const page = await open('/settings/account')
  await page.click('dialog[open] button:has-text("Change password")')
  await page.waitForSelector('.ik-modal input[name="new-password"]')
  const toggle = page.getByRole('switch', { name: 'Also revoke all API tokens' })
  const before = await toggle.isChecked()
  await page.fill('.ik-modal input[name="current-password"]', 'old-one')
  await page.fill('.ik-modal input[name="new-password"]', 'a much better one')
  await page.fill('.ik-modal input[name="confirm-password"]', 'a much better one')
  await toggle.check()
  await page.click('.ik-modal button[type="submit"]')
  await until(page, () => window.state.changed.length, 1)
  const sent = await page.evaluate(() => ({ post: window.calls.find(call => call[0] === 'post'), changed: [...window.state.changed] }))
  await page.close()
  assert.equal(before, false, 'off until ticked')
  assert.deepEqual(sent.post, ['post', '/auth/password', { current_password: 'old-one', new_password: 'a much better one', revoke_api_tokens: true }])
  assert.deepEqual(sent.changed, [{ revokedApiTokens: true }])
})

test('Account with offerTokenRevocation false: the password dialog has no token switch', { skip }, async () => {
  const page = await open('/settings/account', () => { window.state.offerTokens = false })
  await page.click('dialog[open] button:has-text("Change password")')
  await page.waitForSelector('.ik-modal input[name="new-password"]')
  const switches = await page.locator('.ik-modal [role="switch"]').count()
  await page.close()
  assert.equal(switches, 0)
})

test('Account with revokesTokens: no switch; the dialog says every change revokes the tokens, and passwordChanged says they went', { skip }, async () => {
  const page = await open('/settings/account', () => { window.state.revokesTokens = true })
  await page.click('dialog[open] button:has-text("Change password")')
  await page.waitForSelector('.ik-modal input[name="new-password"]')
  const shown = await page.evaluate(() => ({ switches: document.querySelectorAll('.ik-modal [role="switch"]').length, text: document.querySelector('.ik-modal .ik-password-change__description')?.textContent.trim() }))
  await page.fill('.ik-modal input[name="current-password"]', 'old-one')
  await page.fill('.ik-modal input[name="new-password"]', 'a much better one')
  await page.fill('.ik-modal input[name="confirm-password"]', 'a much better one')
  await page.click('.ik-modal button[type="submit"]')
  await until(page, () => window.state.changed.length, 1)
  const changed = await page.evaluate(() => [...window.state.changed])
  await page.close()
  assert.equal(shown.switches, 0)
  assert.equal(shown.text, 'Other devices will be signed out and every API token will be revoked.')
  assert.deepEqual(changed, [{ revokedApiTokens: true }])
})

test('General: the Leave question says what else leaving ends after its own sentence', { skip }, async () => {
  const page = await open('/settings/general')
  await page.click('dialog[open] button:has-text("Leave workspace")')
  await page.waitForSelector('.ik-confirm[open]')
  await settle(page)
  const text = await page.evaluate(() => document.querySelector('.ik-confirm[open]').textContent.replace(/\s+/g, ' '))
  await page.close()
  assert.match(text, /Leave Home\?/)
  assert.match(text, /You lose access until an owner invites you again\. API tokens that act in Home stop working\./)
})

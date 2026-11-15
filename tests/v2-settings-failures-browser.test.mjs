import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, settled, until } from './support/browser.mjs'

// The kit's settings pages say what failed where it failed, from their
// manager's errors: API tokens and Invites that could not load say so in a
// notice with Try again (not "No active tokens"), a refused create is said
// in its dialog, which stays open with what was typed, a refused revoke in
// a toast. API tokens with `requireCurrentPassword` ask for the password in
// the kit's own dialog and send it. Account's password dialog offers "Also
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
]) {
  test(`${what} that could not load say so in a notice with Try again, not an empty list; Try again loads them`, { skip }, async () => {
    const page = await open(path, ([key, message]) => { window.server.failLoad[key] = message }, [key, message])
    const failed = { notice: await until(page, () => document.querySelector('dialog[open] .ik-settings-list .ik-notice') !== null, true) && await notice(page), empty: await emptyTitle(page), rows: await rowIds(page) }
    await page.evaluate(key => { window.server.failLoad[key] = '' }, key)
    await page.click('dialog[open] .ik-settings-list .ik-notice__actions button')
    const loaded = await until(page, () => [...document.querySelectorAll('dialog[open] .ik-settings-list-table__row')].map(row => row.dataset.rowId), rows)
    const after = await notice(page)
    await page.close()
    assert.deepEqual(failed, { notice: { text: message, role: 'alert', retry: 'Try again' }, empty: null, rows: [] })
    assert.deepEqual(loaded, rows, 'Try again: the rows')
    assert.equal(after, null, 'the notice goes once they load')
  })
}

test('API tokens by default (requireCurrentPassword): the kit\'s dialog asks for the password and sends it as currentPassword', { skip }, async () => {
  const page = await open('/settings/tokens')
  await page.click('dialog[open] .ik-settings-group__action, dialog[open] button:has-text("+ Create token")')
  await page.waitForSelector('.ik-modal input[name="current-password"]')
  const field = await page.evaluate(() => {
    const input = document.querySelector('.ik-modal input[name="current-password"]')
    return { type: input.type, autocomplete: input.autocomplete, label: input.closest('.ik-field')?.querySelector('label, .ik-field__label')?.textContent.trim() }
  })
  await page.fill('.ik-modal input[name="token-name"]', 'laptop')
  await page.fill('.ik-modal input[name="current-password"]', 'hunter2')
  await page.click('.ik-modal button[type="submit"]')
  await until(page, () => window.calls.some(call => call[0] === 'createToken'), true)
  const sent = await page.evaluate(() => window.calls.find(call => call[0] === 'createToken')[1])
  await page.close()
  assert.deepEqual(field, { type: 'password', autocomplete: 'current-password', label: 'Current password' })
  assert.deepEqual(sent, { name: 'laptop', expiresIn: '90d', currentPassword: 'hunter2' })
})

test('API tokens with requireCurrentPassword false (a backend that opted out): no password field, none sent', { skip }, async () => {
  const page = await open('/settings/tokens', () => { window.state.tokenPassword = false })
  await page.click('dialog[open] button:has-text("+ Create token")')
  await page.waitForSelector('.ik-modal input[name="token-name"]')
  const fields = await page.locator('.ik-modal input[name="current-password"]').count()
  await page.fill('.ik-modal input[name="token-name"]', 'laptop')
  await page.click('.ik-modal button[type="submit"]')
  await until(page, () => window.calls.some(call => call[0] === 'createToken'), true)
  const sent = await page.evaluate(() => window.calls.find(call => call[0] === 'createToken')[1])
  await page.close()
  assert.equal(fields, 0)
  assert.deepEqual(sent, { name: 'laptop', expiresIn: '90d' })
})

test('API tokens: a refused create is said in the dialog, which stays open with what was typed', { skip }, async () => {
  const page = await open('/settings/tokens', () => { window.server.failCreate = 'The current password is wrong' })
  await page.click('dialog[open] button:has-text("+ Create token")')
  await page.waitForSelector('.ik-modal input[name="token-name"]')
  await page.fill('.ik-modal input[name="token-name"]', 'laptop')
  await page.fill('.ik-modal input[name="current-password"]', 'wrong')
  await page.click('.ik-modal button[type="submit"]')
  const said = await until(page, () => document.querySelector('.ik-modal .ik-notice')?.textContent.trim() ?? null, 'The current password is wrong')
  const left = await page.evaluate(() => ({ open: Boolean(document.querySelector('.ik-modal input[name="token-name"]')), name: document.querySelector('.ik-modal input[name="token-name"]')?.value, role: document.querySelector('.ik-modal .ik-notice')?.getAttribute('role') }))
  await page.close()
  assert.equal(said, 'The current password is wrong')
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
  ['Invites', '/settings/invites', 'i1', 'Revoke invite for rei?'],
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

test('Account: the password dialog offers "Also revoke all API tokens", off until ticked, and sends it; passwordChanged says so', { skip }, async () => {
  const page = await open('/settings/account')
  await page.click('dialog[open] button:has-text("Change password")')
  await page.waitForSelector('.ik-modal input[name="new-password"]')
  // In, as the user sees it before reaching for the switch: a forced click
  // during the dialog's .22s grow lands where the switch was a moment ago.
  await settled(page, 0)
  const toggle = page.getByRole('switch', { name: 'Also revoke all API tokens' })
  const before = await toggle.isChecked()
  await page.fill('.ik-modal input[name="current-password"]', 'old-one')
  await page.fill('.ik-modal input[name="new-password"]', 'a much better one')
  await page.fill('.ik-modal input[name="confirm-password"]', 'a much better one')
  await toggle.check({ force: true })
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

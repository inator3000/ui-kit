import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// Misaka's invites round (items 26, 27, 25): a revoked invite reads
// "revoked", and one deleted after it expired leaves the list instead of
// showing in All as "expired today"; the Generate dialog asks for no
// lifetime (the server's INVITE_TTL_DAYS) and reads the settings again each
// time it opens, and the page offers no "+ New invite" to an account
// the server refuses; a new token's quick start is a command that works.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-invites-round-page.mjs')
  await page.waitForTimeout(300)
})
after(closeBrowser)

const rowsOf = () => page.$$eval('.ik-settings-invites-table tbody tr.ik-settings-list-table__row', trs => trs.map(tr => ({
  note: tr.querySelector('.ik-settings-list-table__label').textContent.trim(),
  state: tr.querySelector('.ik-settings-invites-table__state').textContent.trim(),
  title: tr.querySelector('.ik-settings-list-status').getAttribute('aria-label'),
})))

test('in All a revoked invite reads revoked, and one deleted after it expired is gone', { skip }, async () => {
  await page.getByRole('radio', { name: /^All/ }).click()
  await page.waitForTimeout(150)
  const rows = await rowsOf()
  assert.deepEqual(rows.map(row => row.note), ['rei', 'kaji', 'toji'], 'gendo, deleted after it expired, is not listed')
  const kaji = rows.find(row => row.note === 'kaji')
  assert.match(kaji.state, /^revoked /)
  assert.match(kaji.title, /^Revoked /)
  assert.doesNotMatch(kaji.state, /expire/)
  assert.match(rows.find(row => row.note === 'toji').state, /^expired /)
})

// The lifetime is the server's INVITE_TTL_DAYS: the dialog offers none,
// and still reads the settings again as it opens (can_create).
test('the Generate dialog asks for no lifetime and reads the settings again as it opens', { skip }, async () => {
  const asked = await page.evaluate(() => window.state.asked)
  await page.getByRole('button', { name: '+ New invite' }).click()
  await page.locator('dialog[open]').waitFor()
  assert.equal(await page.locator('dialog[open] [role="radio"]').count(), 0)
  assert.doesNotMatch(await page.locator('dialog[open]').textContent(), /Expires in/)
  assert.equal(await until(page, () => window.state.asked, asked + 1), asked + 1)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
})

test('an account the server refuses is offered no New invite', { skip }, async () => {
  const fresh = await openPage('../fixtures/v2-invites-round-page.mjs')
  await fresh.waitForTimeout(200)
  assert.equal(await fresh.getByRole('button', { name: '+ New invite' }).count(), 1, 'offered while the server allows it')
  await fresh.evaluate(() => { window.state.settings = { can_create: false, default_expires_in: '7d', max_expires_in: '30d' } })
  await fresh.evaluate(() => window.manager.openCreate())
  await fresh.waitForTimeout(300)
  assert.equal(await fresh.getByRole('button', { name: '+ New invite' }).count(), 0)
  assert.equal(await fresh.locator('dialog[open]').count(), 0, 'no dialog either')
  await fresh.close()
})

test('a new token’s quick start asks whoami with the token, and Copy copies the command', { skip }, async () => {
  await page.evaluate(() => { window.state.reveal = true })
  await page.waitForTimeout(400)
  const snippet = await page.locator('[data-quick-start]').textContent()
  assert.equal(snippet, 'curl -H "X-API-Token: thing_abc123" \\\n  https://thinginator3000.example/api/tokens/whoami')
  await page.getByRole('button', { name: 'Copy command' }).click()
  assert.equal(await until(page, () => window.state.copied, 'curl -H "X-API-Token: thing_abc123" https://thinginator3000.example/api/tokens/whoami'), 'curl -H "X-API-Token: thing_abc123" https://thinginator3000.example/api/tokens/whoami')
})

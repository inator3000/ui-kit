import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The Equipment page as a person uses it, over a client that answers as
// backend-kit's equipment routes do (fixtures/v2-equipment-page.mjs): the
// empty state, adding a coffee machine through the provider's form, a
// connection test before saving, the card with its live state, configuring
// it again without retyping its secret, the server's per-field refusals,
// removing a stored secret, the diagnostics dialog following its stream,
// and deleting. The rules that matter: a secret is typed into a password
// field, never shown again, left out of a save unless retyped, and removed
// only on purpose. The steps run in order on one page.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-equipment-page.mjs')
})
after(closeBrowser)

const API_KEY = 'k3y-0451-secret'
const settle = () => page.waitForTimeout(300)
const calls = kind => page.evaluate(kind => window.fixture.calls.filter(call => call[0] === kind), kind)
const field = key => `dialog[open] [data-equipment-field="${key}"]`
const text = selector => page.evaluate(s => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() ?? null, selector)
const card = name => page.locator('.ik-equipment-card', { hasText: name })

test('an empty page offers the installed kinds and one button to add the first', { skip }, async () => {
  await settle()
  assert.equal(await page.locator('.ik-equipment-empty').isVisible(), true)
  const kinds = await page.locator('.ik-equipment-empty__kinds span').allTextContents()
  assert.deepEqual(kinds, ['DeLonghi ECAM (ESPHome)', 'KingSmith treadmill'])
  assert.equal(await page.locator('[data-equipment-add]').count(), 0, 'no second Add button above an empty page')
  assert.match(await text('.ik-equipment-page__note'), /Offline equipment never blocks cooking/)
})

test('adding: choose the provider, fill its form, test before saving, save', { skip }, async () => {
  await page.click('.ik-equipment-empty button')
  await settle()
  assert.equal(await text('dialog[open] .ik-equipment-wizard__intro'), 'Choose how this equipment connects to Cookinator.')
  await page.click('dialog[open] .ik-equipment-choice[data-provider-id="delonghi.ecam"]')
  await settle()

  // The form is the manifest's: a line, a number with its default, a password, a choice, a switch.
  const key = page.locator(`${field('api_key')} input`)
  assert.equal(await key.getAttribute('type'), 'password')
  assert.equal(await key.getAttribute('autocomplete'), 'new-password')
  assert.equal(await page.locator(`${field('host')} input`).getAttribute('placeholder'), 'coffee.local')
  assert.equal(await page.locator(`${field('port')} input`).getAttribute('placeholder'), '6053')
  assert.match(await text(field('api_key')), /From the device’s YAML/)
  assert.equal(await text(`${field('cup')} select option:checked`), 'Mug', 'the default is chosen')
  assert.equal(await page.locator('dialog[open] [data-equipment-field="auto_off"] input[role="switch"]').count(), 1)
  assert.match(await text('dialog[open] .ik-equipment-wizard__note'), /Secrets stay on the server and are never returned by the API/)
  assert.equal(await text('dialog[open] [data-equipment-save]'), 'Add coffee machine')

  // A required setting left empty is caught before anything is sent.
  await page.fill(`${field('name')} input`, 'Eletta')
  await page.click('dialog[open] [data-equipment-save]')
  await settle()
  assert.match(await text(field('host')), /Required/)
  assert.match(await text(field('api_key')), /Required/)
  assert.equal((await calls('create')).length, 0)

  await page.fill(`${field('host')} input`, 'coffee.local')
  await key.fill(API_KEY)
  await page.click('dialog[open] [data-equipment-test]')
  await settle()
  const [draftTest] = await calls('testDraft')
  assert.deepEqual(draftTest[1], {
    provider_id: 'delonghi.ecam',
    config: { host: 'coffee.local', api_key: API_KEY, cup: 'mug', auto_off: false },
    equipment_id: null,
    clear_secrets: [],
  })
  assert.match(await text('dialog[open] [data-equipment-test-result]'), /Connected/)

  await page.click('dialog[open] [data-equipment-save]')
  await settle()
  const [created] = await calls('create')
  assert.deepEqual(created[1], {
    provider_id: 'delonghi.ecam',
    name: 'Eletta',
    notes: null,
    config: { host: 'coffee.local', api_key: API_KEY, cup: 'mug', auto_off: false },
  })
  assert.equal(await page.locator('dialog[open]').count(), 0, 'the wizard closed')
  assert.equal(await card('Eletta').count(), 1)
  assert.match(await text('.ik-equipment-card__meta'), /DeLonghi ECAM \(ESPHome\) · coffee machine/)
  assert.equal(await text('.ik-equipment-status'), 'unknown')
  assert.deepEqual(await page.locator('.ik-equipment-card__chip').allTextContents(), ['Brew', 'Live data'])
  const where = await page.evaluate(secret => {
    const html = document.body.innerHTML
    const at = html.indexOf(secret)
    return at < 0 ? null : html.slice(Math.max(0, at - 300), at + 40)
  }, API_KEY)
  assert.equal(where, null, `the secret is in the page: ${where}`)
})

test('the card follows the status stream', { skip }, async () => {
  const streams = await page.evaluate(() => window.fixture.openStreams())
  assert.equal(streams.status, 1, 'one status stream')
  assert.equal((await calls('streamStatus')).length, 1, 'the one opened with the page: a create does not reopen it')
  const id = await page.getAttribute('.ik-equipment-card', 'data-equipment-id')
  await page.evaluate(id => window.fixture.pushStatus([
    { id, state: { status: 'brewing', health: 'ok', detail: 'Cappuccino', metrics: {}, facts: {}, updated_at: null, stale: false } },
  ]), id)
  await settle()
  assert.equal(await text('.ik-equipment-status'), 'brewing')
  assert.match(await page.getAttribute('.ik-equipment-status', 'class'), /ik-equipment-status--success/)
  assert.equal(await text('.ik-equipment-card__notice'), 'Cappuccino')
  await page.evaluate(id => window.fixture.pushStatus([
    { id, state: { status: 'online', health: 'ok', detail: 'Water tank empty', metrics: {}, facts: {}, updated_at: null, stale: true } },
  ]), id)
  await settle()
  assert.equal(await text('.ik-equipment-status'), 'online · stale')
  assert.match(await page.getAttribute('.ik-equipment-status', 'class'), /ik-equipment-status--warning/)
})

test('equipment added or deleted elsewhere appears or goes with the next status frame', { skip }, async () => {
  const unknown = { status: 'unknown', health: 'unknown', detail: null, metrics: {}, facts: {}, updated_at: null, stale: false }
  const mine = await page.getAttribute('.ik-equipment-card', 'data-equipment-id')
  const ready = { ...unknown, status: 'ready', health: 'ok' }
  const other = await page.evaluate(ready => window.fixture.addElsewhere('Office machine', ready), ready)
  await page.evaluate(items => window.fixture.pushStatus(items), [{ id: mine, state: unknown }, { id: other, state: ready }])
  await settle()
  assert.equal(await card('Office machine').count(), 1)
  assert.equal(await text(`.ik-equipment-card[data-equipment-id="${other}"] .ik-equipment-status`), 'ready')

  await page.evaluate(id => window.fixture.removeElsewhere(id), other)
  await page.evaluate(items => window.fixture.pushStatus(items), [{ id: mine, state: unknown }])
  await settle()
  assert.equal(await card('Office machine').count(), 0)
  assert.equal(await card('Eletta').count(), 1)
})

test('configuring keeps a stored secret the form leaves empty', { skip }, async () => {
  await card('Eletta').getByRole('button', { name: 'Configure' }).click()
  await settle()
  assert.equal(await text('dialog[open] .ik-modal__title'), 'Configure Eletta')
  const key = page.locator(`${field('api_key')} input`)
  assert.equal(await key.inputValue(), '', 'the stored secret is never put back into the form')
  assert.match(await key.getAttribute('placeholder'), /Stored — leave empty to keep it/)
  assert.match(await text(`${field('api_key')} .ik-field__label`), /stored/)
  assert.equal(await page.locator(`${field('host')} input`).inputValue(), 'coffee.local')
  // A required secret cannot be removed: no switch for it.
  assert.equal(await page.locator('dialog[open] [data-equipment-clear="api_key"]').count(), 0)

  // Test with the stored key: the form sends none, and names the equipment.
  await page.click('dialog[open] [data-equipment-test]')
  await settle()
  const draftTest = (await calls('testDraft')).at(-1)
  assert.equal('api_key' in draftTest[1].config, false)
  assert.equal(draftTest[1].equipment_id, 'eq-1')

  await page.fill(`${field('host')} input`, 'kitchen.local')
  await page.click('dialog[open] [data-equipment-save]')
  await settle()
  const [updated] = await calls('update')
  assert.deepEqual(updated[2], {
    name: 'Eletta',
    notes: null,
    config: { host: 'kitchen.local', port: 6053, cup: 'mug', auto_off: false },
    clear_secrets: [],
  })
  assert.deepEqual(await page.evaluate(() => window.fixture.secrets['eq-1']), { api_key: 'k3y-0451-secret' })
})

test('the server’s refusal lands on its field and the wizard stays open', { skip }, async () => {
  await card('Eletta').getByRole('button', { name: 'Configure' }).click()
  await settle()
  await page.fill(`${field('host')} input`, 'refuse.example')
  await page.click('dialog[open] [data-equipment-save]')
  await settle()
  assert.match(await text(field('host')), /No device answers at this address/)
  assert.equal(await page.locator('dialog[open] .ik-equipment-wizard__notice--error').count(), 0, 'the summary is not repeated over the field')
  assert.equal(await page.locator('dialog[open]').count(), 1)
  // Leaving with the change asks first.
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.locator('dialog.ik-confirm[open]').count(), 1)
  await page.locator('dialog.ik-confirm[open]').getByRole('button', { name: 'Discard' }).click()
  await settle()
  assert.equal(await page.locator('dialog[open]').count(), 0)
})

test('an optional stored secret is removed only with its switch', { skip }, async () => {
  await page.click('[data-equipment-add]')
  await settle()
  await page.click('dialog[open] .ik-equipment-choice[data-provider-id="kingsmith"]')
  await settle()
  assert.equal(await page.locator('dialog[open] [data-equipment-test]').count(), 0, 'a provider that cannot test has no Test button')
  await page.fill(`${field('name')} input`, 'Treadmill')
  await page.fill(`${field('address')} input`, '57:4C:4D:38:1B:DA')
  await page.fill(`${field('unlock_key')} input`, 'abc123')
  await page.click('dialog[open] [data-equipment-save]')
  await settle()
  assert.deepEqual(await page.evaluate(() => window.fixture.secrets['eq-2']), { unlock_key: 'abc123' })

  await card('Treadmill').getByRole('button', { name: 'Configure' }).click()
  await settle()
  await page.locator('dialog[open] [data-equipment-clear="unlock_key"] input[role="switch"]').check()
  assert.equal(await page.locator(`${field('unlock_key')} input`).isDisabled(), true)
  await page.click('dialog[open] [data-equipment-save]')
  await settle()
  const updated = (await calls('update')).at(-1)
  assert.deepEqual(updated[2].clear_secrets, ['unlock_key'])
  assert.equal('unlock_key' in updated[2].config, false)
  assert.deepEqual(await page.evaluate(() => window.fixture.secrets['eq-2']), {})
})

test('diagnostics: the snapshot, then the stream’s new events on top', { skip }, async () => {
  await card('Eletta').getByRole('button', { name: 'View Eletta diagnostics' }).click()
  await settle()
  assert.equal(await text('dialog[open] .ik-modal__title'), 'Eletta diagnostics')
  assert.equal(await text('dialog[open] [data-equipment-stream]'), 'Live updates')
  const [diagnosticsStream] = (await calls('streamDiagnostics')).slice(-1)
  assert.deepEqual(diagnosticsStream, ['streamDiagnostics', 'eq-1', 'e-2'], 'the stream resumes after the snapshot’s newest event')
  assert.deepEqual(await page.locator('dialog[open] .ik-equipment-diagnostics__event p').allTextContents(), ['State ready', 'Connected'])
  const pairs = selector => page.evaluate(selector => [...document.querySelectorAll(selector)]
    .map(item => [...item.children].map(child => child.textContent.trim()).join(' ')), selector)
  assert.deepEqual(await pairs('dialog[open] .ik-equipment-diagnostics__metric'), ['Progress 40', 'Water ml 120'])
  assert.ok((await pairs('dialog[open] .ik-equipment-diagnostics__facts > div')).includes('Firmware 1.1.0'), 'the facts the device reported')

  await page.evaluate(() => window.fixture.pushDiagnostics({
    equipment_id: 'eq-1', name: 'Eletta', provider_id: 'delonghi.ecam', provider_label: 'DeLonghi ECAM (ESPHome)',
    state: { status: 'brewing', health: 'ok', detail: null, metrics: { progress: 70 }, facts: {}, updated_at: new Date().toISOString(), stale: false },
    freshness: { state: 'live', last_update_at: new Date().toISOString(), age_seconds: 0, stale_after_seconds: 60 },
    events: [{ id: 'e-3', at: new Date().toISOString(), kind: 'frame', summary: 'Brewing', level: 'info', direction: 'in', data: null, raw_hex: null }],
    latest_event_id: 'e-3',
  }))
  await settle()
  assert.equal(await text('dialog[open] [data-equipment-diagnostics-state]'), 'Brewing')
  assert.deepEqual(await page.locator('dialog[open] .ik-equipment-diagnostics__event p').allTextContents(), ['Brewing', 'State ready', 'Connected'])

  // A stream the server ended says why; Reconnect opens it again and the alert goes.
  await page.evaluate(() => window.fixture.endDiagnostics('Live updates stopped: sign in again to resume them'))
  await settle()
  assert.match(await text('dialog[open] [role="alert"]'), /sign in again/)
  await page.locator('dialog[open]').getByRole('button', { name: 'Reconnect' }).click()
  await settle()
  assert.equal(await page.locator('dialog[open] [role="alert"]').count(), 0)
  assert.equal(await text('dialog[open] [data-equipment-stream]'), 'Live updates')
  assert.equal((await page.evaluate(() => window.fixture.openStreams())).diagnostics, 1)

  await page.locator('dialog[open]').getByRole('button', { name: 'Clear view' }).click()
  await settle()
  assert.match(await text('dialog[open] .ik-equipment-diagnostics__section:last-of-type .ik-equipment-diagnostics__empty'), /View cleared/)

  await page.click('dialog[open] [data-equipment-test]')
  await settle()
  assert.deepEqual((await calls('test')).at(-1), ['test', 'eq-1'])
  assert.match(await text('dialog[open] .ik-equipment-diagnostics__notice--ok'), /Connected, firmware 1\.4/)

  await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).last().click()
  await settle()
  assert.equal((await page.evaluate(() => window.fixture.openStreams())).diagnostics, 0, 'closing stops the stream')
})

test('deleting asks first, then the card goes', { skip }, async () => {
  await card('Treadmill').getByRole('button', { name: 'Delete' }).click()
  await settle()
  assert.equal(await text('dialog.ik-confirm[open] .ik-confirm__title'), 'Delete Treadmill?')
  await page.locator('dialog.ik-confirm[open]').getByRole('button', { name: 'Delete' }).click()
  await settle()
  assert.deepEqual((await calls('remove')).at(-1), ['remove', 'eq-2'])
  assert.equal(await card('Treadmill').count(), 0)
  assert.equal(await card('Eletta').count(), 1)
})

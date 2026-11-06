import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The Equipment page with an application's hooks (fixtures/v2-equipment-hooks.mjs),
// as fitnessinator3000 uses them: a provider that cannot be chosen until a
// gateway exists says why, a device without settings is "Add"ed, the
// application's own control sits before the provider's settings and keeps
// Save disabled until its value is there, a gateway has no diagnostics, and a
// person who may not change secrets never sees a secret field.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-equipment-hooks.mjs')
})
after(closeBrowser)

const settle = () => page.waitForTimeout(300)
const choice = id => page.locator(`dialog[open] [data-provider-id="${id}"]`)
const calls = kind => page.evaluate(kind => window.fixture.calls.filter(call => call[0] === kind), kind)
const save = () => page.locator('dialog[open] [data-equipment-save]')

async function openWizard() {
  await page.locator('.ik-equipment-empty button, [data-equipment-add]').first().click()
  await settle()
}

async function closeWizard() {
  await page.keyboard.press('Escape')
  await settle()
  if (await page.locator('dialog[open]').count()) {
    await page.locator('dialog[open] button', { hasText: 'Discard' }).click()
    await settle()
  }
}

test('a provider blocked by the application says why and cannot be chosen', { skip }, async () => {
  await settle()
  await openWizard()
  assert.equal(await choice('treadmill').isDisabled(), true)
  assert.match(await choice('treadmill').textContent(), /Add gateway first/)
  assert.doesNotMatch(await choice('treadmill').textContent(), /Configure/)
  await choice('treadmill').click({ force: true })
  await settle()
  assert.equal(await choice('gateway').isVisible(), true, 'still choosing')
  assert.match(await choice('manual').textContent(), /Add\s*→/)
  assert.match(await choice('gateway').textContent(), /Configure\s*→/)
})

test('once a gateway exists, the application’s control comes first and holds Save until it is filled', { skip }, async () => {
  await choice('gateway').click()
  await settle()
  await page.fill('dialog[open] [data-equipment-field="name"] input', 'Hall proxy')
  await page.fill('dialog[open] [data-equipment-field="host"] input', '10.0.0.2')
  await save().click()
  await settle()
  assert.equal((await calls('create')).length, 1)

  await openWizard()
  assert.equal(await choice('treadmill').isDisabled(), false)
  await choice('treadmill').click()
  await settle()
  const order = await page.evaluate(() => {
    const form = document.querySelector('dialog[open]')
    const address = form.querySelector('[data-app-address]')
    const key = form.querySelector('[data-equipment-field="unlock_key"]')
    return Boolean(address.compareDocumentPosition(key) & Node.DOCUMENT_POSITION_FOLLOWING)
  })
  assert.equal(order, true, 'the application’s control is before the provider’s settings')
  await page.fill('dialog[open] [data-equipment-field="name"] input', 'Walking pad')
  assert.equal(await save().isDisabled(), true)
  assert.equal(await page.locator('dialog[open] [data-app-problem]').textContent(), 'Choose a device')
  await page.fill('dialog[open] [data-app-address] input', '57:4C:4D:38:1B:DA')
  await settle()
  assert.equal(await save().isDisabled(), false)
  await save().click()
  await settle()
  const [, created] = (await calls('create'))[1]
  assert.equal(created.provider_id, 'treadmill')
  assert.equal(created.config.address, '57:4C:4D:38:1B:DA')
})

test('a gateway card has no diagnostics action; a device keeps it', { skip }, async () => {
  const gateway = page.locator('.ik-equipment-card', { hasText: 'Hall proxy' })
  const pad = page.locator('.ik-equipment-card', { hasText: 'Walking pad' })
  assert.equal(await gateway.getByRole('button', { name: /diagnostics/ }).count(), 0)
  assert.equal(await gateway.getByRole('button', { name: 'Configure' }).count(), 1)
  assert.equal(await pad.getByRole('button', { name: 'View Walking pad diagnostics' }).count(), 1)
})

test('a person who may not change secrets sees no secret field and no secret note', { skip }, async () => {
  await page.evaluate(() => window.fixture.setSecrets(false))
  await settle()
  await openWizard()
  await choice('gateway').click()
  await settle()
  assert.equal(await page.locator('dialog[open] [data-equipment-field="noise_psk"]').count(), 0)
  assert.equal(await page.locator('dialog[open] [data-equipment-field="host"]').count(), 1)
  assert.doesNotMatch(await page.locator('dialog[open] .ik-equipment-wizard__note').textContent(), /Secrets stay/)
  await closeWizard()
  await page.evaluate(() => window.fixture.setSecrets(true))
  await settle()
  await openWizard()
  await choice('gateway').click()
  await settle()
  assert.equal(await page.locator('dialog[open] [data-equipment-field="noise_psk"]').count(), 1)
  await closeWizard()
})

test('with secrets hidden, a provider that needs a secret cannot be chosen and says why', { skip }, async () => {
  await page.evaluate(() => { window.fixture.requirePsk(); window.fixture.setSecrets(false) })
  await settle()
  await openWizard()
  assert.equal(await choice('gateway').isDisabled(), true)
  assert.match(await choice('gateway').textContent(), /Needs a secret you cannot set/)
  assert.equal(await choice('manual').isDisabled(), false)
  await closeWizard()
  await page.evaluate(() => window.fixture.setSecrets(true))
  await settle()
  await openWizard()
  assert.equal(await choice('gateway').isDisabled(), false)
  await closeWizard()
})

test('with secrets hidden, a required secret that is not stored is named above the buttons', { skip }, async () => {
  // The PSK is required since the test before; Hall proxy has none stored.
  await page.evaluate(() => window.fixture.setSecrets(false))
  await settle()
  await page.locator('.ik-equipment-card', { hasText: 'Hall proxy' }).getByRole('button', { name: 'Configure' }).click()
  await settle()
  assert.equal(await page.locator('dialog[open] [data-equipment-field="noise_psk"]').count(), 0)
  await save().click()
  await settle()
  assert.equal(await page.locator('dialog[open] [role="alert"]').textContent(), 'Noise PSK: Required')
  assert.equal((await calls('update')).length, 0)
  await closeWizard()
  await page.evaluate(() => window.fixture.setSecrets(true))
  await settle()
})

test('a single provider that is blocked shows its reason instead of opening its form', { skip }, async () => {
  const single = await openPage('../fixtures/v2-equipment-hooks-single.mjs')
  try {
    await single.waitForTimeout(300)
    await single.locator('.ik-equipment-empty button').first().click()
    await single.waitForTimeout(300)
    const only = single.locator('dialog[open] [data-provider-id="treadmill"]')
    assert.equal(await only.isDisabled(), true)
    assert.match(await only.textContent(), /Add gateway first/)
    assert.equal(await single.locator('dialog[open] [data-equipment-save]').count(), 0)
  } finally {
    await single.close()
  }
})

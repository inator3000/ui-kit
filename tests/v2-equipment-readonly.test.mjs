import assert from './support/assert.mjs'
import test, { after, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The Equipment page of someone who may only look (a workspace's viewer): it
// shows the equipment and its diagnostics and offers nothing the server would
// refuse. And what the page says when a request fails, and when an untouched
// Configure is closed (fixtures/v2-equipment-readonly.mjs).
let page
// A page of its own for each test: a toast outlives the page that showed it.
beforeEach(async () => {
  if (skip) return
  await page?.close()
  page = await openPage('../fixtures/v2-equipment-readonly.mjs')
})
after(closeBrowser)

const settle = () => page.waitForTimeout(300)
const open = async (options) => {
  await page.evaluate(options => window.fixture.open(options), options)
  await settle()
}
const button = name => page.getByRole('button', { name, exact: true })

test('who may change equipment gets every action', { skip }, async () => {
  await open({})
  for (const name of ['Add equipment', 'Test connection', 'Configure', 'Delete']) {
    assert.equal(await button(name).count(), 1, name)
  }
})

test('who may only look sees the state and the diagnostics, and no action', { skip }, async () => {
  await open({ readonly: true })
  assert.equal(await page.locator('.ik-equipment-status').count(), 1)
  for (const name of ['Add equipment', 'Test connection', 'Configure', 'Delete']) {
    assert.equal(await button(name).count(), 0, name)
  }
  await button('View Walking pad diagnostics').click()
  await settle()
  const dialog = page.locator('dialog[open]')
  assert.match(await dialog.textContent(), /Current device state/)
  assert.equal(await dialog.getByRole('button', { name: 'Test connection' }).count(), 0)
  await page.keyboard.press('Escape')
  await settle()
  // Nor does an application's own Add button get the form open.
  await page.evaluate(() => window.fixture.openWizard())
  await settle()
  assert.equal(await dialog.count(), 0)
})

test('an empty page does not ask someone who may only look to add anything', { skip }, async () => {
  await open({ readonly: true, empty: true })
  assert.equal(await page.getByRole('heading', { name: 'No equipment yet' }).count(), 1)
  assert.equal(await button('Add equipment').count(), 0)
  assert.doesNotMatch(await page.locator('.ik-equipment-empty').textContent(), /Connect|Add a device/)
})

test('equipment that cannot be loaded says why in plain words', { skip }, async () => {
  const alert = page.locator('.ik-equipment-page__error')
  await open({ failing: 'network' })
  assert.match(await alert.textContent(), /Check the connection and try again/)
  assert.doesNotMatch(await alert.textContent(), /Failed to fetch/)
  await open({ failing: 'broken' })
  assert.match(await alert.textContent(), /temporarily unavailable/)
  assert.doesNotMatch(await alert.textContent(), /relation/)
  await open({ failing: 'proxy' })
  assert.match(await alert.textContent(), /temporarily unavailable/)
  assert.doesNotMatch(await alert.textContent(), /nginx/)
})

const said = async () => page.evaluate(() => document.body.innerText)
const UNREACHED = /Check the connection and try again/
const ways = {
  "a card's Test connection": () => button('Test connection').click(),
  Delete: async () => {
    await button('Delete').click()
    await settle()
    await page.locator('dialog.ik-confirm[open]').getByRole('button', { name: 'Delete' }).click()
  },
  "the form's Save": async () => {
    await button('Configure').click()
    await settle()
    await page.locator('dialog[open] [data-equipment-save]').click()
  },
  "the form's Test connection": async () => {
    await button('Configure').click()
    await settle()
    await page.locator('dialog[open] [data-equipment-test]').click()
  },
  'the diagnostics': () => button('View Walking pad diagnostics').click(),
}
for (const [name, act] of Object.entries(ways)) {
  test(`a request that never reached the server says so: ${name}`, { skip }, async () => {
    await open({})
    await page.evaluate(() => window.fixture.fail('network'))
    await act()
    await settle()
    assert.match(await said(), UNREACHED)
    assert.doesNotMatch(await said(), /Failed to fetch/)
  })
}

test("the diagnostics' Refresh live state says so too", { skip }, async () => {
  await open({ readonly: true })
  await button('View Walking pad diagnostics').click()
  await settle()
  await page.evaluate(() => window.fixture.fail('network'))
  await page.locator('dialog[open]').getByRole('button', { name: 'Refresh live state' }).click()
  await settle()
  assert.match(await said(), UNREACHED)
  assert.doesNotMatch(await said(), /Failed to fetch/)
})

test("the diagnostics' Test connection says so too", { skip }, async () => {
  await open({})
  await button('View Walking pad diagnostics').click()
  await settle()
  await page.evaluate(() => window.fixture.fail('network'))
  await page.locator('dialog[open] [data-equipment-test]').click()
  await settle()
  assert.match(await said(), UNREACHED)
  assert.doesNotMatch(await said(), /Failed to fetch/)
})

test('a connection test the device refused keeps the reason', { skip }, async () => {
  await open({})
  await page.evaluate(() => window.fixture.fail('bridge'))
  await button('Test connection').click()
  await settle()
  assert.equal(await page.getByText('The bridge is offline').count(), 1)
})

test('Configure closed untouched asks nothing; changed, it asks', { skip }, async () => {
  await open({})
  await button('Configure').click()
  await settle()
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.locator('dialog[open]').count(), 0, 'closed without a question')
  await button('Configure').click()
  await settle()
  await page.locator('dialog[open] [data-equipment-field="name"] input').fill('Pad')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.locator('dialog.ik-confirm[open]').count(), 1)
})

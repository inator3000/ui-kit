import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The Equipment page of someone who may only look (a workspace's viewer): it
// shows the equipment and its diagnostics and offers nothing the server would
// refuse. And what the page says when a request fails, and when an untouched
// Configure is closed (fixtures/v2-equipment-readonly.mjs).
let page
before(async () => {
  if (skip) return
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

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// A settings link names a setting, not only its page:
// `/settings/general#default-search` (`settingsLink`, a SettingsRow's
// `anchor`) opens Settings on that page, waits for the field to be drawn
// (a page that loads first draws it later), scrolls it into the pane, marks
// it a moment and focuses its control, on a desktop and on a phone. The
// search finds a setting by its name and lists it under its section, a link
// to the field; Enter on a search that only a setting matches opens it.
after(closeBrowser)

const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }
const FIXTURE = '../fixtures/v2-settings-deeplink-page.mjs'

async function open(path, viewport = DESKTOP) {
  const page = await openRoutedPage(FIXTURE, path, { viewport })
  await page.evaluate(() => window.ready)
  return page
}

// Where the field is once the link has done its work (or a few seconds pass).
const field = (page, id) => page.waitForFunction((id) => {
  const input = document.getElementById(id)
  return input && document.activeElement === input
}, id, { timeout: 5000 }).then(() => page.evaluate((id) => {
  const input = document.getElementById(id)
  const row = input.closest('[data-settings-anchor]')
  const box = row.getBoundingClientRect()
  return {
    path: location.pathname,
    hash: location.hash,
    focused: document.activeElement?.id ?? null,
    anchor: row.dataset.settingsAnchor,
    flashed: row.classList.contains('ik-settings-anchor--flash'),
    inView: box.top >= 0 && box.bottom <= window.innerHeight,
  }
}, id))

test('desktop: a link to a setting opens its page, scrolled to it, marked and focused, once the page has drawn it', { skip }, async () => {
  const page = await open('/settings/general#default-search')
  const at = await field(page, 'default-search')
  assert.deepEqual(at, { path: '/settings/general', hash: '#default-search', focused: 'default-search', anchor: 'default-search', flashed: true, inView: true })
  // The mark is for a moment.
  await page.waitForFunction(() => !document.querySelector('.ik-settings-anchor--flash'), null, { timeout: 4000 })
  await page.close()
})

test('desktop: following a setting link from another section, and a group anchor without a control', { skip }, async () => {
  const page = await open('/settings/account')
  await page.evaluate(() => window.router.push('/settings/general#currency'))
  const at = await field(page, 'currency')
  assert.equal(at.focused, 'currency')
  assert.equal(at.flashed, true)
  // A group has no control of its own to focus: the group itself takes it.
  await page.evaluate(() => window.router.push('/settings/general#danger'))
  await page.waitForFunction(() => document.activeElement?.dataset?.settingsAnchor === 'danger', null, { timeout: 5000 })
  await page.close()
})

test('desktop: the search lists a setting under its section, a link to it; Enter opens a setting only it matches', { skip }, async () => {
  const page = await open('/settings/account')
  const search = page.locator('.ik-settings-dialog__search input')
  await search.fill('default search')
  const link = page.locator('.ik-settings-dialog__row--anchor')
  assert.deepEqual(await link.evaluateAll(all => all.map(one => [one.textContent.trim(), one.getAttribute('href')])), [['Default search', '/settings/general#default-search']])
  assert.deepEqual(await page.locator('.ik-settings-dialog__aside [data-section]:not([data-anchor])').evaluateAll(all => all.map(one => one.dataset.section)), ['general'], 'its section is listed, the others are not')
  await link.click()
  assert.equal((await field(page, 'default-search')).focused, 'default-search')
  // A search only a setting matches (its keyword): Enter opens that setting.
  await page.goto('https://kit.test/settings/account')
  await page.evaluate(() => window.ready)
  await page.locator('.ik-settings-dialog__search input').fill('query')
  await page.locator('.ik-settings-dialog__search input').press('Enter')
  assert.equal((await field(page, 'default-search')).hash, '#default-search')
  // Without a query no setting is listed.
  await page.locator('.ik-settings-dialog__search input').fill('')
  assert.equal(await page.locator('.ik-settings-dialog__row--anchor').count(), 0)
  await page.close()
})

test('phone: a link to a setting opens the sheet on its page, scrolled to it and focused', { skip }, async () => {
  const page = await open('/settings/general#default-search', PHONE)
  const at = await field(page, 'default-search')
  assert.equal(at.focused, 'default-search')
  assert.equal(at.inView, true)
  assert.equal(at.flashed, true)
  await page.close()
})

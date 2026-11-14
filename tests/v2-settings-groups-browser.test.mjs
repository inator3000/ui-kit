import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The SettingsDialog's nav in groups (Account, Workspace with its switcher,
// Instance only when the application lists its sections), an application's
// own page in the group it names, the kit's pages behind one flat URL each
// and the old URLs replaced by theirs.
after(closeBrowser)

const FIXTURE = '../fixtures/v2-settings-groups-page.mjs'
const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }

async function open(path, viewport = DESKTOP) {
  const page = await openRoutedPage(FIXTURE, path, { viewport })
  await page.evaluate(() => window.ready)
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 320)))
  return page
}

const nav = page => page.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-settings-dialog__group')].map(group => ({
  label: group.querySelector('.ik-settings-dialog__group-label')?.textContent.trim() ?? '',
  switcher: group.querySelector('.ik-settings-dialog__switcher .ik-button__label')?.textContent.trim() ?? null,
  rows: [...group.querySelectorAll('.ik-settings-dialog__row')].map(row => row.textContent.trim()),
})))

for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  test(`${name}: the nav is in groups, the Workspace one with its switcher; Instance only while its sections are listed`, { skip }, async () => {
    const page = await open(viewport === PHONE ? '/settings' : '/settings/account', viewport)
    const admin = await nav(page)
    await page.evaluate(() => { window.state.admin = false })
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
    const member = await nav(page)
    await page.close()

    assert.deepEqual(admin, [
      { label: 'Account', switcher: null, rows: ['Account', 'API tokens'] },
      { label: 'Workspace', switcher: 'Home', rows: ['General', 'Members', 'Devices'] },
      { label: 'Instance', switcher: null, rows: ['Users', 'Registration'] },
    ])
    assert.deepEqual(member.map(group => group.label), ['Account', 'Workspace'], 'no Instance heading without its sections')
  })
}

test('desktop: an application\'s own section is a page of its group, at its own URL', { skip }, async () => {
  const page = await open('/settings/account')
  await page.click('.ik-settings-dialog__row[data-section="devices"]')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)))
  const shown = await page.evaluate(() => ({ path: location.pathname, text: document.getElementById('devices')?.textContent, current: document.querySelector('dialog[open] [aria-current="page"]')?.textContent.trim() }))
  await page.close()
  assert.deepEqual(shown, { path: '/settings/devices', text: 'The workspace’s devices.', current: 'Devices' })
})

test('desktop: the switcher picks a workspace; the one in use is checked', { skip }, async () => {
  const page = await open('/settings/general')
  await page.click('.ik-settings-dialog__switcher .ik-action-menu__trigger')
  await page.waitForSelector('[role="menuitemradio"]')
  const rows = await page.$$eval('.ik-settings-dialog__switcher [role^="menuitem"]', items => items.map(item => [item.textContent.trim(), item.getAttribute('aria-checked')]))
  await page.click('.ik-settings-dialog__switcher [role="menuitemradio"]:has-text("Office")')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)))
  const after = await page.evaluate(() => ({ selected: [...window.state.selected], label: document.querySelector('.ik-settings-dialog__switcher .ik-button__label').textContent.trim() }))
  await page.close()
  assert.deepEqual(rows.map(([text, checked]) => [text.replace(/^[A-Z]{2}/, ''), checked]), [['Home', 'true'], ['Office', 'false'], ['New workspace', null]])
  assert.deepEqual(after, { selected: ['office'], label: 'Office' })
})

test('the old URLs: /settings/admin opens Users, /settings/workspaces/office opens General on Office', { skip }, async () => {
  const page = await open('/settings/admin')
  const admin = await page.evaluate(() => ({ path: location.pathname, current: document.querySelector('dialog[open] [aria-current="page"]')?.textContent.trim() }))
  await page.close()
  const other = await open('/settings/workspaces/office')
  const workspaces = await other.evaluate(() => ({ path: location.pathname, current: document.querySelector('dialog[open] [aria-current="page"]')?.textContent.trim(), selected: [...window.state.selected] }))
  await other.close()
  assert.deepEqual(admin, { path: '/settings/users', current: 'Users' })
  assert.deepEqual(workspaces, { path: '/settings/general', current: 'General', selected: ['office'] })
})

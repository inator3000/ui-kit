import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, until } from './support/browser.mjs'

// Misaka's items 21 and 23: moving to another workspace (the account menu,
// a new one, an accepted invite, a deleted one) happens in place: no page
// reload, the page and Settings' screen mount again and show the new
// workspace's data, a component watching `useWorkspaceScope()` hears of it, and
// an open dialog stays the same dialog. A workspace invite's link
// is a JoinWorkspaceDialog over the page: "Join Office as editor?" with
// Decline and Accept, or for an invite that cannot be used the reason and
// a single Close.
after(closeBrowser)

const entry = '../fixtures/v2-workspace-switch-page.mjs'
const text = (page, selector) => page.evaluate(s => document.querySelector(s)?.textContent.trim() ?? null, selector)

async function chooseInMenu(page, name) {
  await page.click('.ik-app--desktop button[aria-haspopup="menu"]')
  await page.waitForSelector('.ik-app-account__menu:popover-open')
  await page.locator('[role="menuitemradio"]', { hasText: name }).click()
}

test('a workspace chosen in the account menu: the page mounts again in it, no reload', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  assert.equal(await text(page, '#page-workspace'), 'Home')
  assert.equal(await page.evaluate(() => window.state.pageMounts), 1)
  await chooseInMenu(page, 'Office')
  assert.equal(await until(page, () => document.querySelector('#page-workspace')?.textContent, 'Office'), 'Office')
  assert.equal(await page.evaluate(() => window.state.pageMounts), 2, 'the page mounted once more')
  assert.equal(await page.evaluate(() => window.loaded), 'once', 'the document was not reloaded')
  assert.deepEqual(await page.evaluate(() => [...window.state.loads]), ['office'], 'a component watching the scope heard of it')
  await page.close()
})

test('the same workspace again, or none changing, mounts nothing anew', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  await page.evaluate(() => { window.state.active = 'home' })
  await page.evaluate(() => window.router.push('/things'))
  await until(page, () => location.pathname, '/things')
  await page.waitForTimeout(100)
  // `/` and `/things` are one component: RouterView keeps it.
  assert.equal(await page.evaluate(() => window.state.pageMounts), 1)
  assert.deepEqual(await page.evaluate(() => [...window.state.loads]), [])
  await page.close()
})

for (const [width, height] of [[1280, 720], [390, 844]]) test(`with Settings open (${width}px) the screen mounts again in the new workspace and the dialog stays`, { skip }, async () => {
  const page = await openRoutedPage(entry, '/settings/general', { viewport: { width, height } })
  await page.waitForSelector('#screen-workspace')
  assert.equal(await text(page, '#screen-workspace'), 'Home')
  const dialog = await page.evaluateHandle(() => document.querySelector('dialog[open]'))
  const mounts = await page.evaluate(() => window.state.screenMounts)
  await page.evaluate(() => { window.state.active = 'office' })
  assert.equal(await until(page, () => document.querySelector('#screen-workspace')?.textContent, 'Office'), 'Office')
  assert.ok(await page.evaluate(() => window.state.screenMounts) > mounts, 'the screen mounted again')
  assert.equal(await page.evaluate(d => d.isConnected && d.open, dialog), true, 'the same dialog is still open')
  assert.equal(await text(page, '#page-workspace'), 'Office', 'and the page under it too')
  await page.close()
})

test('an invite link: "Join Office as editor?" over the page; Accept joins, closes it and switches in place', { skip }, async () => {
  const page = await openRoutedPage(entry, '/join/good')
  await page.waitForSelector('dialog[open]')
  assert.equal(await text(page, 'dialog[open] h2, dialog[open] [id$="-title"]'), 'Join Office as editor?')
  assert.match(await text(page, 'dialog[open] .ik-join-workspace__text'), /^rei invited you to Office\./)
  assert.deepEqual(await page.locator('dialog[open] .ik-modal-footer button').allTextContents().then(all => all.map(one => one.trim())), ['Decline', 'Accept'])
  assert.equal(await text(page, '#page-workspace'), 'Home', 'the page is under it')
  await page.locator('dialog[open] .ik-modal-footer button', { hasText: 'Accept' }).click()
  assert.equal(await until(page, () => document.querySelector('#page-workspace')?.textContent, 'Office'), 'Office')
  assert.equal(await until(page, () => location.pathname, '/'), '/')
  assert.equal(await until(page, () => document.querySelector('dialog[open]') === null, true), true, 'the dialog closed')
  assert.equal(await until(page, () => document.querySelector('.ik-toast')?.textContent.includes('Joined Office') ?? false, true), true, 'a toast says so')
  assert.equal(await page.evaluate(() => window.loaded), 'once', 'no reload')
  assert.equal(await page.evaluate(() => window.state.accepted), 1)
  await page.close()
})

test('Decline closes it and joins nothing', { skip }, async () => {
  const page = await openRoutedPage(entry, '/join/good')
  await page.waitForSelector('dialog[open]')
  await page.locator('dialog[open] .ik-modal-footer button', { hasText: 'Decline' }).click()
  assert.equal(await until(page, () => location.pathname, '/'), '/')
  assert.equal(await page.evaluate(() => [window.state.declined, window.state.accepted, window.state.active].join()), '1,0,home')
  await page.close()
})

test('an invite expired, revoked or used says so with a single Close', { skip }, async () => {
  const page = await openRoutedPage(entry, '/join/gone')
  await page.waitForSelector('dialog[open]')
  assert.equal(await text(page, 'dialog[open] h2, dialog[open] [id$="-title"]'), 'This invite can’t be used')
  assert.match(await text(page, 'dialog[open] .ik-join-workspace__text'), /expired, was revoked or has been used/)
  assert.deepEqual(await page.locator('dialog[open] .ik-modal-footer button').allTextContents().then(all => all.map(one => one.trim())), ['Close'])
  await page.locator('dialog[open] .ik-modal-footer button', { hasText: 'Close' }).click()
  assert.equal(await until(page, () => location.pathname, '/'), '/')
  assert.equal(await page.evaluate(() => window.state.accepted), 0)
  await page.close()
})

test('an invite to a workspace the user is in already offers to open it', { skip }, async () => {
  const page = await openRoutedPage(entry, '/join/member')
  await page.waitForSelector('dialog[open]')
  assert.equal(await text(page, 'dialog[open] h2, dialog[open] [id$="-title"]'), 'Already in Home')
  assert.deepEqual(await page.locator('dialog[open] .ik-modal-footer button').allTextContents().then(all => all.map(one => one.trim())), ['Close', 'Open Home'])
  await page.locator('dialog[open] .ik-modal-footer button', { hasText: 'Open Home' }).click()
  assert.equal(await until(page, () => window.state.opened, 1), 1, 'Open is `open`')
  assert.equal(await page.evaluate(() => window.state.accepted), 0, 'not `accept`: there is nothing to join')
  await page.close()
})

test('Settings going out as the workspace changes keeps its screen; opened again it is in the new one', { skip }, async () => {
  const page = await openRoutedPage(entry, '/settings/general')
  await page.waitForSelector('#screen-workspace')
  // Deleting a workspace from its General: Settings closes, then the app moves.
  const during = await page.evaluate(async () => {
    await window.router.push('/')
    window.state.active = 'office'
    await new Promise(requestAnimationFrame)
    return document.querySelector('#screen-workspace')?.textContent ?? 'gone'
  })
  assert.ok(['Home', 'gone'].includes(during), `the closing dialog is not redrawn in Office (${during})`)
  assert.equal(await until(page, () => document.querySelector('#page-workspace')?.textContent, 'Office'), 'Office')
  await page.evaluate(() => window.router.push('/settings/general'))
  assert.equal(await until(page, () => document.querySelector('dialog[open] #screen-workspace')?.textContent, 'Office'), 'Office')
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The main menu of every application on AppScaffold (familyinator audit
// 2026-10-22, C-P2-4): its entries were naive-ui DIVs, so the keyboard never
// reached them and a Ctrl or middle click could not open a page in a new tab.
// A route entry is now a link: Tab reaches it, Enter opens it in the
// application, a Ctrl or middle click opens it beside it, and the page the
// menu shows as selected is `aria-current`. On the desktop and in the phone's
// drawer alike.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/app-menu-page.mjs')
})
after(closeBrowser)

async function reset(width = 1280) {
  await page.setViewportSize({ width, height: 800 })
  await page.evaluate(async () => {
    window.location.hash = '#/'
    await new Promise(resolve => setTimeout(resolve, 50))
    window.state.selected = []
    window.state.followed = null
  })
  await page.waitForTimeout(100)
}

const state = () => page.evaluate(() => ({ route: window.state.route, selected: [...window.state.selected] }))
/** Whether the browser followed the last click on a menu link itself (a page load in an app). */
const followed = () => page.evaluate(() => window.state.followed)
const focused = () => page.evaluate(() => {
  const element = document.activeElement
  return element ? `${element.tagName.toLowerCase()}:${element.textContent.trim()}` : ''
})

/** Press Tab until `label`'s entry has the focus; fails after `limit` presses. */
async function tabTo(tag, label, limit = 20) {
  for (let press = 0; press < limit; press += 1) {
    if (await focused() === `${tag}:${label}`) return
    await page.keyboard.press('Tab')
  }
  assert.fail(`Tab never reached ${tag} ${label} (last: ${await focused()})`)
}

/** The pages a click opened beside this one, after it settles. */
async function opened(click) {
  const pages = []
  const listener = (next) => { pages.push(next) }
  page.context().on('page', listener)
  await click()
  await page.waitForTimeout(400)
  page.context().off('page', listener)
  const urls = pages.map(next => next.url())
  await Promise.all(pages.map(next => next.close()))
  await page.bringToFront()
  return urls
}

test('Tab reaches a menu entry, Enter opens its page, and that entry becomes the current page', { skip }, async () => {
  await reset()
  await page.locator('body').focus()
  await tabTo('a', 'People')
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement.closest('.n-menu-item-content'), '::before').outlineStyle)
  assert.equal(ring, 'solid', 'the focused entry shows a focus ring')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  assert.deepEqual(await state(), { route: '/people', selected: ['/people'] })
  assert.equal(await followed(), false)
  const current = await page.evaluate(() => [...document.querySelectorAll('a[aria-current="page"]')].map(link => link.textContent.trim()))
  assert.deepEqual(current, ['People'])
})

test('menu entries are links to their routes; Sign out is a button the keyboard reaches', { skip }, async () => {
  await reset()
  const links = await page.evaluate(() => [...document.querySelectorAll('.n-menu a')].map(link => [link.textContent.trim(), link.getAttribute('href')]))
  assert.deepEqual(links, [['Dashboard', '#/'], ['People', '#/people'], ['Places', '#/places'], ['Settings', '#/settings']])
  await page.locator('body').focus()
  await tabTo('button', 'Sign out', 30)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(100)
  assert.deepEqual((await state()).selected, ['__logout'])
})

test('a plain click anywhere on an entry, its icon included, opens the page in the application', { skip }, async () => {
  await reset()
  const icon = await page.locator('.n-menu-item-content:has(a[href="#/settings"]) .n-menu-item-content__icon').boundingBox()
  const tabs = await opened(() => page.mouse.click(icon.x + icon.width / 2, icon.y + icon.height / 2))
  assert.deepEqual(tabs, [], 'no new tab')
  assert.deepEqual(await state(), { route: '/settings', selected: ['/settings'] })
  assert.equal(await followed(), false, 'the application navigates, the browser does not load the link')
})

test('an Alt click on an entry opens the page in the application, as before', { skip }, async () => {
  await reset()
  const tabs = await opened(() => page.click('.n-menu-item-content:has(a[href="#/places"])', { modifiers: ['Alt'] }))
  assert.deepEqual(tabs, [])
  assert.deepEqual(await state(), { route: '/places', selected: ['/places'] })
  assert.equal(await followed(), false)
})

for (const [kind, options] of [
  ['a Ctrl click', { modifiers: ['Control'] }],
  ['a middle click', { button: 'middle' }],
]) {
  test(`${kind} on an entry opens its page in a new tab and leaves the application alone`, { skip }, async () => {
    await reset()
    const tabs = await opened(() => page.click('.n-menu-item-content:has(a[href="#/places"])', options))
    assert.equal(tabs.length, 1, 'one new tab')
    assert.match(tabs[0], /#\/places$/)
    assert.deepEqual(await state(), { route: '/', selected: [] })
    assert.equal(await followed(), true, 'the browser opens the link')
  })
}

test('in the phone drawer, Tab reaches the entries and Enter opens the page and closes the drawer', { skip }, async () => {
  await reset(390)
  await page.click('button[aria-label="Open menu"]')
  await page.waitForTimeout(400)
  await tabTo('a', 'Places')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  assert.deepEqual(await state(), { route: '/places', selected: ['/places'] })
  const drawerOpen = await page.evaluate(() => Boolean(document.querySelector('.n-drawer a[href="#/places"]')?.checkVisibility()))
  assert.equal(drawerOpen, false, 'the drawer closed')
})

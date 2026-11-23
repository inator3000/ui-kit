import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// A pull inside a kit sheet never refreshes the page: not the pane's own
// pull to refresh (Settings is drawn inside the pane), not the browser's.
// While any sheet is open the page does not overscroll; the sheets'
// scrollers contain their own; the handles and the Settings bar take the
// touch whole, and a drag on the bar cancels its moves.
after(closeBrowser)

const FIXTURE = '../fixtures/v2-settings-dialog-page.mjs'
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' }
const settle = page => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 320)))

async function open(path) {
  const page = await openRoutedPage(FIXTURE, path, phone)
  await page.evaluate(() => window.ready)
  return page
}

const pageOverscroll = page => page.evaluate(() => [getComputedStyle(document.documentElement).overscrollBehaviorY, getComputedStyle(document.body).overscrollBehaviorY])

// A finger down at (x, from), moved to `to` in steps; `during` reads the page before it lifts.
async function drag(page, x, from, to, during) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] })
  for (let step = 1; step <= 10; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from + ((to - from) * step) / 10 }] })
  }
  const seen = during ? await during() : undefined
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  return seen
}

const pull = page => page.evaluate(() => {
  const content = document.querySelector('.ik-pull-refresh__content')
  return new DOMMatrix(getComputedStyle(content).transform).m42
})

test('a pull down in the Settings sheet does not pull the page under it to refresh', { skip }, async () => {
  const page = await open('/things?ptr')
  // The pane's own pull works on the page itself (let go short of a refresh).
  assert.ok(await drag(page, 195, 200, 270, () => pull(page)) > 40, 'the page pulls')
  await settle(page)
  await page.evaluate(() => window.router.push('/settings'))
  await settle(page)
  for (const where of ['index', 'section']) {
    if (where === 'section') {
      await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
      await settle(page)
    }
    assert.equal(await drag(page, 195, 300, 600, () => pull(page)), 0, `the ${where}'s body`)
    await settle(page)
    assert.equal(await page.evaluate(() => document.querySelector('dialog.ik-settings-dialog').open), true)
  }
  await page.close()
})

test('while a sheet is open the page does not overscroll; closed, the page\'s own value is back', { skip }, async () => {
  const page = await open('/things?tabs')
  assert.deepEqual(await pageOverscroll(page), ['auto', 'auto'])
  await page.click('.ik-app-tabs button[aria-haspopup="dialog"]')
  await page.waitForSelector('dialog.ik-app-sheet.ik-app-sheet--open')
  assert.deepEqual(await pageOverscroll(page), ['none', 'none'], 'More')
  await page.locator('dialog.ik-app-sheet[open]').getByRole('button', { name: 'Settings', exact: true }).click()
  await settle(page)
  assert.deepEqual(await pageOverscroll(page), ['none', 'none'], 'Settings, More closed under it')
  await page.click('.ik-settings-dialog__bar .ik-settings-dialog__close')
  await settle(page)
  assert.deepEqual(await pageOverscroll(page), ['auto', 'auto'], 'none open')
  await page.close()
})

test('the sheets\' scrollers contain their overscroll; the grip and the Settings bar take the touch whole', { skip }, async () => {
  const page = await open('/things?tabs')
  await page.click('.ik-app-tabs button[aria-haspopup="dialog"]')
  await page.waitForSelector('dialog.ik-app-sheet.ik-app-sheet--open')
  const more = await page.evaluate(() => ({
    panel: getComputedStyle(document.querySelector('.ik-app-sheet__panel')).overscrollBehaviorY,
    grip: getComputedStyle(document.querySelector('.ik-app-sheet__grip')).touchAction,
  }))
  assert.deepEqual(more, { panel: 'contain', grip: 'none' })
  await page.keyboard.press('Escape')
  await settle(page)
  await page.evaluate(() => window.router.push('/settings/workspaces'))
  await settle(page)
  const settings = await page.evaluate(() => ({
    body: getComputedStyle(document.querySelector('.ik-settings-dialog__body')).overscrollBehaviorY,
    bar: getComputedStyle(document.querySelector('.ik-settings-dialog__bar')).touchAction,
  }))
  assert.deepEqual(settings, { body: 'contain', bar: 'none' })
  await page.close()
})

test('a drag on the Settings bar cancels its touch moves: the page under it neither scrolls nor refreshes', { skip }, async () => {
  // No pull to refresh of the pane's: the moves are the sheet's own to cancel.
  const page = await open('/things')
  await page.evaluate(() => window.router.push('/settings/workspaces'))
  await settle(page)
  await page.evaluate(() => {
    window.moves = []
    window.addEventListener('touchmove', event => window.moves.push(event.defaultPrevented), { passive: true })
  })
  const bar = await page.locator('.ik-settings-dialog__bar-title').boundingBox()
  // Less than the swipe that closes it: the sheet comes back.
  const offset = await drag(page, 195, bar.y + 4, bar.y + 50, () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.ik-settings-dialog__panel')).transform).m42))
  assert.ok(offset > 20, `the sheet followed the finger (${offset})`)
  const moves = await page.evaluate(() => window.moves)
  assert.ok(moves.length > 0 && moves.slice(1).every(Boolean), `the moves were cancelled (${moves})`)
  await settle(page)
  assert.equal(await page.evaluate(() => document.querySelector('dialog.ik-settings-dialog').open), true)
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 AppScaffold's public branch (a shared page, the auth pages, a
// signed-out visitor) has no frame, but the kit's body still neither scrolls
// nor grows past the window (base.css). A public page taller than the window
// scrolls by a finger on a phone and by the wheel on a desktop, down to its
// last row, and nothing on it is wider than the window. A row that is wider
// (a long link, a wide table) is clipped by the pane, which a sideways swipe
// or wheel does not move. Measured in Chromium.
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const NARROW = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }
const DESKTOP = { viewport: { width: 1280, height: 800 } }
const pages = {}
before(async () => {
  if (skip) return
  for (const [name, options] of Object.entries({ phone: PHONE, narrow: NARROW, desktop: DESKTOP })) {
    pages[name] = await openPage('../fixtures/v2-app-scaffold-page.mjs', options)
    // An application's page is laid out at the device's width (its index.html says so).
    await pages[name].evaluate(() => document.head.insertAdjacentHTML('beforeend', '<meta name="viewport" content="width=device-width, initial-scale=1">'))
    await pages[name].evaluate(() => window.ready)
  }
})
after(closeBrowser)

const top = page => page.evaluate(() => Math.round(document.querySelector('#page').getBoundingClientRect().top))
const lastRowShown = page => page.evaluate(() => {
  const rows = document.querySelectorAll('#page p')
  return Math.round(rows[rows.length - 1].getBoundingClientRect().bottom) <= innerHeight
})
const widest = page => page.evaluate(() => {
  let right = document.documentElement.scrollWidth
  for (const element of document.querySelectorAll('body *')) right = Math.max(right, Math.floor(element.getBoundingClientRect().right))
  return right
})

/** A finger dragged from (x, y) by (dx, dy) in ten steps, as a phone reports it. */
async function drag(page, x, y, dx, dy) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 10; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * step / 10, y: y + dy * step / 10 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

async function swipe(page, name, distance) {
  if (name === 'desktop') {
    await page.mouse.move(640, 400)
    await page.mouse.wheel(0, distance)
  } else {
    await drag(page, 180, 650, 0, -Math.min(distance, 500))
  }
  await page.waitForTimeout(300)
}

for (const name of ['phone', 'narrow', 'desktop']) {
  for (const [branch, props] of [['a public page', { publicPage: true }], ['a signed-out visitor', { authenticated: false }]]) {
    test(`${name}: ${branch} taller than the window scrolls to its last row`, { skip }, async () => {
      const page = pages[name]
      await page.evaluate(props => window.show({ ...props, rows: 60 }), props)
      const before = await top(page)
      await swipe(page, name, 400)
      const moved = before - (await top(page))
      assert.ok(moved >= 200, `the page moved up ${moved}px under a 400px ${name === 'desktop' ? 'wheel' : 'swipe'}`)
      for (let i = 0; i < 20 && !(await lastRowShown(page)); i += 1) await swipe(page, name, 3000)
      assert.ok(await lastRowShown(page), 'the last row comes into view')
    })
  }

  test(`${name}: nothing on a public page is wider than the window, and a sideways swipe moves nothing`, { skip }, async () => {
    const page = pages[name]
    await page.evaluate(() => window.show({ publicPage: true, rows: 60 }))
    const width = page.viewportSize().width
    assert.ok(await widest(page) <= width, `widest ${await widest(page)}px in a ${width}px window`)
    if (name === 'desktop') return
    await drag(page, 300, 400, -200, 0)
    await page.waitForTimeout(300)
    const left = await page.evaluate(() => Math.round(document.querySelector('#page').getBoundingClientRect().left))
    const shift = await page.evaluate(() => visualViewport.offsetLeft + scrollX)
    assert.equal(shift, 0)
    assert.ok(left >= 0, `the page's left edge at ${left}px`)
  })

  test(`${name}: a row wider than the window is clipped, and a sideways ${name === 'desktop' ? 'wheel' : 'swipe'} moves nothing`, { skip }, async () => {
    const page = pages[name]
    await page.evaluate(() => window.show({ publicPage: true, rows: 60, wide: true }))
    const width = page.viewportSize().width
    const row = await page.evaluate(() => Math.round(document.querySelector('#page p').getBoundingClientRect().width))
    assert.ok(row >= 2 * width - 1, `the first row is ${row}px in a ${width}px window`)
    const place = () => page.evaluate(() => ({
      left: Math.round(document.querySelector('#page').getBoundingClientRect().left),
      pane: document.querySelector('.ik-app-public').scrollLeft,
      window: visualViewport.offsetLeft + scrollX,
    }))
    const before = await place()
    assert.equal(before.pane, 0)
    if (name === 'desktop') {
      await page.mouse.move(640, 400)
      await page.mouse.wheel(400, 0)
    } else {
      await drag(page, 300, 400, -200, 0)
    }
    await page.waitForTimeout(300)
    assert.deepEqual(await place(), { left: before.left, pane: 0, window: 0 })
  })
}

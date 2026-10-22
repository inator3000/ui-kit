import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A photo the viewer pages to opens fitted: 100 %, centred, whatever happened
// to it or to the photo before (familyinator, Misaka 18985: zoom one photo
// to 140 %, page on, and on the way round a photo came back at 250 %). A
// user who pages by clicking an arrow quickly gets double-clicks from the
// browser, and a double-click (or a double-tap) zooms only when both presses
// were on the same photo. Real input in Chromium: the browser decides what
// is a double-click.
let pages
before(async () => {
  if (skip) return
  pages = {
    desktop: await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 1280, height: 800 } }),
    phone: await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true }),
  }
})
after(closeBrowser)

const SHAPES = [[1200, 1600], [1600, 1200], [1600, 1200], [1200, 1600]]

/** The counter, the percent and the photo's real scale and offset in its frame. */
function state(page) {
  return page.evaluate(() => {
    const image = document.querySelector('.inator-photo-viewer__image')
    const frame = document.querySelector('.inator-photo-viewer__fit').getBoundingClientRect()
    const box = image.getBoundingClientRect()
    return {
      counter: document.querySelector('.inator-photo-viewer__counter').textContent.trim(),
      percent: document.querySelector('.inator-photo-viewer__percent')?.textContent.trim() ?? null,
      scale: Math.round((box.width / frame.width) * 100) / 100,
      offset: Math.round(Math.hypot(box.left + box.width / 2 - frame.left - frame.width / 2, box.top + box.height / 2 - frame.top - frame.height / 2)),
    }
  })
}

async function settled(page) {
  await page.evaluate(() => window.waitForPhoto())
  // A double-click arrives after its second click: give it its frame.
  await page.waitForTimeout(150)
}

async function assertFitted(page, counter) {
  await settled(page)
  const now = await state(page)
  assert.deepEqual(now, { counter, percent: now.percent === null ? null : '100 %', scale: 1, offset: 0 }, `${counter} opens fitted`)
  if (page === pages.desktop) assert.equal(now.percent, '100 %', `${counter} says 100 %`)
}

const next = '.inator-photo-viewer [aria-label="Next photo"]'

test('a photo paged to opens at 100 %, however fast the arrow is clicked', { skip }, async () => {
  const page = pages.desktop
  await page.evaluate(shapes => window.show({ shapes, index: 0, originals: true }), SHAPES)

  // A to 140 %: one + step.
  await page.click('.inator-photo-viewer [aria-label="Zoom in"]')
  assert.equal((await state(page)).percent, '140 %')

  // Next: B at 100 %.
  await page.click(next)
  await assertFitted(page, '2 / 4')

  // All the way round, the last two clicks quick (the browser's double-click): A at 100 %.
  await page.click(next)
  await assertFitted(page, '3 / 4')
  await page.click(next, { clickCount: 2 })
  await assertFitted(page, '1 / 4')

  // Round again: the photo after A at 100 %.
  for (const counter of ['2 / 4', '3 / 4', '4 / 4']) {
    await page.click(next)
    await assertFitted(page, counter)
  }
  await page.click(next, { clickCount: 2 })
  await assertFitted(page, '2 / 4')

  // Back, quickly, as well.
  await page.click('.inator-photo-viewer [aria-label="Previous photo"]', { clickCount: 2 })
  await assertFitted(page, '4 / 4')
})

test('a double-click on the photo still zooms in to 250 % and back', { skip }, async () => {
  const page = pages.desktop
  await page.evaluate(shapes => window.show({ shapes, index: 1 }), SHAPES)
  const frame = await page.locator('.inator-photo-viewer__fit').boundingBox()
  const x = frame.x + frame.width / 2
  const y = frame.y + frame.height / 2
  await page.mouse.dblclick(x, y)
  assert.equal((await state(page)).percent, '250 %')
  await page.mouse.dblclick(x, y)
  assert.equal((await state(page)).percent, '100 %')
})

test('a phone: a tap, the arrow, a tap on the next photo is no double-tap', { skip }, async () => {
  const page = pages.phone
  await page.evaluate(shapes => window.show({ shapes, index: 0 }), SHAPES)
  // Every photo decoded once, so paging shows the next at once, as it does on the way round.
  for (const counter of ['2 / 4', '3 / 4', '4 / 4', '1 / 4']) {
    await page.tap(next)
    await settled(page)
    assert.equal((await state(page)).counter, counter)
  }
  const frame = await page.locator('.inator-photo-viewer__fit').boundingBox()
  const x = frame.x + frame.width / 2
  const y = frame.y + frame.height * 0.3
  await page.touchscreen.tap(x, y)
  await page.tap(next)
  await page.touchscreen.tap(x, y)
  await assertFitted(page, '2 / 4')

  // Two taps on one photo still zoom in.
  await page.touchscreen.tap(x, y)
  await page.touchscreen.tap(x, y)
  assert.ok((await state(page)).scale > 2, 'a double-tap zooms in')
})

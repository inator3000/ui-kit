import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The desktop sidebar (its nav and the account block under it) folds and
// unfolds over at most 200ms rather than jumping, and at once for someone
// who asked for less motion. Measured on the v2 AppScaffold of the focus
// fixture.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/focus-modality-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const width = () => page.evaluate(() => document.querySelector('.ik-app__sidebar').getBoundingClientRect().width)

/** Each test starts from the open sidebar, whatever the one before left. */
async function openSidebar() {
  if ((await page.locator('.ik-app__collapse').getAttribute('aria-expanded')) === 'false') {
    await page.locator('.ik-app__collapse').click()
  }
  await page.waitForFunction(() => document.querySelector('.ik-app__sidebar').getBoundingClientRect().width > 150)
  await page.waitForTimeout(300)
  return width()
}

/** The sidebar's width every frame for 400ms after the collapse button is pressed. */
function widthsAfterToggle() {
  return page.evaluate(() => new Promise((resolve) => {
    const sidebar = document.querySelector('.ik-app__sidebar')
    const start = performance.now()
    const seen = []
    document.querySelector('.ik-app__collapse').click()
    const frame = (now) => {
      seen.push([Math.round(now - start), sidebar.getBoundingClientRect().width])
      if (now - start < 400) requestAnimationFrame(frame)
      else resolve(seen)
    }
    requestAnimationFrame(frame)
  }))
}

test('the sidebar folds and unfolds in steps, done within 200ms', { skip }, async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const open = await openSidebar()
  for (const [direction, from, to] of [['folds', open, 64], ['unfolds', 64, open]]) {
    const seen = await widthsAfterToggle()
    const between = seen.filter(([, w]) => w > 64 + 1 && w < open - 1)
    assert.ok(between.length >= 2, `${direction} through widths between: ${JSON.stringify(seen.slice(0, 8))}`)
    const settled = seen.find(([, w]) => Math.abs(w - to) < 0.5)
    assert.ok(settled && settled[0] <= 250, `${direction} to ${to}px by 200ms (+ a frame): ${JSON.stringify(settled)}`)
    assert.notEqual(from, to)
  }
})

test('with reduced motion it folds and unfolds at once', { skip }, async () => {
  const open = await openSidebar()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const to of [64, open]) {
    const seen = await widthsAfterToggle()
    const off = seen.slice(1).filter(([, w]) => Math.abs(w - to) > 0.5)
    assert.deepEqual(off, [], `${to}px from the first frame after the press`)
  }
})

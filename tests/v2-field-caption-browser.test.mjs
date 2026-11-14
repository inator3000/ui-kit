import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage, settled } from './support/browser.mjs'

// A field's caption is as tall with "optional" after the name as without:
// thinginator's maintenance form swaps "Due on · optional" for "Done on"
// when its State goes from Planned to Done, and on Windows at 125% (and at
// 150% browser zoom) Cost, Currency, Cancel and Save jumped by a pixel
// (Misaka). The 11px "optional" took the caption's line-height, and where
// Chromium rounds font metrics to device pixels its line stood 0.2px out of
// the caption's, so the field grew and the dialog re-centred. Layout, the
// kit's fonts and a real fractional screen, so Chromium started at each
// scale; 1.375 and 1.5625 happened to round the same way.
after(closeBrowser)

/** What a change of the date field may not move, in CSS px. */
const boxes = (page) => page.evaluate(() => {
  const box = (selector) => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect()
    return { x, y, width, height }
  }
  return { panel: box('.ik-modal__panel'), cost: box('#cost'), cancel: box('#cancel'), save: box('#save') }
})

for (const scale of [1, 1.25, 1.875]) {
  test(`at ${scale}x the dialog and its footer stay put when "Due on · optional" becomes "Done on"`, { skip }, async () => {
    const page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', {
      entry: '../fixtures/v2-field-caption-page.mjs',
      scale,
    })
    try {
      assert.equal(await page.evaluate(() => devicePixelRatio), scale)
      await page.evaluate(() => document.fonts.ready)
      await settled(page, 50)
      const planned = await boxes(page)
      await page.evaluate(() => { window.fixture.done.value = true })
      await settled(page, 50)
      assert.deepEqual(await boxes(page), planned)
    } finally {
      await page.close()
    }
  })
}

// The root FormField sets its "optional" and hint the same way.
const following = (page) => page.evaluate(() => ['#cost', '#after'].map((selector) => {
  const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect()
  return { x, y, width, height }
}))

for (const scale of [1, 1.25, 1.875]) {
  test(`at ${scale}x the root FormField's "optional" does not move what follows`, { skip }, async () => {
    const page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', {
      entry: '../fixtures/form-field-caption-page.mjs',
      scale,
    })
    try {
      assert.equal(await page.evaluate(() => devicePixelRatio), scale)
      await page.evaluate(() => document.fonts.ready)
      const planned = await following(page)
      await page.evaluate(() => { window.fixture.done.value = true })
      await settled(page, 50)
      assert.deepEqual(await following(page), planned)
    } finally {
      await page.close()
    }
  })
}

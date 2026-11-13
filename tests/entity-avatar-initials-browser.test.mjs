import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'
import { measure } from './support/avatar-ink.mjs'

// An avatar's initials stand in the middle of its frame, in the root's
// EntityAvatar and the v2 one. They were tracked .02em apart, and Chromium
// set that space after the last letter too, so the letters sat left of the
// middle: "KI" in thinginator's rows looked pushed left, and centred once
// the page was zoomed in (Misaka). How far from the exact middle centred
// letters are drawn depends on the letters and on the machine's font
// rendering (hinting moves them by more than the tracking did), so each
// avatar is held to the same letters in the same type centred by the
// browser alone in a box of the same size at the same x: its letters are
// to have as much room on the left, less the right, as those. Text drawn
// in the kit's monospace, so Chromium.
after(closeBrowser)

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length

for (const deviceScaleFactor of [1, 1.25, 1.5, 2]) {
  test(`at a pixel ratio of ${deviceScaleFactor} the initials stand where the browser centres them`, { skip }, async () => {
    const page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', {
      entry: '../fixtures/entity-avatar-initials-page.mjs',
      deviceScaleFactor,
    })
    const cells = await measure(page)
    await page.close()
    for (const kit of ['root', 'v2']) {
      const ours = cells.filter(cell => cell.kit === kit)
      const off = ours.map(cell => Math.round((cell.avatar.diff - cell.centred.diff) * 100) / 100)
      // Rounding to the device's pixels can hide a shift in one avatar or
      // another, not in all of them; with hinting, the other way round.
      assert.ok(Math.abs(mean(off)) <= .1, `${kit}: the letters stand ${mean(off).toFixed(2)} px off on average: ${JSON.stringify(ours.map(({ size, name, shift }, i) => [size, name, shift, off[i]]))}`)
      ours.forEach((cell, i) => {
        assert.ok(Math.abs(off[i]) <= .25, `${kit} ${cell.size}px "${cell.name}" +${cell.shift}: ${JSON.stringify(cell.avatar)} in the avatar, ${JSON.stringify(cell.centred)} centred`)
      })
    }
  })
}

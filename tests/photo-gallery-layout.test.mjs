import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The tiles beside the cover are sized by the card, never by their photos'
// shapes (thinginator, Misaka 17801: a tall portrait grew its tile and the
// row). That is layout, so it runs in Chromium against the built package.
let page
before(async () => {
  if (!skip) page = await openPage('../fixtures/photo-gallery-page.mjs')
})
after(closeBrowser)

const ORDINARY = [1600, 1200]
const TALL = [900, 2100]
const PANORAMA = [2400, 600]

async function measure(viewport, shapes) {
  await page.setViewportSize({ width: viewport, height: 900 })
  return page.evaluate(async (shapes) => {
    // The media query answers the new viewport on the next frames.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await window.show({ shapes })
    const box = element => element.getBoundingClientRect().toJSON()
    return {
      hero: box(document.querySelector('.inator-photo-gallery__hero')),
      tiles: [...document.querySelectorAll('.inator-photo-thumb')].map(box),
    }
  }, shapes)
}

test('beside the cover two tiles share its height whatever their photos\' shapes', { skip }, async () => {
  for (const shapes of [[ORDINARY, ORDINARY, ORDINARY], [ORDINARY, TALL, PANORAMA], [TALL, TALL, TALL, TALL]]) {
    const { hero, tiles } = await measure(1280, shapes)
    assert.equal(tiles.length, 2)
    assert.ok(Math.abs(hero.width / hero.height - 4 / 3) < 0.01, `the cover is 4:3 (${hero.width}×${hero.height})`)
    assert.ok(Math.abs(tiles[0].top - hero.top) < 1 && Math.abs(tiles[1].bottom - hero.bottom) < 1,
      `the strip spans the cover exactly: ${JSON.stringify({ hero, tiles })}`)
    assert.ok(Math.abs(tiles[0].height - tiles[1].height) < 1, 'both tiles are the same height')
  }
})

test('on a phone three 4:3 tiles sit under the cover', { skip }, async () => {
  const { hero, tiles } = await measure(390, [ORDINARY, TALL, PANORAMA, ORDINARY, ORDINARY])
  assert.equal(tiles.length, 3)
  for (const tile of tiles) {
    assert.ok(tile.top >= hero.bottom, 'under the cover')
    assert.ok(Math.abs(tile.width / tile.height - 4 / 3) < 0.02, `4:3 (${tile.width}×${tile.height})`)
  }
  assert.ok(Math.abs(tiles[2].right - hero.right) < 1, 'the row is as wide as the cover')
})

test('two photos sit side by side at the same size', { skip }, async () => {
  const { hero, tiles } = await measure(1280, [ORDINARY, TALL])
  assert.equal(tiles.length, 1)
  assert.ok(Math.abs(tiles[0].width - hero.width) < 1 && Math.abs(tiles[0].height - hero.height) < 1)
})

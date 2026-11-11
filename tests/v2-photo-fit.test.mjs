import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Cut-out product photos (transparent PNGs) in the v2 photo stack and the
// root's gallery: every
// frame shows the whole photo, never cropped (all four corner markers in
// sight), and round the object only the frame's own ground: the card's
// surface in the gallery's cover and tiles, the stage's dark ground in the
// viewer, its filmstrip's thumb the inset surface. No blurred copy of the
// photo behind it, which over a transparent PNG showed as a grey smudge
// round the object. Read off screenshots, so Chromium.
let page
let touch
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-photo-fit-page.mjs', { viewport: { width: 1280, height: 800 } })
  touch = await openPage('../fixtures/v2-photo-fit-page.mjs', { viewport: { width: 390, height: 800 }, hasTouch: true })
})
after(closeBrowser)

const TALL = [800, 1600]
const WIDE = [1600, 600]
const SQUARE = [1000, 1000]

const rgb = (text) => text.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number)

/**
 * Screenshots each element (in from its border) and reads it against its
 * ground: its own background, or with `panel` the viewer panel's under it.
 */
async function inspect(on, selector, ground = 'own') {
  const count = await on.$$eval(selector, nodes => nodes.length)
  const results = []
  for (let place = 0; place < count; place += 1) {
    // In sight first: a screenshot shows only what the viewport does.
    const { box, colour } = await on.$$eval(selector, (nodes, [place, ground]) => {
      const node = nodes[place]
      node.scrollIntoView({ block: 'center' })
      return {
        box: node.getBoundingClientRect().toJSON(),
        colour: getComputedStyle(ground === 'panel' ? node.closest('.ik-photo-viewer__panel') : node).backgroundColor,
      }
    }, [place, ground])
    // In from the border and the 10px radius' corners.
    const inset = 4
    const clip = { x: box.x + inset, y: box.y + inset, width: box.width - inset * 2, height: box.height - inset * 2 }
    const shot = await on.screenshot({ clip })
    results.push(await on.evaluate(([base64, ground]) => window.inspectShot(base64, ground), [shot.toString('base64'), rgb(colour)]))
  }
  return results
}

function assertWhole(results, where) {
  assert.ok(results.length > 0, `${where}: something to look at`)
  results.forEach(({ markers, otherShare }, place) => {
    assert.ok(markers.every(count => count > 4), `${where} #${place + 1}: all four corners of the photo are in sight, not cropped (${markers})`)
    assert.ok(otherShare < 0.06, `${where} #${place + 1}: only the object, the markers and the frame's ground, no smudge (${(otherShare * 100).toFixed(1)}% other)`)
  })
}

test('desktop gallery: the cover and the tiles beside it show the whole cut-out on the card\'s surface', { skip }, async () => {
  await page.evaluate((shapes) => window.gallery(shapes), [SQUARE, TALL, WIDE])
  assertWhole(await inspect(page, '#gallery .ik-photo-gallery__hero'), 'the cover')
  assertWhole(await inspect(page, '#gallery .ik-photo-thumb'), 'a tile')
})

test('phone gallery: the three small 4:3 tiles under the cover are not cropped either', { skip }, async () => {
  await touch.evaluate((shapes) => window.gallery(shapes), [WIDE, TALL, WIDE, SQUARE])
  assertWhole(await inspect(touch, '#gallery .ik-photo-gallery__hero'), 'the cover')
  assertWhole(await inspect(touch, '#gallery .ik-photo-thumb'), 'a phone tile')
})

test('the root gallery the same: its cover and tiles whole on their surface, on a desktop and a phone', { skip }, async () => {
  await page.evaluate((shapes) => window.gallery(shapes), [SQUARE, TALL, WIDE])
  assertWhole(await inspect(page, '#root-gallery .inator-photo-gallery__hero'), 'the root cover')
  assertWhole(await inspect(page, '#root-gallery .inator-photo-thumb'), 'a root tile')
  await touch.evaluate((shapes) => window.gallery(shapes), [WIDE, TALL, WIDE, SQUARE])
  assertWhole(await inspect(touch, '#root-gallery .inator-photo-gallery__hero'), 'the root phone cover')
  assertWhole(await inspect(touch, '#root-gallery .inator-photo-thumb'), 'a root phone tile')
})

test('the viewer shows the whole cut-out on the stage\'s dark ground, and its filmstrip thumb whole', { skip }, async () => {
  await page.evaluate((shapes) => window.show(shapes), [SQUARE, TALL, WIDE])
  assertWhole(await inspect(page, '.ik-photo-viewer__fit', 'panel'), 'the stage')
  await page.evaluate(() => window.show([[1600, 1200], [800, 1600], [1600, 1200]], 1))
  assertWhole(await inspect(page, '.ik-photo-viewer__thumb--current'), 'the current filmstrip thumb')
})

test('phone viewer: the stage shows the whole cut-out on its own dark ground', { skip }, async () => {
  await touch.evaluate((shapes) => window.show(shapes), [[1600, 1200]])
  assertWhole(await inspect(touch, '.ik-photo-viewer__stage'), 'the phone stage')
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A tint is a tint of the surface under it. A primary button at rest is the
// brand at 12% over whatever it sits on: on a modal (raised) or on the
// canvas it is that surface tinted, not a card-coloured patch. And the root
// and the v2 ToggleField, the same switch box in a form, paint the same
// fill. What the eye gets is the composite, so it is composited in the page
// with a canvas, as the browser paints it. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/surface-tints-page.mjs')
})
after(closeBrowser)

// What the user sees at `id`: its background painted over the first ancestor
// with an opaque one, and what the brand at 12% over that ancestor would be.
async function paint(id) {
  return page.evaluate((id) => {
    const element = document.querySelector(`#${id}`)
    let under = element.parentElement
    while (under && getComputedStyle(under).backgroundColor.match(/^rgba\(0, 0, 0, 0\)$/)) under = under.parentElement
    const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
    const pixel = (...layers) => {
      context.clearRect(0, 0, 1, 1)
      for (const [colour, alpha = 1] of layers) {
        context.globalAlpha = alpha
        context.fillStyle = colour
        context.fillRect(0, 0, 1, 1)
      }
      context.globalAlpha = 1
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)]
    }
    const surface = getComputedStyle(under).backgroundColor
    const brand = getComputedStyle(element).color
    return {
      surface: pixel([surface]),
      seen: pixel([surface], [getComputedStyle(element).backgroundColor]),
      brandTint: pixel([surface], [brand, 0.12]),
    }
  }, id)
}

const close = (a, b, message) => assert.ok(a.every((value, i) => Math.abs(value - b[i]) <= 1), `${message}: ${a} vs ${b}`)

for (const kind of ['v2', 'root']) {
  test(`a ${kind} primary button is the brand at 12% over the surface it sits on`, { skip }, async () => {
    const card = await paint(`card-${kind}`)
    const raised = await paint(`raised-${kind}`)
    const canvas = await paint(`canvas-${kind}`)
    close(card.seen, card.brandTint, 'on a card')
    close(raised.seen, raised.brandTint, 'on a raised panel (a modal)')
    close(canvas.seen, canvas.brandTint, 'on the canvas')
    assert.notDeepEqual(raised.surface, card.surface, 'the fixture puts them on two different surfaces')
    assert.notDeepEqual(raised.seen, card.seen, 'so the two buttons differ as their surfaces do')
  })
}

test('the root and the v2 ToggleField paint the same box on a card', { skip }, async () => {
  const [root, v2] = await page.evaluate(() => ['.inator-toggle-field', '.ik-toggle-field'].map((selector) => {
    const style = getComputedStyle(document.querySelector(selector))
    return { background: style.backgroundColor, border: style.borderTopColor }
  }))
  assert.equal(root.background, v2.background, 'the same fill')
  assert.equal(root.border, v2.border, 'the same frame')
  assert.notEqual(v2.background, 'rgba(0, 0, 0, 0)', 'a fill, not none')
})

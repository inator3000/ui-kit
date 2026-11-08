import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A floating page action has no surface of its own under it, only whatever
// scrolls past: a card, a photo, a row's text. So it brings one, the raised
// level (what floats over the page), and is the brand at 12% over that, as a
// primary button is over the surface it sits on; disabled, the disabled grey
// at 10% over it. Opaque, so nothing under it shows through. The v2
// PageAction and the root FloatingActionButton alike. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/floating-action-tint-page.mjs', { viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

async function paint(selector) {
  return page.evaluate((selector) => {
    const element = document.querySelector(selector)
    const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
    const pixel = (...layers) => {
      context.clearRect(0, 0, 1, 1)
      for (const [colour, alpha = 1] of layers) {
        context.globalAlpha = alpha
        context.fillStyle = colour
        context.fillRect(0, 0, 1, 1)
      }
      context.globalAlpha = 1
      return [...context.getImageData(0, 0, 1, 1).data]
    }
    const root = getComputedStyle(document.documentElement)
    const raised = root.getPropertyValue('--color-surface-raised').trim()
    const style = getComputedStyle(element)
    return {
      own: pixel([style.backgroundColor]),
      brandTint: pixel([raised], [root.getPropertyValue('--color-brand').trim(), 0.12]),
      disabledTint: pixel([raised], [style.color, 0.1]),
    }
  }, selector)
}

const close = (a, b, message) => assert.ok(a.every((value, i) => Math.abs(value - b[i]) <= 1), `${message}: ${a} vs ${b}`)

for (const [kind, selector] of [['v2 PageAction', '.ik-page-action--floating'], ['root FloatingActionButton', '.ak-floating-action']]) {
  test(`a floating ${kind} is opaque: the brand at 12% over the raised level, the disabled grey when disabled`, { skip }, async () => {
    await page.evaluate(() => window.setDisabled(false))
    await page.waitForTimeout(300)
    let seen = await paint(selector)
    assert.equal(seen.own[3], 255, 'nothing under it shows through')
    close(seen.own, seen.brandTint, 'at rest')

    await page.evaluate(() => window.setDisabled(true))
    // Past the button's .15s colour transition.
    await page.waitForTimeout(300)
    seen = await paint(selector)
    assert.equal(seen.own[3], 255, 'nothing shows through a disabled one either')
    close(seen.own, seen.disabledTint, 'disabled')
  })
}

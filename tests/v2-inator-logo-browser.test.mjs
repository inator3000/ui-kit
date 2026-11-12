import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// The v2 InatorLogo draws the wordmark as the root's did (its own comment
// says so): at every size the prefix, "inator" and the "3000" stand in the
// same boxes, the superscript in the same type on the same line. The v2 one
// set the "3000" in an unrounded 55% (9.9px at 18, where the root's is
// 10px) on a line of 1 instead of the wordmark's 1.1, so it sat smaller and
// about half a pixel higher (Misaka). Layout and the kit's fonts, so
// Chromium.
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', {
    entry: '../fixtures/v2-inator-logo-page.mjs',
  })
  await page.evaluate(async () => {
    document.body.getBoundingClientRect()
    await new Promise(resolve => requestAnimationFrame(resolve))
    await document.fonts.ready
  })
})
after(closeBrowser)

/** Each part's box from the wordmark's top left, and the type it is set in. */
const parts = (page, selector) => page.evaluate((selector) => {
  const root = document.querySelector(selector)
  const origin = root.getBoundingClientRect()
  const [name, inator, sup] = [...root.children].map((part) => {
    const box = part.getBoundingClientRect()
    const style = getComputedStyle(part)
    return {
      box: [box.left - origin.left, box.top - origin.top, box.width, box.height].map(n => Math.round(n * 100) / 100),
      font: `${style.fontWeight} ${style.fontSize}/${style.lineHeight} ${style.fontFamily.split(',')[0]}`,
    }
  })
  return { size: [origin.width, origin.height].map(n => Math.round(n * 100) / 100), name, inator, sup }
}, selector)

for (const size of [12, 14, 16, 18, 20, 22, 24, 28, 30, 32]) {
  test(`at ${size}px the v2 wordmark's parts, the "3000" too, sit as the root's do`, { skip }, async () => {
    const root = await parts(page, `#v1-${size} > .inator-logo`)
    const v2 = await parts(page, `#v2-${size} > .ik-logo`)
    assert.deepEqual(v2.sup, root.sup, 'the "3000"')
    assert.deepEqual(v2, root)
  })
}

test('the sign-in page\'s 22px wordmark is the root\'s 22px one', { skip }, async () => {
  const root = await parts(page, '#v1-22 > .inator-logo')
  assert.deepEqual(await parts(page, '.ik-auth__logo'), root)
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// "esc to close" in a dialog's footer is for a keyboard: core.css hides an
// `inator-keyboard-hint` on a touch screen and keeps it with a mouse.
// moneyinator's and movieinator's v2 dialogs rely on it; the rule lived in
// the root ModalFooter, which 3.0.0 removed. Deprecated by 3.2.0 (v2
// KeyboardHint, v2-keyboard-hint-browser.test.mjs), kept until the next
// major.
after(closeBrowser)

const html = '<!doctype html><link rel="stylesheet" href="core.css"><body><span id="hint" class="inator-keyboard-hint">esc to close</span>'
const shown = page => page.evaluate(() => getComputedStyle(document.getElementById('hint')).display !== 'none')

test('a keyboard hint shows with a mouse', { skip }, async () => {
  const page = await openDistPage(html)
  await page.waitForFunction(() => document.styleSheets.length > 0)
  assert.equal(await shown(page), true)
  await page.close()
})

test('a keyboard hint is hidden on a touch screen', { skip }, async () => {
  const page = await openDistPage(html, { hasTouch: true, isMobile: true })
  await page.waitForFunction(() => document.styleSheets.length > 0)
  assert.equal(await shown(page), false)
  await page.close()
})

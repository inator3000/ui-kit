import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A disabled red primary ("Revoke 0" with nothing picked) must not look
// like one that would revoke: it takes the disabled primary's grey frame,
// fill and text, as any disabled primary does, not the red of a live one.
after(closeBrowser)

test('a disabled danger primary looks as a disabled primary does, not red', { skip }, async () => {
  const page = await openPage('../fixtures/v2-button-disabled-page.mjs')
  const look = id => page.$eval(`#${id}`, (el) => { const s = getComputedStyle(el); return { color: s.color, border: s.borderTopColor, background: s.backgroundColor, opacity: s.opacity } })
  const [primary, danger, live] = [await look('primary'), await look('danger'), await look('live')]
  assert.deepEqual(danger, primary)
  assert.notEqual(danger.color, live.color, 'not the live red')
  await page.close()
})

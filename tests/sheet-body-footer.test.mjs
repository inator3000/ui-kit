import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A ModalFooter left at the end of a sheet's body (instead of in #footer)
// sticks to the bottom of the scrolling body. It must cover the fields that
// scroll under it, so it has the sheet's own colour (#63).
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/sheet-body-footer-page.mjs')
})
after(closeBrowser)

test('at 390 px a ModalFooter in a long sheet body is opaque, in the sheet colour', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.evaluate(() => window.open())
  await page.locator('.inator-modal-card--sheet').waitFor({ state: 'visible' })
  await page.waitForTimeout(450)

  const seen = await page.evaluate(() => {
    const sheet = document.querySelector('.inator-modal-card--sheet')
    const footer = sheet.querySelector('.n-card-content > .inator-modal-footer')
    const box = footer.getBoundingClientRect()
    return {
      footer: getComputedStyle(footer).backgroundColor,
      sheet: getComputedStyle(sheet).backgroundColor,
      // Fields scroll under the footer only when the body is taller than the sheet.
      covers: [...sheet.querySelectorAll('.field')].some((field) => field.getBoundingClientRect().bottom > box.top),
    }
  })

  assert.ok(seen.covers, 'the body scrolls under the footer')
  assert.notEqual(seen.footer, 'rgba(0, 0, 0, 0)', 'the footer is not see-through')
  assert.equal(seen.footer, seen.sheet)
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A sheet's actions sit at the bottom, thumb-sized. They share one row while
// their labels fit; otherwise a label must never be cut off or spill past its
// button or the sheet, so the actions take more rows.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/sheet-footer-page.mjs')
})
after(closeBrowser)

/** Geometry of every footer action, after the sheet has slid in. */
async function actions(width, list) {
  await page.setViewportSize({ width, height: 740 })
  await page.evaluate(() => window.show([]))
  await page.evaluate((items) => window.show(items), list)
  await page.locator('.inator-modal-card--sheet').waitFor({ state: 'visible' })
  await page.waitForTimeout(450)
  return page.evaluate(() =>
    [...document.querySelectorAll('.inator-modal-footer__actions > *')].map((button) => {
      const box = button.getBoundingClientRect()
      const label = button.querySelector('.ak-soft-button__label, .ak-action-button__label') ?? button
      return {
        left: box.left,
        right: box.right,
        top: Math.round(box.top),
        width: Math.round(box.width),
        height: box.height,
        clipped: label.scrollWidth > label.clientWidth + 1 || button.scrollWidth > button.clientWidth + 1,
      }
    }),
  )
}

const long = [{ label: 'Edit' }, { label: 'Move to trash' }, { label: 'Open first file', primary: true }]
const short = [{ label: 'Cancel' }, { label: 'Save', primary: true }]

for (const width of [320, 390]) {
  test(`at ${width} px long actions are shown whole, on more rows when they do not fit`, { skip }, async () => {
    const boxes = await actions(width, long)
    for (const box of boxes) {
      assert.equal(box.clipped, false, 'the whole label is shown')
      assert.ok(box.left >= 0 && box.right <= width, 'the action stays inside the sheet')
      assert.ok(box.height >= 44, 'the action stays thumb-sized')
    }
  })

  test(`at ${width} px short actions share one row`, { skip }, async () => {
    const boxes = await actions(width, short)
    assert.equal(new Set(boxes.map((box) => box.top)).size, 1)
    assert.ok(boxes.every((box) => !box.clipped && box.height >= 44))
  })
}

test('at 320 px one action wider than the sheet stays inside it', { skip }, async () => {
  const boxes = await actions(320, [
    { label: 'Cancel' },
    { label: 'Delete through 12/31/2026, 11:59:59 PM and everything before it' },
  ])
  for (const box of boxes) {
    assert.ok(box.left >= 0 && box.right <= 320, `inside the sheet: ${box.left}…${box.right}`)
    assert.ok(box.height >= 44)
  }
})


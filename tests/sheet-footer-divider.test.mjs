import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The line above a phone sheet's footer separates the actions from the body.
// It has to be seen on the sheet's own background: the general divider
// colour is about 1.02:1 there, which nobody sees (#98). Checked: both
// ModalCard footer placements (#footer, and a ModalFooter left at the end of
// the body), the bottom ResponsiveDrawer and the confirm sheet.
after(closeBrowser)

const MIN_CONTRAST = 1.5

function contrast(foreground, background) {
  const channels = (colour) => colour.match(/[\d.]+/g).map(Number)
  const [r, g, b, alpha = 1] = channels(foreground)
  const [br, bg, bb] = channels(background)
  // A translucent line is seen blended over the sheet.
  const blended = [[r, br], [g, bg], [b, bb]].map(([top, under]) => top * alpha + under * (1 - alpha))
  const luminance = (rgb) => {
    const [lr, lg, lb] = rgb.map((value) => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
  }
  const [high, low] = [luminance(blended), luminance([br, bg, bb])].sort((a, b) => b - a)
  return (high + 0.05) / (low + 0.05)
}

async function divider(page, footerSelector, sheetSelector = '.inator-modal-card--sheet') {
  await page.locator(sheetSelector).waitFor({ state: 'visible' })
  await page.waitForTimeout(450)
  return page.evaluate(([sheetAt, footerAt]) => {
    const sheet = document.querySelector(sheetAt)
    const footer = sheet.querySelector(footerAt)
    const style = getComputedStyle(footer)
    return { width: style.borderTopWidth, line: style.borderTopColor, sheet: getComputedStyle(sheet).backgroundColor }
  }, [sheetSelector, footerSelector])
}

function assertVisible(seen) {
  assert.equal(seen.width, '1px')
  assert.ok(contrast(seen.line, seen.sheet) >= MIN_CONTRAST,
    `${seen.line} on ${seen.sheet} is ${contrast(seen.line, seen.sheet).toFixed(2)}:1`)
}

test('at 390 px the divider above a #footer sheet footer is visible on the sheet', { skip }, async () => {
  const page = await openPage('../fixtures/sheet-footer-page.mjs')
  await page.setViewportSize({ width: 390, height: 740 })
  await page.evaluate(() => window.show([{ label: 'Cancel' }, { label: 'Save', primary: true }]))
  assertVisible(await divider(page, '.n-card__footer'))
})

test('at 390 px the divider above a ModalFooter at the end of a sheet body is visible on the sheet', { skip }, async () => {
  const page = await openPage('../fixtures/sheet-body-footer-page.mjs')
  await page.setViewportSize({ width: 390, height: 740 })
  await page.evaluate(() => window.open())
  assertVisible(await divider(page, '.n-card-content > .inator-modal-footer'))
})

test('at 390 px the divider above a bottom ResponsiveDrawer footer is visible on the sheet', { skip }, async () => {
  const page = await openPage('../fixtures/sheet-dividers-page.mjs')
  await page.setViewportSize({ width: 390, height: 740 })
  await page.evaluate(() => window.drawer())
  assertVisible(await divider(page, '.n-drawer-footer', '.inator-responsive-drawer--bottom'))
})

test('at 390 px the divider above the confirm sheet actions is visible on the sheet', { skip }, async () => {
  const page = await openPage('../fixtures/sheet-dividers-page.mjs')
  await page.setViewportSize({ width: 390, height: 740 })
  await page.evaluate(() => window.confirm())
  assertVisible(await divider(page, '.inator-confirm-dialog__actions', '.inator-confirm-dialog--sheet'))
})

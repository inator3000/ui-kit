import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A select, date picker, dropdown, popselect or tooltip opened inside a
// ModalCard is shown whole and takes the user's click, on a desktop dialog
// and on a phone's bottom sheet, even where it reaches past the dialog's
// edge. The dialog must neither cut it off nor cover it.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/modal-popover-page.mjs')
})
after(closeBrowser)

async function openDialog(width) {
  await page.setViewportSize({ width, height: width < 641 ? 740 : 720 })
  await page.evaluate(() => { window.state.show = false; window.state.marker = null; window.state.date = null })
  await page.waitForTimeout(350)
  await page.evaluate(() => window.open())
  await page.locator('.inator-modal-card').waitFor({ state: 'visible' })
  await page.waitForTimeout(450)
}

/**
 * Points of `selector` (its corners, inset by 3 px, and its centre) that the
 * user cannot see or reach: outside the viewport, or hitting something else.
 */
function hiddenPoints(selector) {
  return page.evaluate((selector) => {
    const element = [...document.querySelectorAll(selector)].at(-1)
    if (!element) return ['missing']
    const box = element.getBoundingClientRect()
    const points = {
      'top left': [box.left + 3, box.top + 3],
      'top right': [box.right - 3, box.top + 3],
      'bottom left': [box.left + 3, box.bottom - 3],
      'bottom right': [box.right - 3, box.bottom - 3],
      centre: [(box.left + box.right) / 2, (box.top + box.bottom) / 2],
    }
    return Object.entries(points).flatMap(([name, [x, y]]) => {
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return [`${name} off-screen`]
      const hit = document.elementFromPoint(x, y)
      return element.contains(hit) ? [] : [`${name} hits ${hit?.className || hit?.tagName}`]
    })
  }, selector)
}

async function settle() {
  await page.waitForTimeout(400)
}

for (const width of [1280, 390]) {
  test(`at ${width} px a filterable select's menu is shown whole and its last option is picked`, { skip }, async () => {
    await openDialog(width)
    await page.click('#marker .n-base-selection')
    await settle()
    assert.deepEqual(await hiddenPoints('.n-base-select-menu'), [])
    await page.evaluate(() => {
      const scroller = document.querySelector('.n-base-select-menu .v-vl, .n-base-select-menu .n-scrollbar-container')
      scroller.scrollTop = scroller.scrollHeight
    })
    await settle()
    const last = page.locator('.n-base-select-option', { hasText: 'Marker 10' })
    assert.deepEqual(await hiddenPoints('.n-base-select-option:last-child'), [])
    await last.click({ timeout: 2000 })
    assert.equal(await page.evaluate(() => window.state.marker), 'm10')
  })

  test(`at ${width} px a date picker's calendar is shown whole and a late-month day is picked`, { skip }, async () => {
    await openDialog(width)
    await page.click('#date .n-input')
    await settle()
    assert.deepEqual(await hiddenPoints('.n-date-panel'), [])
    const day = page.locator('.n-date-panel-date:not(.n-date-panel-date--excluded)', { hasText: /^31$/ })
    await day.click({ timeout: 2000 })
    const picked = await page.evaluate(() => new Date(window.state.date).getDate())
    assert.equal(picked, 31)
  })

  for (const [trigger, popover] of [['#dropdown', '.n-dropdown-menu'], ['#popselect', '.n-popselect-menu'], ['#tooltip', '.n-tooltip']]) {
    test(`at ${width} px the ${popover.slice(3)} of ${trigger.slice(1)} is shown whole above the dialog`, { skip }, async () => {
      await openDialog(width)
      await page.click(trigger)
      await settle()
      assert.deepEqual(await hiddenPoints(popover), [])
    })
  }
}

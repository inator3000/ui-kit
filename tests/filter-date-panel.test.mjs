import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The calendar of a FilterDateRange must be whole wherever the filters open:
// inside the phone's filter sheet it used to be drawn within the sheet and
// cut off at the sheet's top edge, month header and first week included.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/filter-date-page.mjs')
})
after(closeBrowser)

/** Open the filters and the start date's calendar at `viewport`. */
async function openCalendar(viewport) {
  await page.setViewportSize(viewport)
  await page.evaluate(() => Object.assign(window.filterState, { show: false, start: null, end: null }))
  await page.getByRole('button', { name: /^Filters/ }).click()
  await page.getByPlaceholder('Start').click()
  const panel = page.locator('.n-date-panel')
  await panel.waitFor({ state: 'visible' })
  await page.waitForTimeout(400)
  return panel
}

/** Whether every part of the calendar is where a finger can reach it. */
async function wholeOnScreen(panel) {
  return panel.evaluate((element) => {
    const parts = [
      element.querySelector('.n-date-panel-month'),
      ...element.querySelectorAll('.n-date-panel-dates > .n-date-panel-date'),
    ]
    return parts.every((part) => {
      const box = part.getBoundingClientRect()
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return box.top >= 0 && box.bottom <= innerHeight && part.contains(hit)
    })
  })
}

for (const [name, viewport] of [
  ['phone', { width: 390, height: 740 }],
  ['small phone', { width: 320, height: 740 }],
  ['desktop', { width: 1280, height: 720 }],
]) {
  test(`on a ${name} the date calendar opens whole and picks a day without closing the filters`, { skip }, async () => {
    const panel = await openCalendar(viewport)
    assert.equal(await wholeOnScreen(panel), true, 'month header and every day are visible and reachable')
    await panel.locator('.n-date-panel-date:not(.n-date-panel-date--excluded)').filter({ hasText: /^1$/ }).first().click()
    await page.waitForFunction(() => window.filterState.start !== null)
    assert.equal(await page.evaluate(() => window.filterState.show), true, 'the filters stay open')
  })
}

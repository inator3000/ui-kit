import assert from './support/assert.mjs'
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

/** Open the filters and the calendar of the `field` date at `viewport`. */
async function openCalendar(viewport, field) {
  await page.setViewportSize(viewport)
  await page.evaluate(() => Object.assign(window.filterState, { show: false, start: null, end: null }))
  await page.getByRole('button', { name: /^Filters/ }).click()
  await page.getByPlaceholder(field).click()
  // A calendar still fading out from the previous case is not the one just opened.
  const panel = page.locator('.n-date-panel:not([class*="-leave-"])')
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

const viewports = [
  ['phone', { width: 390, height: 740 }],
  ['small phone', { width: 320, height: 740 }],
  ['desktop', { width: 1280, height: 720 }],
]

for (const [name, viewport] of viewports) {
  for (const field of ['Start', 'End']) {
    test(`on a ${name} the ${field} calendar opens whole and picks a day without closing the filters`, { skip }, async () => {
      const panel = await openCalendar(viewport, field)
      assert.equal(await wholeOnScreen(panel), true, 'month header and every day are visible and reachable')
      await panel.locator('.n-date-panel-date:not(.n-date-panel-date--excluded)').filter({ hasText: /^1$/ }).first().click()
      const picked = field === 'Start' ? 'start' : 'end'
      await page.waitForFunction((key) => window.filterState[key] !== null, picked)
      assert.equal(await page.evaluate(() => window.filterState.show), true, 'the filters stay open')
    })
  }
}

for (const [name, viewport] of viewports.slice(0, 2)) {
  test(`on a ${name} paging the calendar keeps focus on the date field, and Escape closes only the calendar`, { skip }, async () => {
    const panel = await openCalendar(viewport, 'Start')
    await panel.locator('.n-date-panel-month__next').click()
    assert.equal(
      await page.evaluate(() => document.activeElement?.getAttribute('placeholder')),
      'Start',
      'focus stays on the date field',
    )
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => window.filterState.show), true, 'the filter sheet stays open')
  })
}

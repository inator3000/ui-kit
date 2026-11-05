import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// In an English browser the kit wrote every time as "3:05 PM" (Health's
// measurement history, Misaka 2026-10-24, ui-kit#129). With the Settings
// card's 24h the open page's kit components switch at once: the
// MeasurementExplorer's history and chart and TimeAgo's tooltip read 15:05.
// RELEASE_SCREENSHOTS=<dir> also saves the card at 390 and 1280 px.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/date-time-format-page.mjs', { locale: 'en-US', timezoneId: 'UTC' })
  await page.waitForSelector('.measurement-history-month, .measurement-event-list, [role="radiogroup"]')
})
after(closeBrowser)

const history = () => page.evaluate(() => document.body.innerText)
const tooltip = async () => {
  await page.hover('#ago span')
  const text = await page.locator('.n-tooltip').last().innerText()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)
  return text.trim()
}

async function choose(group, label) {
  await page.locator(`[role="radiogroup"][aria-label="${group}"] [role="radio"]`, { hasText: label }).first().click()
  await page.waitForTimeout(50)
}

test('a kit page switches from 3:05 PM to 15:05 when 24h is chosen', { skip }, async () => {
  const before = await history()
  assert.match(before, /Oct 24, 2026, 3:05 PM/)
  assert.equal(await tooltip(), '10/24/2026, 3:05:07 PM')

  await choose('Time format', '24h')
  const after = await history()
  assert.match(after, /Oct 24, 2026, 15:05/)
  assert.match(after, /Oct 22, 2026, 00:05/)
  assert.doesNotMatch(after, /\d:\d\d [AP]M/)
  assert.equal(await tooltip(), '10/24/2026, 15:05:07')

  const axis = () => page.evaluate(() => [...document.querySelectorAll('.measurement-axis-label')].map(label => label.textContent.trim()))
  assert.ok((await axis()).includes('Oct 24'), (await axis()).join(' | '))
  await choose('Date format', '.')
  assert.match(await history(), /24\.10\.2026, 15:05/)
  assert.ok((await axis()).includes('24.10.'), (await axis()).join(' | '))
  assert.equal(await tooltip(), '24.10.2026, 15:05:07')
})

test('the Settings card fits a phone and a desktop', { skip }, async () => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const overflow = await page.evaluate(() => {
      const card = document.querySelector('.ak-settings-section')
      const box = card.getBoundingClientRect()
      const outside = [...card.querySelectorAll('[role="radio"]')].filter((option) => {
        const own = option.getBoundingClientRect()
        return own.left < box.left - 0.5 || own.right > box.right + 0.5 || option.scrollWidth > option.clientWidth + 1
      })
      return { page: document.documentElement.scrollWidth - window.innerWidth, cut: outside.map(o => o.textContent.trim()) }
    })
    assert.equal(overflow.page, 0, `${width}: the page scrolls sideways`)
    assert.deepEqual(overflow.cut, [], `${width}: options cut off`)
    if (process.env.RELEASE_SCREENSHOTS) {
      await page.locator('.ak-settings-section').screenshot({ path: `${process.env.RELEASE_SCREENSHOTS}/settings-${width}.png` })
      await page.screenshot({ path: `${process.env.RELEASE_SCREENSHOTS}/page-${width}.png`, fullPage: false })
    }
  }
})

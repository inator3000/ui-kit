import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// A date typed straight through. Chrome's date input takes a year of up to
// six digits (to 275760) unless its `max` says otherwise, so in a
// year-first locale "20271111" typed into an empty DateInput stayed in the
// year ("202711-mm-dd") and never reached the month and day. With no `max`
// of its own the DateInput caps the year at four digits, and the year moves
// on to the month after them. An application's own `max` still decides.
// The kit's other native date fields (the measurement form's date and time,
// the chart's custom range) take a typed date the same way.
// A Chromium in a locale whose date input reads year, month, day, as Misaka's does.
const swedish = { launchLocale: 'sv_SE.UTF-8' }
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-date-input-page.mjs', swedish)
})
after(closeBrowser)

async function typeInto(id, keys) {
  // Focus from outside starts at the first part, the year; a click would land on whichever part is under it.
  await page.focus(`#${id}`)
  await page.keyboard.type(keys)
}

test('DateInput: "20271111" typed into an empty date is 2027-11-11', { skip }, async () => {
  await typeInto('open', '20271111')
  assert.equal(await until(page, () => window.values.open, '2027-11-11'), '2027-11-11')
})

test('DateInput: an application\'s own max still bounds the date', { skip }, async () => {
  assert.equal(await page.getAttribute('#capped', 'max'), '2030-06-30')
  await typeInto('capped', '20290315')
  assert.equal(await until(page, () => window.values.capped, '2029-03-15'), '2029-03-15')
  assert.equal(await page.$eval('#capped', input => input.validity.rangeOverflow), false)
  await page.fill('#capped', '2031-01-01')
  assert.equal(await page.$eval('#capped', input => input.validity.rangeOverflow), true, 'a date past its max is over the range')
})

test('the measurement form\'s date and time: "202711111230" typed straight through is 2027-11-11 12:30', { skip }, async () => {
  const form = await openPage('../fixtures/measurement-event-page.mjs', swedish)
  await form.evaluate(() => window.setShown(true))
  const field = 'input[type="datetime-local"]'
  await form.waitForSelector(field)
  await form.focus(field)
  await form.keyboard.type('202711111230')
  assert.equal(await form.$eval(field, input => input.value), '2027-11-11T12:30')
  await form.close()
})

test('the chart\'s custom range: an end date typed straight through into the emptied end is that date', { skip }, async () => {
  const chart = await openPage('../fixtures/measurement-explorer-page.mjs', swedish)
  await chart.evaluate(() => window.show({}))
  await chart.getByRole('button', { name: 'Custom', exact: true }).click()
  const end = 'input[aria-label="Chart range end date"]'
  // Custom starts from the data's first and last days; the end emptied, as one does to type one's own.
  await chart.$eval(end, input => { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })) })
  await chart.focus(end)
  await chart.keyboard.type('20271111')
  assert.equal(await chart.$eval(end, input => input.value), '2027-11-11')
  await chart.close()
})

test('the chart\'s custom range with nothing measured yet: a start date typed straight through is that date', { skip }, async () => {
  const chart = await openPage('../fixtures/measurement-explorer-page.mjs', swedish)
  // No measurements: Custom opens with both ends empty, so the start has no end to stop at.
  await chart.evaluate(() => window.show({ bare: true, pinned: false }))
  await chart.getByRole('button', { name: 'Custom', exact: true }).click()
  const start = 'input[aria-label="Chart range start date"]'
  await chart.focus(start)
  await chart.keyboard.type('20271111')
  assert.equal(await chart.$eval(start, input => input.value), '2027-11-11')
  await chart.close()
})

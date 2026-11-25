import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// DateCalendar's heading opens bigger steps, as the Windows calendar does: a
// click on "November 2026" shows the twelve months of 2026, a click on
// "2026" the decade's years (with the years either side of it, dimmed). A
// year picked goes back to its months, a month back to its days. The arrows
// step a year over the months and a decade over the years; the keyboard
// moves in each grid, Enter picks and Escape goes back up one level. What
// min–max leaves out is off, and today's month and year are marked as
// today is.
const { DateCalendar, useDateTimePreferences, todayKey } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  const prefs = useDateTimePreferences()
  prefs.date.value = 'auto'
  prefs.timeZone.value = null
  await settle()
  document.body.innerHTML = ''
})

const title = () => document.querySelector('.ik-calendar__title')
const heading = () => document.querySelector('.ik-calendar__head').textContent.trim()
const months = () => [...document.querySelectorAll('[data-month]')]
const years = () => [...document.querySelectorAll('[data-year]')]
const days = () => [...document.querySelectorAll('[data-day]')]
const text = cells => cells.map(cell => cell.textContent.trim())
const tabStop = () => [...document.querySelectorAll('.ik-calendar [tabindex="0"]')].map(cell => cell.dataset.day ?? cell.dataset.month ?? cell.dataset.year)
const press = async (key) => {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  document.activeElement.dispatchEvent(event)
  await settle()
  return event
}
const click = async (element) => {
  element.click()
  await settle()
}
const step = label => click(document.querySelector(`.ik-calendar__step[aria-label="${label}"]`))

test('the heading opens the months, then the years; a year picked shows its months, a month its days', async () => {
  const picked = []
  mounted = mount(DateCalendar, { modelValue: '2026-11-25', onPick: value => picked.push(value) })
  await settle()
  assert.equal(heading(), 'November 2026')
  await click(title())
  assert.equal(days().length, 0, 'the days are gone')
  assert.equal(heading(), '2026')
  assert.deepEqual(text(months()), ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
  assert.equal(months()[10].getAttribute('aria-label'), 'November 2026')
  assert.equal(document.querySelectorAll('.ik-calendar__grid tbody tr').length, 3, 'three rows of four')
  assert.equal(document.activeElement.dataset.month, '2026-11', 'the focus is on the month shown')
  await click(title())
  assert.equal(months().length, 0)
  assert.equal(heading(), '2020–2029')
  assert.deepEqual(text(years()), ['2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'])
  assert.deepEqual(years().filter(cell => cell.classList.contains('ik-calendar__cell--outside')).map(cell => cell.dataset.year), ['2019', '2030'], 'the years either side of the decade are dimmed')
  assert.equal(document.querySelector('.ik-calendar__title'), null, 'the decade is the top level: its heading is not a button')
  await click(years()[4])
  assert.equal(heading(), '2023')
  assert.equal(months().length, 12)
  await click(months()[2])
  assert.equal(heading(), 'March 2023')
  assert.deepEqual(tabStop(), ['2023-03-25'], 'the day of the month stays')
  assert.deepEqual(picked, [], 'choosing a month or a year picks no day')
})

test('the arrows step a year over the months and a decade over the years', async () => {
  mounted = mount(DateCalendar, { modelValue: '2026-11-25' })
  await settle()
  await click(title())
  await step('Next year')
  assert.equal(heading(), '2027')
  await step('Previous year')
  await step('Previous year')
  assert.equal(heading(), '2025')
  await click(title())
  await step('Next decade')
  assert.equal(heading(), '2030–2039')
  await step('Previous decade')
  await step('Previous decade')
  assert.equal(heading(), '2010–2019')
})

test('the keyboard moves in the months and the years, Enter picks, Escape goes back up a level', async () => {
  mounted = mount(DateCalendar, { modelValue: '2026-11-25' })
  await settle()
  const escapes = []
  document.addEventListener('keydown', event => { if (event.key === 'Escape') escapes.push(event) })
  await click(title())
  await press('ArrowRight')
  assert.equal(document.activeElement.dataset.month, '2026-12')
  await press('ArrowUp')
  assert.equal(document.activeElement.dataset.month, '2026-08', 'a row is four months')
  await press('ArrowLeft')
  await press('ArrowDown')
  await press('ArrowDown')
  assert.equal(document.activeElement.dataset.month, '2027-03', 'down from the last row is the next year')
  assert.equal(heading(), '2027')
  await press('Escape')
  assert.equal(heading(), 'March 2027', 'Escape from the months is back at the days')
  assert.equal(escapes.length, 0, 'an Escape that goes back a level does not reach the popup (which closes on it)')
  await click(title())
  await click(title())
  assert.equal(document.activeElement.dataset.year, '2027')
  await press('ArrowLeft')
  await press('ArrowUp')
  assert.equal(document.activeElement.dataset.year, '2022')
  await press('Escape')
  assert.equal(heading(), '2022', 'Escape from the years is back at the months of the year it was on')
  assert.equal(escapes.length, 0)
  await click(title())
  await press('ArrowLeft')
  const enter = await press('Enter')
  assert.equal(enter.defaultPrevented, true)
  assert.equal(heading(), '2021')
  assert.equal(document.activeElement.dataset.month, '2021-03')
  await press('ArrowRight')
  await press(' ')
  assert.equal(heading(), 'April 2021')
  assert.equal(document.activeElement.dataset.day, '2021-04-25')
  await press('Escape')
  assert.equal(escapes.length, 1, 'Escape over the days is left to the popup, which closes')
})

test('months and years outside min–max are off; the arrows and keys stop at them', async () => {
  mounted = mount(DateCalendar, { modelValue: '2026-11-25', min: '2025-03-10', max: '2027-02-01' })
  await settle()
  await click(title())
  await click(title())
  const off = cells => cells.filter(cell => cell.disabled).map(cell => cell.dataset.year ?? cell.dataset.month)
  assert.deepEqual(off(years()), ['2019', '2020', '2021', '2022', '2023', '2024', '2028', '2029', '2030'])
  assert.equal(document.querySelector('.ik-calendar__step[aria-label="Previous decade"]').disabled, true)
  assert.equal(document.querySelector('.ik-calendar__step[aria-label="Next decade"]').disabled, true)
  await press('ArrowLeft')
  await press('ArrowLeft')
  await press('ArrowLeft')
  assert.deepEqual(tabStop(), ['2025'], 'the focus stops at min\'s year')
  await press('Enter')
  assert.equal(heading(), '2025')
  assert.deepEqual(off(months()), ['2025-01', '2025-02'], 'the months before min\'s are off; min\'s own is on')
  assert.equal(document.querySelector('.ik-calendar__step[aria-label="Previous year"]').disabled, true)
  await press('Home')
  await press('ArrowUp')
  assert.deepEqual(tabStop(), ['2025-03'], 'the focus never lands on a month that is off')
  await step('Next year')
  await step('Next year')
  assert.equal(heading(), '2027')
  assert.deepEqual(off(months()), ['2027-03', '2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09', '2027-10', '2027-11', '2027-12'])
  assert.equal(document.querySelector('.ik-calendar__step[aria-label="Next year"]').disabled, true)
  assert.deepEqual(tabStop(), ['2027-02'])
  months()[5].click()
  await settle()
  assert.equal(heading(), '2027', 'a month that is off cannot be picked')
  await click(months()[1])
  assert.equal(heading(), 'February 2027')
  assert.deepEqual(tabStop(), ['2027-02-01'], 'the day is the nearest one that is on')
})

test('today\'s month and today\'s year are marked as today is', async () => {
  const today = todayKey()
  mounted = mount(DateCalendar, { modelValue: '2001-05-05' })
  await settle()
  await click(title())
  // The months of 2001: none of them is now.
  assert.equal(document.querySelector('.ik-calendar [aria-current="date"]'), null)
  await click(title())
  const year = today.slice(0, 4)
  // From the 2000s to this year's decade.
  for (let decade = 200; decade < Math.floor(Number(year) / 10); decade += 1) await step('Next decade')
  const current = years().find(cell => cell.dataset.year === year && !cell.classList.contains('ik-calendar__cell--outside'))
  assert.ok(current, `${year} is in ${heading()}`)
  assert.equal(current.getAttribute('aria-current'), 'date')
  assert.ok(current.classList.contains('ik-calendar__cell--today'))
  await click(current)
  const month = months().find(cell => cell.dataset.month === today.slice(0, 7))
  assert.equal(month.getAttribute('aria-current'), 'date')
  assert.ok(month.classList.contains('ik-calendar__cell--today'))
  assert.equal(document.querySelectorAll('.ik-calendar [aria-current="date"]').length, 1)
})

test('in a date format other than Auto the months are named in English, as the heading is', async () => {
  const prefs = useDateTimePreferences()
  prefs.date.value = 'iso'
  mounted = mount(DateCalendar, { modelValue: '2026-11-25' })
  await settle()
  await click(title())
  assert.equal(months()[0].textContent.trim(), 'Jan')
  assert.equal(months()[10].getAttribute('aria-label'), 'November 2026')
})

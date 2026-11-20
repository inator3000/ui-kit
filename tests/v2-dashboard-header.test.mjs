import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A v2 DashboardHeader greets by the hour, names the login after the
// greeting and dates the day under it; its words are the exported helpers.
const { DashboardHeader, dashboardGreeting, dashboardDateLabel, dashboardIsoWeek } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const at = (hour, minute = 0) => new Date(2026, 9, 24, hour, minute)

test('the greeting by the hour: late night to 5, morning to 12, afternoon to 18, evening to 22', () => {
  assert.equal(dashboardGreeting(at(0)), 'Late night')
  assert.equal(dashboardGreeting(at(4, 59)), 'Late night')
  assert.equal(dashboardGreeting(at(5)), 'Good morning')
  assert.equal(dashboardGreeting(at(11, 59)), 'Good morning')
  assert.equal(dashboardGreeting(at(12)), 'Good afternoon')
  assert.equal(dashboardGreeting(at(17, 59)), 'Good afternoon')
  assert.equal(dashboardGreeting(at(18)), 'Good evening')
  assert.equal(dashboardGreeting(at(21, 59)), 'Good evening')
  assert.equal(dashboardGreeting(at(22)), 'Late night')
  assert.equal(dashboardGreeting(at(23).getTime()), 'Late night', 'a timestamp as well')
})

test('the ISO week: Monday first, week 1 holds January 4th, the days before it belong to the old year\'s last week', () => {
  assert.equal(dashboardIsoWeek(new Date(2026, 0, 1)), 1, 'Thursday 1 January 2026')
  assert.equal(dashboardIsoWeek(new Date(2026, 9, 24)), 43, 'Saturday 24 October 2026')
  assert.equal(dashboardIsoWeek(new Date(2027, 0, 1)), 53, 'Friday 1 January 2027 is still week 53 of 2026')
  assert.equal(dashboardIsoWeek(new Date(2024, 11, 30)), 1, 'Monday 30 December 2024 is week 1 of 2025')
})

test('the date label: the weekday, the long date as the locale orders it, and the week', () => {
  assert.equal(dashboardDateLabel(new Date(2026, 9, 24), 'en-US'), 'Sat, October 24, 2026\u00a0·\u00a0week\u00a043')
  // A narrow header wraps inside the date: the year, the dot, "week" and its
  // number are one unbreakable piece, so "43" is never left alone on a line.
  assert.equal(dashboardDateLabel(new Date(2026, 9, 24), 'en-US').split(' ').at(-1), '2026\u00a0·\u00a0week\u00a043')
  // en-GB puts the day before the month; the exact punctuation is the browser's ICU.
  const british = dashboardDateLabel(new Date(2026, 9, 24), 'en-GB')
  assert.match(british, /^Sat,? 24 October 2026\u00a0·\u00a0week\u00a043$/, british)
  assert.equal(dashboardDateLabel(new Date(2026, 9, 24).getTime()), 'Sat, October 24, 2026\u00a0·\u00a0week\u00a043', 'en-US by default')
})

const title = () => document.querySelector('.ik-page-header__title')
const name = () => document.querySelector('.ik-dashboard-header__name')
const description = () => document.querySelector('.ik-page-header__description')

test('the title is the greeting and the login, the login named in full for a tooltip; the description is today', async () => {
  mounted = mount(DashboardHeader, { username: ' misaka ' })
  await settle()
  const now = new Date()
  assert.equal(title().textContent.replace(/\s+/g, ' ').trim(), `${dashboardGreeting(now)}, misaka`)
  assert.equal(name().textContent, 'misaka', 'trimmed')
  assert.equal(name().getAttribute('title'), 'misaka')
  assert.equal(description().textContent.trim(), dashboardDateLabel(now, 'en-US'))
  assert.ok(description().querySelector('.ik-dashboard-header__date'), 'the date in its own span')
})

test('without a login the greeting stands alone; the locale orders the date', async () => {
  mounted = mount(DashboardHeader, { username: null, locale: 'en-GB' })
  await settle()
  const now = new Date()
  assert.equal(title().textContent.trim(), dashboardGreeting(now))
  assert.equal(name(), null)
  assert.equal(description().textContent.trim(), dashboardDateLabel(now, 'en-GB'))
})

test('the description slot replaces the date; meta and actions pass through to the header', async () => {
  mounted = mount({
    render: () => h(DashboardHeader, { username: 'misaka' }, {
      description: () => h('span', { id: 'own-date' }, 'Saturday'),
      meta: () => h('span', { id: 'chip' }, '3 due'),
      actions: () => h('button', { type: 'button', id: 'add' }, 'Add'),
    }),
  })
  await settle()
  assert.equal(description().textContent.trim(), 'Saturday')
  assert.equal(description().querySelector('.ik-dashboard-header__date'), null, 'the kit\'s date is gone')
  assert.ok(document.querySelector('.ik-page-header__meta #chip'))
  assert.ok(document.querySelector('.ik-page-header__actions #add'))
})

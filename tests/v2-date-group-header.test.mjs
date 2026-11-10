import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 DateGroupHeader between a day's CardRows in one Card (ui-kit#187):
// a band from the card's left edge to its right with the title and count on
// the card's inset, and half a step between the band and the rows on both
// sides, so a day's first and last rows are a step from its header and the
// next, their hover underlays clear of the bands; sticky, it holds at the
// top of the page while its day passes (the bands share the card, so the
// next one comes over it rather than pushing it). Needs a layout engine, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-date-group-page.mjs')
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 800 }
const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)

async function reset(viewport = DESKTOP, state = {}) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (next) => {
    Object.assign(window.fixture, { sticky: false, withHeader: false }, next)
    window.scrollTo(0, 0)
    await window.settle()
  }, state)
}

// Every band, every day's first and last row, the card and the step.
const layout = () => page.evaluate(() => {
  const box = el => el.getBoundingClientRect().toJSON()
  const card = document.querySelector('#history')
  const days = [...card.querySelectorAll('.ik-date-group')].map((band) => {
    const rows = band.nextElementSibling
    const all = [...rows.querySelectorAll('.row')]
    return {
      band: box(band),
      title: box(band.querySelector('.ik-date-group__title')),
      meta: box(band.querySelector('.ik-date-group__meta')),
      titleText: band.querySelector('.ik-date-group__title').textContent,
      metaText: band.querySelector('.ik-date-group__meta').textContent,
      first: box(all[0]),
      last: box(all.at(-1)),
    }
  })
  const style = getComputedStyle(card)
  return {
    card: box(card),
    border: parseFloat(style.borderLeftWidth),
    step: parseFloat(style.getPropertyValue('--ik-card-step')),
    inset: parseFloat(style.getPropertyValue('--ik-card-inset')),
    days,
  }
})

for (const [name, viewport] of [['a desktop', DESKTOP], ['a phone', PHONE]]) {
  test(`on ${name}: each day's band spans the card, its title and count on the card's inset; half a step from the band to the rows on both sides`, { skip }, async () => {
    await reset(viewport)
    const { card, border, step, inset, days } = await layout()
    assert.equal(days.length, 3)
    assert.deepEqual(days.map(day => [day.titleText, day.metaText]), [['Today', '3'], ['Mon, 9 Nov', '6'], ['Sun, 8 Nov', '1']])
    days.forEach((day, index) => {
      near(day.band.left, card.left + border, `${day.titleText}: the band from the card's left edge`)
      near(day.band.right, card.right - border, 'to its right edge')
      near(day.title.left, card.left + border + inset, 'the title on the card\'s inset')
      near(day.title.bottom, day.meta.bottom, 'the count on the title\'s line')
      assert.ok(day.meta.left > day.title.right, 'after the title')
      near(day.first.top - day.band.bottom, step / 2, `${day.titleText}: half a step from the band to the day's first row`)
      const next = days[index + 1]
      if (next) near(next.band.top - day.last.bottom, step / 2, `${day.titleText}: half a step from the day's last row to the next band`)
      else near(card.bottom - border - day.last.bottom, step / 2, 'the last day ends half a step above the card\'s bottom')
    })
    near(days[0].band.top, card.top + border, 'the first band at the card\'s top edge')
  })
}

test('under a CardHeader the first band follows the header, and an action stands at the band\'s right end on the inset', { skip }, async () => {
  await reset(DESKTOP, { withHeader: true })
  const { card, border, inset, days } = await layout()
  const header = await page.evaluate(() => document.querySelector('#card-header').getBoundingClientRect().toJSON())
  near(days[0].band.top, header.bottom, 'the band right under the header')
  const action = await page.evaluate(() => document.querySelector('#clear-today').getBoundingClientRect().toJSON())
  near(action.right, card.right - border - inset, 'the action ends on the inset')
  near(action.top + action.height / 2, days[0].band.top + days[0].band.height / 2, 'on the band\'s centre line')
})

test('sticky: a day\'s band holds at the top of the page while its rows pass under it, and the next day\'s takes its place over it', { skip }, async () => {
  await reset(DESKTOP, { sticky: true })
  const start = await layout()
  const mon = start.days[1]
  await page.evaluate(y => window.scrollTo(0, y), mon.band.top + 60)
  await page.evaluate(() => window.settle())
  const during = await layout()
  near(during.days[1].band.top, 0, 'Mon\'s band held at the top')
  assert.ok(during.days[1].first.top < 0, 'while its first row has passed under it')
  await page.evaluate(y => window.scrollTo(0, y), start.days[2].band.top + 20)
  await page.evaluate(() => window.settle())
  const later = await layout()
  near(later.days[2].band.top, 0, 'Sun\'s band held at the top')
  const onTop = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.ik-date-group')?.id ?? null, [later.days[2].title.left + 2, later.days[2].band.top + later.days[2].band.height / 2])
  assert.equal(onTop, 'day-sun', 'drawn over the day before it')
})

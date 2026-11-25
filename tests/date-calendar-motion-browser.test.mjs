import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, slowMotion, until } from './support/browser.mjs'

// DateCalendar moves between its views as a zoom: up from the days to the
// months and the years everything shrinks (the old grid gets smaller, the
// new one comes in from bigger), back down everything grows. The arrows
// page with a short slide in their direction: the next month comes in from
// the right, the old one goes off to the left. Only transform and opacity
// move, and the calendar keeps its size while they do. With
// prefers-reduced-motion the change is instant. After a move the keyboard
// focus is on the cell it went to, in the new grid, not in the old one
// leaving (whose next-month days have the same dates).
after(closeBrowser)

const open = async (options = {}) => {
  const page = await openPage('../fixtures/date-calendar-page.mjs', { locale: 'en-US', timezoneId: 'UTC', ...options })
  await page.waitForSelector('.ik-calendar')
  return page
}

// Each grid in the calendar with its heading and where its running
// transition goes from and to: the scale and the x offset of the keyframes.
const motion = (id) => {
  const geometry = (transform) => {
    const matrix = new DOMMatrix(!transform || transform === 'none' ? undefined : transform)
    return { scale: Math.round(matrix.a * 1000) / 1000, x: Math.round(matrix.e * 10) / 10 }
  }
  return [...document.querySelectorAll(`#${id} .ik-calendar__grid`)].map((grid) => {
    const transitions = grid.getAnimations().filter(a => a.playState === 'running')
    const transform = transitions.find(a => a.transitionProperty === 'transform')
    const [from, to] = transform ? transform.effect.getKeyframes() : [{}, {}]
    return {
      heading: grid.getAttribute('aria-label'),
      properties: transitions.map(a => a.transitionProperty).sort(),
      from: geometry(from.transform),
      to: geometry(to.transform),
    }
  })
}
const size = id => document.querySelector(`#${id} .ik-calendar`).getBoundingClientRect().toJSON()
const grids = id => document.querySelectorAll(`#${id} .ik-calendar__grid`).length
const heading = id => document.querySelector(`#${id} .ik-calendar__month`).textContent.trim()

// Catches the move on its way (slowed a hundredfold), reads it, lets it end.
async function caught(page, id, act) {
  const before = await page.evaluate(size, id)
  const read = await slowMotion(page, async () => {
    await act()
    await until(page, id => document.querySelectorAll(`#${id} .ik-calendar__grid`).length, 2, { arg: id })
    await until(page, id => [...document.querySelectorAll(`#${id} .ik-calendar__grid`)].every(g => g.getAnimations().length >= 2), true, { arg: id })
    return {
      grids: await page.evaluate(motion, id),
      size: await page.evaluate(size, id),
      // What a zoom draws beyond the grid stays off the heading while it moves.
      clip: await page.evaluate(id => getComputedStyle(document.querySelector(`#${id} .ik-calendar__grid`).parentElement).overflow, id),
    }
  })
  await settled(page, 50)
  assert.deepEqual(read.size, before, 'the calendar keeps its size while it moves')
  assert.equal(read.clip, 'hidden', 'the grids are clipped to their place while they move')
  for (const grid of read.grids) assert.deepEqual(grid.properties, ['opacity', 'transform'], `only transform and opacity: ${grid.properties}`)
  return read.grids
}

test('up a level everything shrinks, down a level everything grows', { skip }, async () => {
  const page = await open()
  const month = await page.evaluate(heading, 'dark-other')
  const [leaving, entering] = await caught(page, 'dark-other', () => page.click('#dark-other .ik-calendar__title'))
  assert.equal(leaving.heading, month, 'the days leave')
  assert.ok(leaving.to.scale < 1 && leaving.from.scale === 1, `the days get smaller: ${JSON.stringify(leaving)}`)
  assert.ok(entering.from.scale > 1 && entering.to.scale === 1, `the months come in from bigger: ${JSON.stringify(entering)}`)

  const [months, days] = await caught(page, 'dark-other', () => page.click('#dark-other [data-month$="-03"]'))
  assert.ok(months.to.scale > 1, `the months grow away: ${JSON.stringify(months)}`)
  assert.ok(days.from.scale < 1 && days.to.scale === 1, `the days grow in: ${JSON.stringify(days)}`)
  assert.equal(await page.evaluate(grids, 'dark-other'), 1, 'the old grid is gone once it is over')
  await page.close()
})

test('the arrows slide the next page in from the right, the previous from the left', { skip }, async () => {
  const page = await open()
  const [old, next] = await caught(page, 'light-other', () => page.click('#light-other .ik-calendar__step[aria-label="Next month"]'))
  assert.ok(old.to.x < 0 && old.to.scale === 1, `the old month goes off to the left: ${JSON.stringify(old)}`)
  assert.ok(next.from.x > 0 && next.to.x === 0, `the next one comes in from the right: ${JSON.stringify(next)}`)

  const [, previous] = await caught(page, 'light-other', () => page.click('#light-other .ik-calendar__step[aria-label="Previous month"]'))
  assert.ok(previous.from.x < 0, `the previous one comes in from the left: ${JSON.stringify(previous)}`)
  await page.close()
})

test('with prefers-reduced-motion the views and the pages change at once', { skip }, async () => {
  const page = await open({ reducedMotion: 'reduce' })
  const instant = async (selector) => {
    await page.click(selector)
    return page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve({
      grids: document.querySelectorAll('#dark-other .ik-calendar__grid').length,
      animations: document.getAnimations().length,
    }))))
  }
  assert.deepEqual(await instant('#dark-other .ik-calendar__title'), { grids: 1, animations: 0 }, 'up to the months')
  assert.deepEqual(await instant('#dark-other .ik-calendar__step[aria-label="Next year"]'), { grids: 1, animations: 0 }, 'a year on')
  assert.deepEqual(await instant('#dark-other [data-month$="-05"]'), { grids: 1, animations: 0 }, 'down to the days')
  await page.close()
})

test('after a move the focus is on its cell in the new grid', { skip }, async () => {
  const page = await open()
  const focus = () => {
    const cell = document.activeElement
    return {
      cell: cell?.dataset.day ?? cell?.dataset.month ?? cell?.dataset.year ?? null,
      grid: cell?.closest('.ik-calendar__grid')?.getAttribute('aria-label') ?? null,
      heading: document.querySelector('#dark-other .ik-calendar__month').textContent.trim(),
    }
  }
  const other = await page.evaluate(() => document.querySelector('#dark-other .ik-calendar__day--selected').dataset.day)
  const [y, m, d] = other.split('-').map(Number)
  const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

  await page.click(`#dark-other [data-day="${other}"]`)
  // Mid-way, with the old month still there: the focus is already in the new one.
  const during = await slowMotion(page, async () => {
    await page.keyboard.press('PageDown')
    await until(page, () => document.querySelectorAll('#dark-other .ik-calendar__grid').length, 2)
    return page.evaluate(focus)
  })
  assert.deepEqual(during, { cell: next, grid: during.heading, heading: during.heading }, 'a month on, mid-way')
  await settled(page, 50)
  assert.deepEqual(await page.evaluate(focus), during, 'a month on, after')

  // From the month's last day to the next one's first, which the month
  // leaving shows too, in its last row.
  const last = await page.evaluate(() => [...document.querySelectorAll('#dark-other .ik-calendar__day:not(.ik-calendar__day--outside)')].at(-1).dataset.day)
  await page.click(`#dark-other [data-day="${last}"]`)
  const first = await slowMotion(page, async () => {
    await page.keyboard.press('ArrowRight')
    await until(page, () => document.querySelectorAll('#dark-other .ik-calendar__grid').length, 2)
    return page.evaluate(focus)
  })
  assert.equal(first.cell.slice(8), '01', `the next month's first day: ${JSON.stringify(first)}`)
  assert.equal(first.grid, first.heading, `in the month coming in, not in the one leaving: ${JSON.stringify(first)}`)
  await settled(page, 50)
  const back = await page.evaluate(focus)
  assert.deepEqual(back, first, 'after')

  await page.click('#dark-other .ik-calendar__title')
  await settled(page, 250)
  const month = (await page.evaluate(focus)).cell
  assert.equal(month, back.cell.slice(0, 7), 'the months, on the month')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await settled(page, 250)
  const day = await page.evaluate(focus)
  assert.equal(day.grid, day.heading)
  assert.equal(day.cell.slice(0, 7) > month, true, `the next month's days: ${JSON.stringify(day)}`)
  await page.close()
})

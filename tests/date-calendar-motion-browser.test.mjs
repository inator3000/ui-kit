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

// Records, in the page, each grid of calendar `id` as its transitions
// start: its heading, its place in the stage, the properties that move,
// where the transform goes from and to (the scale and the x offset of the
// keyframes), and at the first one the calendar's size, the stage's
// overflow, the grids there and the focus. Read from here instead, the move
// could already be over on a loaded machine: Vue ends a leave on a timer of
// its own (the duration and 1ms), which a slowed timeline does not slow.
// Nor from transitionrun: that event waits for the next frame, and a loaded
// runner's next frame can come after that timer took the old grid out of
// the page, its event with it. Read as Vue gives a grid its `-to` class, in
// the same task: asking for its animations there starts its transitions.
const record = (id) => {
  const geometry = (transform) => {
    const matrix = new DOMMatrix(!transform || transform === 'none' ? undefined : transform)
    return { scale: Math.round(matrix.a * 1000) / 1000, x: Math.round(matrix.e * 10) / 10 }
  }
  window.calendarRecorder?.disconnect()
  const grids = new Map()
  window.calendarMoves = { grids, first: null }
  const seen = (grid) => {
    if (grids.has(grid) || ![...grid.classList].some(name => /-(enter|leave)-to$/.test(name))) return
    const index = [...grid.parentElement.children].indexOf(grid)
    const transitions = grid.getAnimations().filter(animation => animation.transitionProperty)
    const transform = transitions.find(animation => animation.transitionProperty === 'transform')
    const [from, to] = transform ? transform.effect.getKeyframes() : [{}, {}]
    grids.set(grid, {
      heading: grid.getAttribute('aria-label'),
      index,
      properties: transitions.map(animation => animation.transitionProperty).sort(),
      from: transform ? geometry(from.transform) : null,
      to: transform ? geometry(to.transform) : null,
    })
    if (!window.calendarMoves.first) {
      const cell = document.activeElement
      window.calendarMoves.first = {
        size: document.querySelector(`#${id} .ik-calendar`).getBoundingClientRect().toJSON(),
        clip: getComputedStyle(grid.parentElement).overflow,
        grids: grid.parentElement.querySelectorAll('.ik-calendar__grid').length,
        // The grid a click 6px inside each side of the stage, half-way
        // down, lands on: at a slide's start the new grid is 16px to one
        // side, and only the old one is under that strip.
        hits: (() => {
          const stage = grid.parentElement.getBoundingClientRect()
          const y = stage.top + stage.height / 2
          return [stage.left + 6, stage.right - 6].map(x => document.elementFromPoint(x, y)?.closest('.ik-calendar__grid')?.getAttribute('aria-label') ?? null)
        })(),
        focus: {
          cell: cell?.dataset.day ?? cell?.dataset.month ?? cell?.dataset.year ?? null,
          grid: cell?.closest('.ik-calendar__grid')?.getAttribute('aria-label') ?? null,
          heading: document.querySelector(`#${id} .ik-calendar__month`).textContent.trim(),
        },
      }
    }
  }
  window.calendarRecorder = new MutationObserver((records) => {
    for (const { target } of records) if (target.matches?.(`#${id} .ik-calendar__grid`)) seen(target)
  })
  window.calendarRecorder.observe(document.querySelector(`#${id}`), { subtree: true, attributes: true, attributeFilter: ['class'] })
}
const recorded = () => ({
  first: window.calendarMoves.first,
  grids: [...window.calendarMoves.grids.values()].sort((one, other) => one.index - other.index),
})
const moved = () => [...window.calendarMoves.grids.values()].filter(grid => grid.from && grid.properties.length === 2).length
const size = id => document.querySelector(`#${id} .ik-calendar`).getBoundingClientRect().toJSON()
const grids = id => document.querySelectorAll(`#${id} .ik-calendar__grid`).length
const heading = id => document.querySelector(`#${id} .ik-calendar__month`).textContent.trim()

// Records a move (slowed a hundredfold, so neither grid's ends on its
// own), lets it end, checks what every move keeps to.
async function caught(page, id, act) {
  const before = await page.evaluate(size, id)
  await page.evaluate(record, id)
  await slowMotion(page, async () => {
    await act()
    await until(page, moved, 2)
  })
  await settled(page, 50)
  const read = await page.evaluate(recorded)
  assert.equal(read.grids.length, 2, `the old grid and the new one move: ${JSON.stringify(read)}`)
  assert.equal(read.first.grids, 2, 'both are there at once')
  assert.deepEqual(read.first.size, before, 'the calendar keeps its size while it moves')
  // What a zoom draws beyond the grid stays off the heading.
  assert.equal(read.first.clip, 'hidden', 'the grids are clipped to their place while they move')
  for (const grid of read.grids) assert.deepEqual(grid.properties, ['opacity', 'transform'], `only transform and opacity: ${grid.properties}`)
  // A click while it moves is not for the page left: in DateInput it would
  // pick a day of that month and close the popup.
  const [leaving] = read.grids
  assert.ok(!read.first.hits.includes(leaving.heading), `no click lands on the grid leaving: ${JSON.stringify(read.first.hits)}`)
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

  // Mid-way, with the old month still there (as the move starts): the
  // focus is already in the new one.
  const midway = async (key) => {
    await page.evaluate(record, 'dark-other')
    await slowMotion(page, async () => {
      await page.keyboard.press(key)
      await until(page, moved, 2)
    })
    const { first } = await page.evaluate(recorded)
    assert.equal(first?.grids, 2, `the old grid is still there: ${JSON.stringify(first)}`)
    return first.focus
  }
  await page.click(`#dark-other [data-day="${other}"]`)
  const during = await midway('PageDown')
  assert.deepEqual(during, { cell: next, grid: during.heading, heading: during.heading }, 'a month on, mid-way')
  await settled(page, 50)
  assert.deepEqual(await page.evaluate(focus), during, 'a month on, after')

  // From the month's last day to the next one's first, which the month
  // leaving shows too, in its last row.
  const last = await page.evaluate(() => [...document.querySelectorAll('#dark-other .ik-calendar__day:not(.ik-calendar__day--outside)')].at(-1).dataset.day)
  await page.click(`#dark-other [data-day="${last}"]`)
  const first = await midway('ArrowRight')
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

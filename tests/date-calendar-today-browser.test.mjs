import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'
import { contrast } from './support/contrast.mjs'

// DateInput's calendar marked today with a 1px line in the border's grey,
// next to the picked day's orange fill barely there (Misaka 2026-11-25).
// Today is a 2px ring in the brand, at least 3:1 on the popup's surface in
// a dark and in a light theme, with a bold number and no fill, so the
// picked day stays the one that stands out. Today picked is filled as any
// picked day and keeps a mark inside the fill. Today's month and year carry
// the same ring. RELEASE_SCREENSHOTS=<dir> also saves both themes, and the
// months and years views.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/date-calendar-page.mjs', { locale: 'en-US', timezoneId: 'UTC' })
  await page.waitForSelector('.ik-calendar')
})
after(closeBrowser)

// The cell's look and the panel's surface it is drawn on.
const look = (selector) => {
  const cell = document.querySelector(selector)
  const style = getComputedStyle(cell)
  return {
    shadow: style.boxShadow,
    background: style.backgroundColor,
    weight: Number(style.fontWeight),
    surface: getComputedStyle(cell.closest('.calendar-panel')).backgroundColor,
  }
}
// "rgb(r, g, b) 0px 0px 0px 2px inset, …": each ring's colour and spread.
// A colour-mix() comes back as "color(srgb 0.96 0.6 0.34)": as rgb() here.
const rgb = color => color.startsWith('color(srgb')
  ? `rgb(${color.match(/[\d.]+/g).slice(0, 3).map(channel => Math.round(Number(channel) * 255)).join(', ')})`
  : color
const rings = shadow => shadow === 'none'
  ? []
  : [...shadow.matchAll(/((?:rgba?|color)\([^)]*\))\s+0px 0px 0px ([\d.]+)px inset/g)].map(([, color, spread]) => ({ color: rgb(color), spread: Number(spread) }))

for (const scheme of ['dark', 'light']) {
  test(`${scheme}: today is a brand ring of 2px at 3:1 or more on the surface, bold, unfilled`, { skip }, async () => {
    const today = await page.evaluate(look, `#${scheme}-other [aria-current="date"]`)
    const [ring] = rings(today.shadow)
    assert.ok(ring, `a ring: ${today.shadow}`)
    assert.ok(ring.spread >= 2, `2px or more: ${ring.spread}`)
    const ratio = contrast(ring.color, today.surface)
    assert.ok(ratio >= 3, `the ring ${ring.color} on ${today.surface} is ${ratio.toFixed(2)}:1`)
    assert.ok(today.weight >= 600, `bold: ${today.weight}`)
    assert.equal(today.background, 'rgba(0, 0, 0, 0)', 'no fill: the picked day is the filled one')
  })

  test(`${scheme}: today picked is filled as a picked day and keeps a mark inside`, { skip }, async () => {
    const picked = await page.evaluate(look, `#${scheme}-other .ik-calendar__day--selected`)
    const both = await page.evaluate(look, `#${scheme}-today [aria-current="date"]`)
    assert.equal(both.background, picked.background, 'the picked style wins')
    assert.deepEqual(rings(picked.shadow), [], 'another picked day has no mark')
    assert.ok(rings(both.shadow).length > 0, `today picked has one: ${both.shadow}`)
    assert.ok(both.weight >= 600)
  })
}

// The picked day is in this month, so today's month and year are also the
// picked ones: they look as today picked does.
test('today\'s month and today\'s year carry the mark of today', { skip }, async () => {
  const day = rings((await page.evaluate(look, '#dark-today [aria-current="date"]')).shadow)
  assert.ok(day.length > 0)
  // Once the zoom is over: until then the days are still there, leaving.
  await page.click('#dark-other .ik-calendar__title')
  await settled(page, 50)
  const month = await page.evaluate(look, '#dark-other [aria-current="date"]')
  assert.deepEqual(rings(month.shadow), day)
  assert.ok(month.weight >= 600)
  await page.click('#dark-other .ik-calendar__title')
  await settled(page, 50)
  const year = await page.evaluate(look, '#dark-other [aria-current="date"]')
  assert.deepEqual(rings(year.shadow), day)
  if (process.env.RELEASE_SCREENSHOTS) {
    await page.click('#light-other .ik-calendar__title')
    await settled(page, 50)
    await page.locator('#dark').screenshot({ path: `${process.env.RELEASE_SCREENSHOTS}/calendar-dark-years.png` })
    await page.locator('#light').screenshot({ path: `${process.env.RELEASE_SCREENSHOTS}/calendar-light-months.png` })
  }
})

// The popup can open above the field, held at its bottom edge: a calendar
// that changed height would move the heading out from under the pointer.
test('the calendar keeps its size over the days, the months and the years', { skip }, async () => {
  const size = () => page.evaluate(() => {
    const box = document.querySelector('#light-today .ik-calendar').getBoundingClientRect()
    return [box.width, box.height]
  })
  const days = await size()
  await page.click('#light-today .ik-calendar__title')
  assert.deepEqual(await size(), days, 'the months')
  await page.click('#light-today .ik-calendar__title')
  assert.deepEqual(await size(), days, 'the years')
})

test('previews of both themes', { skip: skip || !process.env.RELEASE_SCREENSHOTS }, async () => {
  const fresh = await openPage('../fixtures/date-calendar-page.mjs', { locale: 'en-US', timezoneId: 'UTC' })
  await fresh.waitForSelector('.ik-calendar')
  await fresh.locator('#dark').screenshot({ path: `${process.env.RELEASE_SCREENSHOTS}/calendar-dark.png` })
  await fresh.locator('#light').screenshot({ path: `${process.env.RELEASE_SCREENSHOTS}/calendar-light.png` })
})

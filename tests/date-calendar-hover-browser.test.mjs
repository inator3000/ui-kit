import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'
import { contrast } from './support/contrast.mjs'

// DateCalendar's hover in a dark and in a light theme (Misaka 2026-11-25):
// in 2.16.0 a day under the pointer took --color-surface-raised, which in
// the kit's dark theme is a step *darker* than the popup (surface-2), so on
// near-black the hover was barely there. A hovered day, month, year, the
// heading and the arrows must stand out from the popup's surface by 1.3:1
// or more, lighter than it on dark and darker than it on light, and hover
// on today, on the picked day or on the focused day keeps their marks.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/date-calendar-page.mjs', { locale: 'en-US', timezoneId: 'UTC' })
  await page.waitForSelector('.ik-calendar')
})
after(closeBrowser)

// "rgb()", "rgba()" or "color(srgb r g b / a)" as "rgba(r, g, b, a)" in 0–255.
const rgba = (color) => {
  const numbers = color.match(/[\d.]+/g).map(Number)
  const [r, g, b, a = 1] = color.startsWith('color(srgb') ? [...numbers.slice(0, 3).map(c => c * 255), numbers[3]] : numbers
  return `rgba(${r}, ${g}, ${b}, ${a ?? 1})`
}
const luminance = (color) => {
  const [r, g, b] = color.match(/[\d.]+/g).map(Number).map((value) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const look = (selector) => {
  const cell = document.querySelector(selector)
  const style = getComputedStyle(cell)
  return {
    background: style.backgroundColor,
    shadow: style.boxShadow,
    outline: style.outlineStyle === 'none' ? 'none' : `${style.outlineWidth} ${style.outlineColor}`,
    weight: Number(style.fontWeight),
    surface: getComputedStyle(cell.closest('.calendar-panel')).backgroundColor,
  }
}

const hovered = async (selector) => {
  await page.hover(selector)
  await settled(page, 50)
  const seen = await page.evaluate(look, selector)
  await page.mouse.move(0, 0)
  await settled(page, 50)
  return seen
}

// The hover fill seen over the popup: 1.3:1 or more, and on the side of the
// text (lighter on dark, darker on light).
const standsOut = (scheme, what, { background, surface }) => {
  const fill = rgba(background)
  const ratio = contrast(fill, surface)
  assert.ok(ratio >= 1.3, `${scheme} ${what}: hover ${background} on ${surface} is ${ratio.toFixed(2)}:1`)
  const [r, g, b, a] = fill.match(/[\d.]+/g).map(Number)
  const [sr, sg, sb] = surface.match(/[\d.]+/g).map(Number)
  const seen = `rgb(${r * a + sr * (1 - a)}, ${g * a + sg * (1 - a)}, ${b * a + sb * (1 - a)})`
  if (scheme === 'dark') assert.ok(luminance(seen) > luminance(surface), `${scheme} ${what}: lighter than the popup (${seen} on ${surface})`)
  else assert.ok(luminance(seen) < luminance(surface), `${scheme} ${what}: darker than the popup (${seen} on ${surface})`)
  return ratio
}

const plainDay = scope => `${scope} .ik-calendar__day:not(.ik-calendar__day--outside):not([aria-current]):not(.ik-calendar__day--selected)`

for (const scheme of ['dark', 'light']) {
  const scope = `#${scheme}-other`

  test(`${scheme}: a hovered day, month, year, heading and arrow stand out from the popup`, { skip }, async () => {
    const ratios = {}
    const plain = await page.evaluate(look, plainDay(scope))
    const day = await hovered(plainDay(scope))
    ratios.day = standsOut(scheme, 'day', day)
    assert.equal(day.shadow, plain.shadow, 'hover adds no ring')
    assert.equal(day.outline, 'none', 'hover adds no outline')

    ratios.arrow = standsOut(scheme, 'arrow', await hovered(`${scope} .ik-calendar__step`))

    await page.click(`${scope} .ik-calendar__title`)
    await settled(page, 250)
    ratios.month = standsOut(scheme, 'month', await hovered(`${scope} .ik-calendar__pick:not([aria-current]):not(.ik-calendar__cell--selected):not(.ik-calendar__cell--outside)`))
    ratios.heading = standsOut(scheme, 'heading', await hovered(`${scope} .ik-calendar__title`))

    await page.click(`${scope} .ik-calendar__title`)
    await settled(page, 250)
    ratios.year = standsOut(scheme, 'year', await hovered(`${scope} .ik-calendar__pick:not([aria-current]):not(.ik-calendar__cell--selected):not(.ik-calendar__cell--outside)`))

    // Back to the days: a year, then a month.
    await page.click(`${scope} .ik-calendar__pick[aria-current]`)
    await settled(page, 250)
    await page.click(`${scope} .ik-calendar__pick[aria-current]`)
    await settled(page, 250)
    await page.waitForSelector(`${scope} .ik-calendar__day`)
    console.log(`# ${scheme} hover vs popup: ${Object.entries(ratios).map(([k, v]) => `${k} ${v.toFixed(2)}:1`).join(', ')}`)
  })

  test(`${scheme}: hover on today, on the picked day and on the focused day keeps their marks`, { skip }, async () => {
    const todaySelector = `${scope} [aria-current="date"]`
    const today = await page.evaluate(look, todaySelector)
    const todayHover = await hovered(todaySelector)
    standsOut(scheme, 'today', todayHover)
    assert.equal(todayHover.shadow, today.shadow, `today keeps its ring: ${todayHover.shadow}`)
    assert.ok(todayHover.weight >= 700, 'today stays bold')

    const pickedSelector = `#${scheme}-today .ik-calendar__day--selected`
    const picked = await page.evaluate(look, pickedSelector)
    const pickedHover = await hovered(pickedSelector)
    assert.equal(pickedHover.shadow, picked.shadow, 'today picked keeps its inner mark under the pointer')
    assert.ok(contrast(rgba(pickedHover.background), pickedHover.surface) >= 1.3 * contrast(rgba(todayHover.background), todayHover.surface), `the picked fill stays far stronger than a hover: ${pickedHover.background} vs ${todayHover.background}`)

    const plain = plainDay(scope)
    await page.focus(plain)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowLeft')
    const focusedSelector = `${scope} .ik-calendar__day:focus-visible`
    const focused = await page.evaluate(look, focusedSelector)
    assert.notEqual(focused.outline, 'none', 'keyboard focus shows its ring')
    await page.hover(focusedSelector)
    await settled(page, 50)
    const both = await page.evaluate(look, focusedSelector)
    assert.equal(both.outline, focused.outline, 'hover keeps the focus ring')
    await page.mouse.move(0, 0)
    await page.evaluate(() => document.activeElement.blur())
  })
}

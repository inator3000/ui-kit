import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'
import { contrast } from './support/contrast.mjs'

// DateCalendar's days, in a dark and in a light theme (Misaka 2026-11-25):
// - the days of the months either side are the month's day colour at about
//   40%, still readable (2:1 or more on the surface) but clearly weaker;
// - hover, keyboard focus, today and picked look different from each other
//   and from a plain day: the focus ring is not today's ring in another
//   shade (they are far apart in colour), hover adds no ring;
// - the picked day's number is in the application's colour for text on its
//   brand (`--color-brand-fg`, else a dark one), at 4.5:1 or more on the fill,
//   not white (2.6:1 on thinginator3000's orange).
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/date-calendar-page.mjs', { locale: 'en-US', timezoneId: 'UTC' })
  await page.waitForSelector('.ik-calendar')
})
after(closeBrowser)

// [r, g, b, alpha] from "rgb()", "rgba()" or "color(srgb r g b / a)".
const channels = (color) => {
  const numbers = color.match(/[\d.]+/g).map(Number)
  if (color.startsWith('color(srgb')) return [...numbers.slice(0, 3).map(c => Math.round(c * 255)), numbers[3] ?? 1]
  return [...numbers.slice(0, 3), numbers[3] ?? 1]
}
const css = ([r, g, b, a]) => `rgba(${r}, ${g}, ${b}, ${a})`
// "#ff7a1a" as getComputedStyle writes a colour: "rgb(255, 122, 26)".
const channelsToRgb = hex => `rgb(${hex.match(/[\da-f]{2}/gi).map(pair => parseInt(pair, 16)).join(', ')})`
const distance = (one, other) => Math.hypot(...[0, 1, 2].map(i => channels(one)[i] - channels(other)[i]))

const look = (selector) => {
  const cell = document.querySelector(selector)
  const style = getComputedStyle(cell)
  return {
    background: style.backgroundColor,
    shadow: style.boxShadow,
    outline: style.outlineStyle === 'none' ? 'none' : `${style.outlineWidth} ${style.outlineColor}`,
    color: style.color,
    weight: Number(style.fontWeight),
    surface: getComputedStyle(cell.closest('.calendar-panel')).backgroundColor,
  }
}
const ringColor = shadow => /((?:rgba?|color)\([^)]*\))\s+0px 0px 0px [\d.]+px inset/.exec(shadow)?.[1]

for (const scheme of ['dark', 'light']) {
  const scope = `#${scheme}-other`

  test(`${scheme}: the next and the last month's days are the day colour at about 40%, readable`, { skip }, async () => {
    const inside = await page.evaluate(look, `${scope} .ik-calendar__day:not(.ik-calendar__day--outside):not([aria-current]):not(.ik-calendar__day--selected)`)
    const outside = await page.evaluate(look, `${scope} .ik-calendar__day--outside`)
    const [r, g, b, alpha] = channels(outside.color)
    assert.ok(distance(outside.color, inside.color) <= 3, `the day colour: ${outside.color} vs ${inside.color}`)
    assert.ok(alpha >= 0.33 && alpha <= 0.45, `at about 40%: ${outside.color}`)
    const ratio = contrast(css([r, g, b, alpha]), outside.surface)
    assert.ok(ratio >= 2, `readable: ${ratio.toFixed(2)}:1`)
    assert.ok(ratio < contrast(inside.color, inside.surface) / 2, 'clearly weaker than the month\'s days')
  })

  test(`${scheme}: hover, keyboard focus, today and picked are four looks of their own`, { skip }, async () => {
    const picked = await page.evaluate(scope => document.querySelector(`${scope} .ik-calendar__day--selected`).dataset.day, scope)
    const today = await page.evaluate(() => window.calendarToday)
    const day = Number(picked.slice(8))
    const key = `${picked.slice(0, 8)}${String(day + 1).padStart(2, '0')}` === today ? 'ArrowLeft' : 'ArrowRight'
    const target = `${picked.slice(0, 8)}${String(key === 'ArrowLeft' ? day - 1 : day + 1).padStart(2, '0')}`
    const plainSelector = `${scope} .ik-calendar__day:not(.ik-calendar__day--outside):not([aria-current]):not(.ik-calendar__day--selected):not([data-day="${target}"])`

    const plain = await page.evaluate(look, plainSelector)
    await page.hover(plainSelector)
    const hover = await page.evaluate(look, plainSelector)
    await page.mouse.move(0, 0)
    await page.click(`${scope} [data-day="${picked}"]`)
    await page.keyboard.press(key)
    const focus = await page.evaluate(look, `${scope} [data-day="${target}"]`)
    // The arrows and the heading are buttons as any other: the kit's brand ring.
    await page.keyboard.press('Shift+Tab')
    const arrow = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement)
      return { step: document.activeElement.classList.contains('ik-calendar__step'), outline: style.outlineColor, brand: getComputedStyle(document.documentElement.querySelector('[style*="--color-brand"]')).getPropertyValue('--color-brand').trim() }
    })
    await page.keyboard.press('Shift+Tab')
    const title = await page.evaluate(() => ({
      title: document.activeElement.classList.contains('ik-calendar__title'),
      outline: getComputedStyle(document.activeElement).outlineColor,
    }))
    await page.evaluate(() => document.activeElement.blur())
    await page.hover(`${scope} [data-day="${picked}"]`)
    const pickedHover = await page.evaluate(look, `${scope} [data-day="${picked}"]`)
    await page.mouse.move(0, 0)
    const marked = await page.evaluate(look, `${scope} [aria-current="date"]`)
    const selected = await page.evaluate(look, `${scope} [data-day="${picked}"]`)

    const signatures = { plain, hover, focus, today: marked, selected }
    const distinct = new Set(Object.values(signatures).map(({ surface, ...rest }) => JSON.stringify(rest)))
    assert.equal(distinct.size, 5, JSON.stringify(signatures))

    assert.notEqual(hover.background, plain.background, 'hover fills')
    assert.equal(hover.shadow, plain.shadow, 'hover adds no ring')
    assert.equal(hover.outline, 'none')

    assert.notEqual(focus.outline, 'none', 'keyboard focus has a ring')
    const [width, ...focusColor] = focus.outline.split(' ')
    assert.ok(parseFloat(width) >= 2, focus.outline)
    const todayRing = ringColor(marked.shadow)
    assert.ok(distance(focusColor.join(' '), todayRing) >= 100, `the focus ring ${focusColor.join(' ')} is not today's ${todayRing} in another shade`)
    assert.ok(contrast(focusColor.join(' '), focus.surface) >= 3, 'the focus ring is seen on the surface')

    const ratio = contrast(selected.color, selected.background)
    assert.ok(ratio >= 4.5, `the picked number ${selected.color} on ${selected.background}: ${ratio.toFixed(2)}:1`)
    if (scheme === 'light') assert.equal(selected.color, 'rgb(22, 11, 2)', 'the application\'s --color-brand-fg')

    assert.notEqual(pickedHover.background, selected.background, 'hover on the picked day changes its fill')
    assert.ok(contrast(pickedHover.color, pickedHover.background) >= 4.5, `its number still reads: ${pickedHover.color} on ${pickedHover.background}`)

    assert.ok(arrow.step, 'Shift+Tab from the grid reaches the next arrow')
    assert.equal(arrow.outline, channelsToRgb(arrow.brand), `the arrow's focus ring is the brand: ${JSON.stringify(arrow)}`)
    assert.ok(title.title, 'Shift+Tab again reaches the heading')
    assert.equal(title.outline, channelsToRgb(arrow.brand), `the heading's focus ring is the brand: ${JSON.stringify(title)}`)
  })
}

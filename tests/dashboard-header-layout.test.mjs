import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// What wraps and what is cut off in a dashboard's greeting is layout, so these
// run in Chromium against the built package.
let page
before(async () => {
  if (!skip) page = await openPage('../fixtures/dashboard-header-page.mjs')
})
after(closeBrowser)

const LOGIN_21 = 'misaka.mikoto-railgun'
// backend-kit's USERNAME_MAX_LENGTH.
const LOGIN_64 = 'misaka.mikoto-tokiwadai-level5.railgun-sisters-network.no-20001x'

/**
 * Render the header at a viewport `viewport` px wide (content `width` px, a
 * phone's AppScaffold padding taken off) and measure the greeting.
 */
async function layout(viewport, width, header) {
  await page.setViewportSize({ width: viewport, height: 800 })
  return page.evaluate(async ({ width, header }) => {
    await window.show({ width, ...header })
    await document.fonts.ready
    const title = document.querySelector('h1')
    const name = title.querySelector('.inator-dashboard-header__username')
    const chip = document.querySelector('.inator-select-chip')
    const frame = document.getElementById('frame').getBoundingClientRect()
    const lineHeight = parseFloat(getComputedStyle(title).lineHeight)
    const box = element => element && element.getBoundingClientRect().toJSON()
    return {
      frame: frame.toJSON(),
      lineHeight,
      titleLines: Math.round(title.getBoundingClientRect().height / lineHeight),
      name: { ...box(name), cut: name.scrollWidth > name.clientWidth },
      title: box(title),
      chip: box(chip),
    }
  }, { width, header })
}

// A 21-character login took five lines of a 390 px header beside steam's
// mirrored picker, the 64-character one nine (2026-10-15).
test('on a phone the greeting takes at most two lines and a long login ends in "…"', { skip }, async () => {
  for (const username of ['misaka', LOGIN_21, LOGIN_64]) {
    const { titleLines, name, title, chip, frame, lineHeight } = await layout(390, 334, { username, range: true })
    assert.ok(titleLines <= 2, `${username}: ${titleLines} title lines`)
    assert.ok(name.height <= lineHeight + 1, `${username}: the login is one line (${name.height}px)`)
    assert.ok(name.right <= title.right + 0.5, `${username}: the login stays inside the title`)
    // The chip stays at the right edge of the greeting's first line, on screen.
    assert.ok(Math.abs(chip.right - frame.right) < 1, `${username}: chip right ${chip.right}, frame ${frame.right}`)
    assert.ok(chip.top < title.top + lineHeight, `${username}: the chip is on the first line`)
    if (username === 'misaka') assert.equal(name.cut, false, 'a short login is not cut')
    else assert.equal(name.cut, true, `${username} is cut with an ellipsis`)
  }
})

test('without a range a long login still takes one line on a phone', { skip }, async () => {
  const { titleLines, name } = await layout(390, 334, { username: LOGIN_64 })
  assert.ok(titleLines <= 2, `${titleLines} title lines`)
  assert.equal(name.cut, true)
})

// todoinator3000's own toolbar put its range picker and "New task" on two rows
// of a 1280 px desktop header (2026-10-15). The header's range and an
// application action share one row, also with a minimum picker width and on a
// narrow desktop.
test('on a desktop the range picker and an application action share one row', { skip }, async () => {
  for (const [viewport, width, rangeMinWidth] of [[1280, 937, null], [1280, 937, 220], [800, 560, 220]]) {
    await page.setViewportSize({ width: viewport, height: 800 })
    const { picker, action, frame } = await page.evaluate(async (header) => {
      await window.show({ range: true, action: true, ...header })
      await document.fonts.ready
      const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON()
      return { picker: box('[role="radiogroup"]'), action: box('#app-action'), frame: box('#frame') }
    }, { width, rangeMinWidth })
    const label = `${viewport}px, picker min-width ${rangeMinWidth ?? 'none'}`
    assert.ok(Math.abs((picker.top + picker.bottom) / 2 - (action.top + action.bottom) / 2) < 1, `${label}: one row`)
    assert.ok(action.left >= picker.right + 7.5, `${label}: the action is right of the picker`)
    assert.ok(Math.abs(action.right - frame.right) < 1, `${label}: the actions end at the header's right edge`)
    if (rangeMinWidth) assert.ok(picker.width >= rangeMinWidth - 0.5, `${label}: picker ${picker.width}px`)
  }
})

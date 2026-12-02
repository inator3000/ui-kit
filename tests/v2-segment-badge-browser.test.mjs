import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// A segment can carry a badge: what wants attention behind it (a view
// switch's "Upcoming 3", what is overdue). It is drawn as the Filters
// button's count badge, a pill filled in the theme's colour with its
// figure in --color-brand-fg, whichever segment is chosen; the
// radio's accessible name says what it means ("Upcoming, 3 overdue", its
// `badgeLabel`, else the figure); at 0, '0' or '' there is none, and it
// follows the option as it changes.
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', { entry: '../fixtures/v2-segment-badge-page.mjs' })
  await page.waitForSelector('#views')
})
after(closeBrowser)

const shown = () => page.evaluate(() => [...document.querySelectorAll('#views [role="radio"]')].map((radio) => {
  const badge = radio.querySelector('.ik-segments__badge')
  if (!badge) return null
  const r = badge.getBoundingClientRect(), style = getComputedStyle(badge)
  return { text: badge.textContent.trim(), width: r.width, height: r.height, background: style.backgroundColor, color: style.color, visible: style.visibility !== 'hidden' && style.display !== 'none' }
}))

test('a badge is a filled pill with its figure, on the chosen segment and on the others', { skip }, async () => {
  await page.evaluate(() => { window.badges({ upcoming: 3, rules: 2 }); window.choose('upcoming') })
  for (const chosen of ['upcoming', 'rules', 'history']) {
    await page.evaluate(next => window.choose(next), chosen)
    await page.waitForTimeout(50)
    const [upcoming, rules, history] = await shown()
    assert.equal(upcoming?.text, '3', `Upcoming's badge with ${chosen} chosen`)
    assert.equal(rules?.text, '2', `Rules' badge with ${chosen} chosen`)
    assert.equal(history, null, 'no badge, nothing drawn')
    for (const badge of [upcoming, rules]) {
      assert.ok(badge.visible && badge.width >= badge.height - 0.5 && badge.height >= 14, `a pill: ${badge.width}x${badge.height}`)
      assert.notEqual(badge.background, 'rgba(0, 0, 0, 0)', 'filled')
      assert.notEqual(badge.color, badge.background, 'a figure that reads on it')
    }
  }
})

test('the radio\'s name says what its badge means, else its figure; a segment without one keeps its label alone', { skip }, async () => {
  await page.evaluate(() => window.badges({ upcoming: 3, rules: 12 }))
  await page.waitForTimeout(30)
  assert.equal(await page.getByRole('radio', { name: 'Upcoming, 3 overdue', exact: true }).count(), 1)
  assert.equal(await page.getByRole('radio', { name: 'Rules, 12', exact: true }).count(), 1)
  assert.equal(await page.getByRole('radio', { name: 'History', exact: true }).count(), 1)
})

test('a badge follows the option: none at 0, \'0\' or an empty text, back when there is something again', { skip }, async () => {
  for (const none of [{ upcoming: 0, rules: '' }, { upcoming: '0', rules: ' ' }]) {
    await page.evaluate(next => window.badges(next), none)
    await page.waitForTimeout(30)
    assert.deepEqual(await shown(), [null, null, null], JSON.stringify(none))
    assert.equal(await page.getByRole('radio', { name: 'Upcoming', exact: true }).count(), 1)
    assert.equal(await page.getByRole('radio', { name: 'Rules', exact: true }).count(), 1)
  }
  await page.evaluate(() => window.badges({ upcoming: 1, rules: 0 }))
  await page.waitForTimeout(30)
  assert.deepEqual((await shown()).map(b => b?.text ?? null), ['1', null, null])
})

test('the chosen segment\'s raised fill still covers the whole segment with its badge', { skip }, async () => {
  await page.evaluate(() => { window.badges({ upcoming: 3, rules: 2 }); window.choose('rules') })
  await page.waitForTimeout(300)
  const [segment, thumb] = await page.evaluate(() => [
    document.querySelector('#views [aria-checked="true"]'), document.querySelector('#views .ik-segments__thumb'),
  ].map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.width] }))
  assert.ok(segment.every((v, i) => Math.abs(v - thumb[i]) <= 1), `fill ${thumb} vs segment ${segment}`)
  const badge = await page.evaluate(() => {
    const radio = document.querySelector('#views [aria-checked="true"]').getBoundingClientRect()
    const b = document.querySelector('#views [aria-checked="true"] .ik-segments__badge').getBoundingClientRect()
    return b.left >= radio.left && b.right <= radio.right
  })
  assert.ok(badge, 'the badge inside its segment')
})

test('an icon shown alone carries its badge on the square\'s top right corner, inside it, the icon still centred', { skip }, async () => {
  const seen = await page.evaluate(() => {
    const radio = document.querySelector('#icons [role="radio"]')
    const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } }
    return { square: box(radio), badge: box(radio.querySelector('.ik-segments__badge')), icon: box(radio.querySelector('.ik-segments__indicator')), name: radio.getAttribute('aria-label') }
  })
  const { square, badge, icon } = seen
  assert.equal(square.width, 36)
  assert.equal(square.height, 36)
  assert.equal(seen.name, 'Rows, 4')
  assert.ok(Math.abs(badge.top - square.top) <= 0.5 && Math.abs(badge.right - square.right) <= 0.5, `on the top right corner: badge ${JSON.stringify(badge)} square ${JSON.stringify(square)}`)
  assert.ok(badge.bottom < square.top + square.height / 2, 'in the top half, not left in the flow')
  const centre = (r) => [r.left + r.width / 2, r.top + r.height / 2]
  const [ix, iy] = centre(icon), [sx, sy] = centre(square)
  assert.ok(Math.abs(ix - sx) <= 0.5 && Math.abs(iy - sy) <= 0.5, `the icon centred: ${ix},${iy} vs ${sx},${sy}`)
})

// Beside the Filters button on a page (Maintenance: Upcoming / Rules next to
// Filters 2), a segment's badge is that button's count badge: the same
// colours, size, shape and type, on words and on an icon's corner alike.
const look = (selector, index = 0) => page.evaluate(([selector, index]) => {
  const el = document.querySelectorAll(selector)[index], s = getComputedStyle(el), r = el.getBoundingClientRect()
  return { background: s.backgroundColor, color: s.color, height: r.height, minWidth: s.minWidth, radius: s.borderTopLeftRadius, font: [s.fontFamily, s.fontSize, s.fontWeight].join(' ') }
}, [selector, index])

test('a segment\'s badge looks as the Filters button\'s count beside it, in the theme\'s colour', { skip }, async () => {
  await page.evaluate(() => { window.badges({ upcoming: 3, rules: 2 }); window.choose('history') })
  await page.waitForTimeout(50)
  const filters = await look('#filters .ik-filter-toolbar__count')
  assert.notEqual(filters.background, 'rgba(0, 0, 0, 0)', 'the Filters count is filled')
  for (const index of [0, 1]) assert.deepEqual(await look('#views .ik-segments__badge', index), filters, `segment badge ${index}`)
  assert.deepEqual([filters.background, filters.color], ['rgb(124, 92, 255)', 'rgb(11, 8, 32)'], 'the theme\'s brand colour (the fixture\'s #7c5cff on #0b0820)')
  assert.deepEqual(await look('#icons .ik-segments__badge'), await look('#filters-icon .ik-filter-toolbar__count--badge'), 'on an icon\'s corner, the funnel\'s corner count')
})

test('a badgeLabel without a badge to show names nothing: the radio and its title keep the label alone', { skip }, async () => {
  const cards = await page.evaluate(() => {
    const radio = document.querySelectorAll('#icons [role="radio"]')[1]
    return { name: radio.getAttribute('aria-label'), title: radio.getAttribute('title'), badge: !!radio.querySelector('.ik-segments__badge') }
  })
  assert.deepEqual(cards, { name: 'Cards', title: 'Cards', badge: false })
})

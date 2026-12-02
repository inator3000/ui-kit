import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// A segment can carry a badge: what wants attention behind it (a view
// switch's "Upcoming 3", what is overdue). It is drawn as the tab bar's
// badge, a filled pill with the figure, whichever segment is chosen; it is
// part of the radio's accessible name ("Upcoming, 3"); at 0 or '' there is
// none, and it follows the option as it changes.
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
      assert.equal(badge.color, 'rgb(255, 255, 255)', 'a white figure')
    }
  }
})

test('a badge is part of the radio\'s name; a segment without one keeps its label alone', { skip }, async () => {
  await page.evaluate(() => window.badges({ upcoming: 3, rules: 12 }))
  await page.waitForTimeout(30)
  assert.equal(await page.getByRole('radio', { name: 'Upcoming, 3', exact: true }).count(), 1)
  assert.equal(await page.getByRole('radio', { name: 'Rules, 12', exact: true }).count(), 1)
  assert.equal(await page.getByRole('radio', { name: 'History', exact: true }).count(), 1)
})

test('a badge follows the option: none at 0 or an empty text, back when there is something again', { skip }, async () => {
  await page.evaluate(() => window.badges({ upcoming: 0, rules: '' }))
  await page.waitForTimeout(30)
  assert.deepEqual(await shown(), [null, null, null])
  assert.equal(await page.getByRole('radio', { name: 'Upcoming', exact: true }).count(), 1)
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

test('an icon shown alone carries its badge on its corner, the square kept', { skip }, async () => {
  const seen = await page.evaluate(() => {
    const radio = document.querySelector('#icons [role="radio"]')
    const r = radio.getBoundingClientRect(), b = radio.querySelector('.ik-segments__badge').getBoundingClientRect()
    return { width: r.width, height: r.height, name: radio.getAttribute('aria-label'), corner: b.right > r.right - 12 && b.top < r.top + 12 }
  })
  assert.equal(seen.width, 36)
  assert.equal(seen.height, 36)
  assert.equal(seen.name, 'Rows, 4')
  assert.ok(seen.corner, 'on the top right corner')
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// A segment can carry a count (a list's status filter: "Active 61"): drawn
// after the label, part of the radio's accessible name ("Active, 61"), and
// in a width reserved for `countDigits` digits (3 by default), so a count
// that changes moves nothing in the toolbar.
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', { entry: '../fixtures/v2-segment-count-page.mjs' })
  await page.waitForSelector('#status')
})
after(closeBrowser)

const widths = () => page.evaluate(() => [...document.querySelectorAll('#status [role="radio"]')].map(r => Math.round(r.getBoundingClientRect().width * 100) / 100))

test('a segment\'s count is drawn after its label and is part of the radio\'s accessible name', { skip }, async () => {
  assert.equal(await page.getByRole('radio', { name: 'Active, 5' }).count(), 1)
  assert.equal(await page.getByRole('radio', { name: 'All, 7' }).count(), 1)
  const seen = await page.evaluate(() => {
    const count = document.querySelector('#status [role="radio"] .ik-segments__count')
    return { text: count?.textContent.trim(), figures: count && getComputedStyle(count).fontVariantNumeric }
  })
  assert.equal(seen.text, '5')
  assert.match(seen.figures ?? '', /tabular-nums/)
  assert.equal(await page.locator('#plain .ik-segments__count').count(), 0, 'no count, nothing drawn')
  assert.equal(await page.getByRole('radio', { name: 'Tokens', exact: true }).count(), 1)
})

test('a count changing within its reserved digits leaves every segment\'s width as it was', { skip }, async () => {
  assert.equal(await page.locator('#status .ik-segments__count').count(), 3, 'the counts are drawn')
  const before = await widths()
  for (const counts of [{ active: 61, expired: 22, all: 83 }, { active: 100, expired: 0, all: 100 }, { active: 0, expired: 0, all: 0 }, { active: 5, expired: 2, all: 7 }]) {
    await page.evaluate(next => window.counts(next), counts)
    await page.waitForTimeout(50)
    // Within a quarter pixel: half a figure's room on each side rounds to the layout's 1/64 px apart from a whole figure.
    const now = await widths()
    assert.ok(now.every((w, i) => Math.abs(w - before[i]) <= 0.25), `counts ${JSON.stringify(counts)}: ${now} vs ${before}`)
    assert.equal(await page.locator('#status [role="radio"]').first().locator('.ik-segments__count').textContent().then(t => t.trim()), String(counts.active))
  }
})

// The look (Misaka's "Active 61 · Revoked 7 · All 68"): the count in the
// label's face, 4px after it, the two centred together in the segment
// whatever room is kept for more digits, and the pressed fill exactly the
// segment's.
test('label and count are one centred group in the label\'s face, 4px apart; the pressed fill is the segment', { skip }, async () => {
  for (const counts of [{ active: 5, expired: 2, all: 7 }, { active: 0, expired: 0, all: 0 }, { active: 61, expired: 22, all: 83 }]) {
    await page.evaluate(next => window.counts(next), counts)
    await page.waitForTimeout(80)
    const seen = await page.evaluate(() => [...document.querySelectorAll('#status [role="radio"]')].map((radio) => {
      const r = radio.getBoundingClientRect(), label = radio.querySelector('.ik-segments__label'), count = radio.querySelector('.ik-segments__count')
      const l = label.getBoundingClientRect(), c = count.getBoundingClientRect()
      return {
        before: l.left - r.left, after: r.right - c.right, gap: c.left - l.right,
        face: getComputedStyle(count).fontFamily === getComputedStyle(label).fontFamily,
        checked: radio.getAttribute('aria-checked') === 'true',
        rect: [r.left, r.top, r.width, r.height],
      }
    }))
    const thumb = await page.evaluate(() => { const t = document.querySelector('#status .ik-segments__thumb').getBoundingClientRect(); return [t.left, t.top, t.width, t.height] })
    for (const one of seen) {
      assert.ok(one.face, 'the count in the label\'s face')
      assert.ok(Math.abs(one.gap - 4) <= 0.6, `4px between label and count: ${one.gap}`)
      assert.ok(Math.abs(one.before - one.after) <= 1, `centred: ${one.before} before, ${one.after} after (${JSON.stringify(counts)})`)
    }
    const pressed = seen.find(one => one.checked).rect
    assert.ok(pressed.every((v, i) => Math.abs(v - thumb[i]) <= 1), `the pressed fill ${thumb} is the segment ${pressed}`)
  }
})

// "61" read as "6 1" when each figure sat in a box a zero wide: the count is
// set as its text is, nothing between its figures.
test('a count\'s figures sit as the face sets them, no gaps between them', { skip }, async () => {
  for (const counts of [{ active: 61, expired: 22, all: 83 }, { active: 111, expired: 7, all: 118 }]) {
    await page.evaluate(next => window.counts(next), counts)
    await page.waitForTimeout(50)
    const seen = await page.evaluate(() => [...document.querySelectorAll('#status .ik-segments__count')].map((count) => {
      const probe = document.createElement('span')
      const style = getComputedStyle(count)
      probe.style.cssText = `position: absolute; white-space: nowrap; font-family: ${style.fontFamily}; font-size: ${style.fontSize}; font-weight: ${style.fontWeight}; letter-spacing: ${style.letterSpacing}`
      probe.textContent = count.textContent
      document.body.append(probe)
      const natural = probe.getBoundingClientRect().width
      probe.remove()
      return { text: count.textContent, width: count.getBoundingClientRect().width, natural }
    }))
    for (const one of seen) assert.ok(Math.abs(one.width - one.natural) <= 0.5, `"${one.text}" ${one.width}px, set naturally ${one.natural}px`)
  }
})

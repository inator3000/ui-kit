import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// SortChip draws one pill: one 1px frame, 28px tall like a SelectChip, the
// field's chip and the arrow inside it with no frames of their own, the arrow
// at its right end past a hairline. A manual order is the glyph and the field.
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', { entry: '../fixtures/v2-sort-chip-page.mjs' })
  await page.waitForSelector('#sorted')
})
after(closeBrowser)

const seen = id => page.evaluate((id) => {
  const root = document.getElementById(id)
  const rect = el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height } }
  const style = el => getComputedStyle(el)
  // A frame shows when its width is set and its colour is not transparent.
  const frame = el => { const s = style(el); return parseFloat(s.borderTopWidth) > 0 && !/rgba\([^)]*,\s*0\)|transparent/.test(s.borderTopColor) ? s.borderTopWidth : 'none' }
  const chip = root.querySelector('.ik-select-chip__button')
  const arrow = root.querySelector('.ik-sort-direction')
  return {
    pill: rect(root), border: style(root).borderTopWidth,
    chip: rect(chip), chipBorder: frame(chip),
    arrow: arrow && rect(arrow), arrowBorder: arrow && frame(arrow),
  }
}, id)

test('one framed pill: the chip and the arrow inside it, frameless, the arrow at its right end', { skip }, async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 600 })
    await page.waitForTimeout(100)
    const one = await seen('sorted')
    assert.equal(one.border, '1px')
    assert.ok(Math.abs(one.pill.height - 28) <= 0.5, `28px tall, ${one.pill.height}`)
    assert.equal(one.chipBorder, 'none', 'the chip has no frame of its own')
    assert.equal(one.arrowBorder, 'none', 'the arrow has no frame of its own')
    for (const inner of [one.chip, one.arrow]) {
      assert.ok(inner.left >= one.pill.left && inner.right <= one.pill.right + 0.5, 'inside the pill horizontally')
      assert.ok(inner.top >= one.pill.top && inner.bottom <= one.pill.bottom + 0.5, 'inside the pill vertically')
    }
    assert.ok(one.arrow.left >= one.chip.right, 'the arrow after the field')
    assert.ok(one.pill.right - one.arrow.right <= 1.5, 'the arrow at the right end')
  }
})

test('a press on the arrow turns the way; a manual order has no arrow', { skip }, async () => {
  const before = await page.getAttribute('#sorted .ik-sort-direction', 'aria-label')
  await page.click('#sorted .ik-sort-direction')
  await page.waitForTimeout(80)
  assert.notEqual(await page.getAttribute('#sorted .ik-sort-direction', 'aria-label'), before)
  const manual = await seen('manual')
  assert.equal(manual.arrow, null)
  assert.ok(manual.pill.right - manual.chip.right <= 1.5, 'the field ends the pill')
})

// A disabled control dims as a whole, its frame with it, as a disabled
// SelectChip does: the pill drawn at .48 once, not its text alone.
test('a disabled pill dims as a whole, once', { skip }, async () => {
  const seen = await page.evaluate(() => {
    // What the eye gets: the product of opacities from the element up.
    const shown = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o }
    const root = document.getElementById('off')
    return {
      pill: shown(root),
      glyph: shown(root.querySelector('.ik-sort-chip__glyph')),
      chip: shown(root.querySelector('.ik-select-chip__button')),
      arrow: shown(root.querySelector('.ik-sort-direction')),
      lone: shown(document.getElementById('sorted').querySelector('.ik-select-chip__button')),
    }
  })
  for (const [part, o] of Object.entries({ pill: seen.pill, glyph: seen.glyph, chip: seen.chip, arrow: seen.arrow })) {
    assert.ok(Math.abs(o - 0.48) < 0.01, `${part} at .48, ${o}`)
  }
  assert.equal(seen.lone, 1, 'an enabled pill is not dimmed')
})

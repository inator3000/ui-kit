import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// SortChip draws one pill: one 1px frame, the field's chip and the arrow
// inside it with no frames of their own, the arrow at its right end past a
// hairline. A manual order is the glyph and the field. The pill is as tall as
// the view picker it stands beside, its text that picker's size: a pill a
// head shorter than its neighbour read as a smaller, lesser control.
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

// Beside a SegmentedPicker of its size, or with neither given one: the same
// height and the same text size on a desktop; on a phone, beside the picker's 36px icon squares, a
// pill as tall, its chip and arrow each a 36px target for a finger.
test('as tall as the view picker beside it, its text that picker\'s size; on a phone, 36px targets', { skip }, async () => {
  for (const width of [1280, 390, 360]) {
    await page.setViewportSize({ width, height: 600 })
    await page.waitForTimeout(150)
    for (const size of ['small', 'medium', 'default']) {
      const pair = await page.evaluate((id) => {
        const root = document.getElementById(id)
        const h = el => el.getBoundingClientRect().height
        const pill = root.querySelector('.ik-sort-chip')
        const picker = root.querySelector('.ik-segments')
        const chip = pill.querySelector('.ik-select-chip__button')
        const arrow = pill.querySelector('.ik-sort-direction')
        return {
          pill: h(pill), picker: h(picker),
          pillFont: getComputedStyle(pill.querySelector('.ik-select-chip__label')).fontSize,
          pickerFont: getComputedStyle(picker.querySelector('.ik-segments__label')).fontSize,
          chip: h(chip), arrow: h(arrow), arrowWidth: arrow.getBoundingClientRect().width,
        }
      }, `pair-${size}`)
      const at = `${size} at ${width}`
      assert.ok(Math.abs(pair.pill - pair.picker) <= 0.5, `${at}: the pill ${pair.pill}px, the picker ${pair.picker}px`)
      assert.equal(pair.pillFont, pair.pickerFont, `${at}: the text's size`)
      if (width < 768) {
        for (const [part, value] of Object.entries({ chip: pair.chip, arrow: pair.arrow, 'arrow width': pair.arrowWidth })) {
          assert.ok(value >= 36 - 0.5, `${at}: the ${part} a 36px target, ${value}`)
        }
      }
    }
  }
})

// The phone's 36px pill takes no more room across than its size's: a small
// pill sorted by Added with its arrow and a picker's three icons share the
// 242px a 320px phone's toolbar line has (thinginator's Things), as the 28px
// pill did. With the medium's glyph and insides the picker went under it.
test('on a phone a small pill and three icons share a 320px phone\'s toolbar line', { skip }, async () => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 600 })
    await page.waitForTimeout(150)
    const seen = await page.evaluate(async () => {
      await document.fonts.load('700 12.5px "JetBrains Mono"')
      const root = document.getElementById('pair-narrow')
      const box = el => el.getBoundingClientRect()
      const pill = box(root.querySelector('.ik-sort-chip'))
      const picker = box(root.querySelector('.ik-segments'))
      return { pill: [pill.top, pill.right, pill.height], picker: [picker.top, picker.left, picker.height] }
    })
    assert.ok(Math.abs(seen.pill[0] - seen.picker[0]) <= 0.5, `${width}: one line, the pill at ${seen.pill[0]}, the picker at ${seen.picker[0]}`)
    assert.ok(seen.picker[1] >= seen.pill[1], `${width}: the picker after the pill`)
    assert.ok(Math.abs(seen.pill[2] - 36) <= 0.5 && Math.abs(seen.picker[2] - 36) <= 0.5, `${width}: both 36px`)
  }
})

// The pill reads as two ends around the field: the glyph's end before it and
// the arrow's end past the hairline are the same width, each icon at its
// end's centre. A glyph pressed against the field while the arrow sat in a
// wider end looked lopsided, the arrow crowded off on its own.
test('the glyph\'s end and the arrow\'s end are as wide, each icon at its centre', { skip }, async () => {
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 600 })
    await page.waitForTimeout(150)
    for (const id of ['sorted', 'pair-small', 'pair-medium', 'pair-default', 'pair-narrow']) {
      const ends = await page.evaluate(async (id) => {
        await document.fonts.load('700 12.5px "JetBrains Mono"')
        const root = document.getElementById(id)
        const pill = root.matches('.ik-sort-chip') ? root : root.querySelector('.ik-sort-chip')
        const box = el => el.getBoundingClientRect()
        const centre = el => { const r = box(el); return r.left + r.width / 2 }
        const p = box(pill)
        const field = box(pill.querySelector('.ik-select-chip__button'))
        const hairline = box(pill.querySelector('.ik-sort-chip__divider'))
        return {
          glyphEnd: field.left - p.left,
          arrowEnd: p.right - field.right,
          glyphAt: centre(pill.querySelector('.ik-sort-chip__glyph')) - p.left,
          arrowAt: p.right - centre(pill.querySelector('.ik-sort-direction svg')),
          hairline: hairline.left - field.right,
        }
      }, id)
      const at = `${id} at ${width}`
      assert.ok(Math.abs(ends.glyphEnd - ends.arrowEnd) <= 0.5, `${at}: the glyph's end ${ends.glyphEnd}px, the arrow's ${ends.arrowEnd}px`)
      assert.ok(Math.abs(ends.glyphAt - ends.glyphEnd / 2) <= 0.75, `${at}: the glyph at ${ends.glyphAt}px of its ${ends.glyphEnd}px end`)
      assert.ok(Math.abs(ends.arrowAt - ends.arrowEnd / 2) <= 0.75, `${at}: the arrow at ${ends.arrowAt}px of its ${ends.arrowEnd}px end`)
      assert.ok(Math.abs(ends.hairline) <= 0.5, `${at}: the hairline where the field ends, ${ends.hairline}px past it`)
    }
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

// The field's highlight is the whole left part, the ⇅ glyph's end with it:
// one inset that follows the pill's left curve and stops at the hairline,
// lit under a pointer, while pressed, while the list is open and on keyboard
// focus. A highlight that started at the field's text left the glyph out on
// its own, as if it were a third control. The arrow lights up on its own.
// Read once its 120ms fade is over.
const highlight = async () => { await page.waitForTimeout(200); return lit() }
const lit = () => page.evaluate(() => {
  const pill = document.getElementById('sorted')
  const button = pill.querySelector('.ik-select-chip__button')
  const glyph = pill.querySelector('.ik-sort-chip__glyph').getBoundingClientRect()
  const hairline = pill.querySelector('.ik-sort-chip__divider').getBoundingClientRect()
  const outer = pill.getBoundingClientRect()
  const at = button.getBoundingClientRect()
  const lit = getComputedStyle(button, '::before')
  const left = at.left + parseFloat(lit.left)
  const top = at.top + parseFloat(lit.top)
  const box = { left, top, right: left + parseFloat(lit.width), bottom: top + parseFloat(lit.height) }
  const alpha = (/rgba?\(([^)]+)\)/.exec(lit.backgroundColor)?.[1].split(',')[3] ?? '1').trim()
  return {
    lit: lit.content !== 'none' && lit.backgroundColor !== 'transparent' && parseFloat(alpha) > 0,
    ring: lit.outlineStyle !== 'none' && parseFloat(lit.outlineWidth) > 0,
    covers: box.left <= glyph.left && box.right >= glyph.right && box.top <= glyph.top && box.bottom >= glyph.bottom,
    inset: [box.left - outer.left, box.top - outer.top, outer.bottom - box.bottom].map(n => Math.round(n * 2) / 2),
    toHairline: Math.abs(box.right - hairline.left) <= 0.5,
    curve: parseFloat(lit.borderTopLeftRadius) >= (box.bottom - box.top) / 2 && parseFloat(lit.borderBottomLeftRadius) >= (box.bottom - box.top) / 2,
    square: parseFloat(lit.borderTopRightRadius) === 0,
    glyphHit: document.elementFromPoint(glyph.left + glyph.width / 2, glyph.top + glyph.height / 2) === button,
  }
})

test('the field\'s highlight covers the ⇅ glyph as one inset on the pill\'s left curve, hovered, pressed, open and focused', { skip }, async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 700 })
    await page.waitForTimeout(150)
    const glyph = await page.locator('#sorted .ik-sort-chip__glyph').boundingBox()
    const x = glyph.x + glyph.width / 2
    const y = glyph.y + glyph.height / 2
    await page.mouse.move(1, 1)
    const rest = await highlight()
    assert.equal(rest.lit, false, `${width}: at rest nothing is lit`)
    assert.equal(rest.glyphHit, true, `${width}: a pointer on the glyph is on the field`)
    const states = {}
    await page.mouse.move(x, y)
    states.hover = await highlight()
    await page.mouse.down()
    states.pressed = await highlight()
    await page.mouse.up()
    await page.waitForSelector('#sorted .ik-select-chip--open')
    states.open = await highlight()
    await page.keyboard.press('Escape')
    await page.waitForSelector('#sorted .ik-select-chip--open', { state: 'detached' })
    await page.mouse.move(1, 1)
    await page.waitForTimeout(350)
    await page.evaluate(() => document.querySelector('#sorted .ik-select-chip__button').blur())
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#sorted .ik-select-chip__button')), true)
    states.focus = await highlight()
    for (const [state, seen] of Object.entries(states)) {
      const at = `${state} at ${width}`
      assert.equal(seen.lit, true, `${at}: lit`)
      assert.equal(seen.covers, true, `${at}: over the glyph`)
      assert.deepEqual(seen.inset, [2, 2, 2], `${at}: 2px in from the pill's edge`)
      assert.equal(seen.curve, true, `${at}: its left end round, as the pill's`)
      assert.equal(seen.toHairline, true, `${at}: up to the hairline`)
      assert.equal(seen.square, true, `${at}: square at the hairline, the arrow apart`)
    }
    assert.equal(states.focus.ring, true, `${width}: the keyboard's focus rings the inset`)
    await page.evaluate(() => document.activeElement.blur())
  }
})

// After a click the field keeps the focus, and Chromium can make it
// `:focus-visible` on a later key, Shift alone included: the ring and the
// fill are the keyboard's, so while the last input was a pointer
// (`data-inator-modality="pointer"`) the focused field shows neither
// (modality.css). The state is set here as it stands then: the field
// `:focus-visible` (reached with Tab), the last input a pointer.
test('a focused field shows no ring and no fill while the last input was a pointer', { skip }, async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 700 })
    await page.waitForTimeout(150)
    await page.mouse.move(1, 1)
    await page.evaluate(() => document.activeElement?.blur())
    await page.focus('#manual .ik-select-chip__button')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    const focused = () => page.evaluate(() => document.activeElement.matches('#sorted .ik-select-chip__button:focus-visible'))
    // #manual follows #sorted's arrow: back to #sorted's field.
    for (let step = 0; step < 4 && !(await focused()); step++) await page.keyboard.press('Shift+Tab')
    assert.equal(await focused(), true, `${width}: the field focused by the keyboard`)
    const keyboard = await highlight()
    assert.deepEqual([keyboard.ring, keyboard.lit], [true, true], `${width}: the keyboard's focus rings and lights it`)
    await page.evaluate(() => { document.documentElement.dataset.inatorModality = 'pointer' })
    const pointer = await highlight()
    assert.equal(await focused(), true)
    assert.deepEqual([pointer.ring, pointer.lit], [false, false], `${width}: the last input a pointer: no ring, no fill`)
    await page.evaluate(() => document.activeElement.blur())
  }
})

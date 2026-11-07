import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 ToneChip's geometry is its contract: a pill 24px tall (20 when
// compact) with the word 9px (7px) in from each end, never wrapping, cut
// with an ellipsis where its box ends; the dot 6px before the word; at a
// row's trailing end it is centred on the name. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-tone-chip-page.mjs')
})
after(closeBrowser)

async function geometry(id) {
  return page.evaluate((id) => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const chip = document.querySelector(`#${id}`)
    const style = getComputedStyle(chip)
    const label = chip.querySelector('.ik-chip__label')
    return {
      outer: rect(chip),
      text: rect(document.querySelector(`#${id}-text`)),
      label: { ...rect(label), scrollWidth: label.scrollWidth, clientWidth: label.clientWidth, overflow: getComputedStyle(label).textOverflow },
      leading: rect(chip.querySelector('.ik-chip__leading')),
      dot: rect(chip.querySelector('.ik-chip__dot')),
      radius: style.borderTopLeftRadius,
      fontSize: style.fontSize,
      whiteSpace: style.whiteSpace,
      box: rect(chip.parentElement),
      rowName: rect(document.querySelector(`#${id.replace('-chip', '')}-name`)),
    }
  }, id)
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)

test('a pill 24px tall at 11px type, the word 9px in from each end', { skip }, async () => {
  const plain = await geometry('plain')
  near(plain.outer.height, 24, '24px tall')
  assert.equal(plain.fontSize, '11px')
  assert.equal(plain.radius, '999px', 'a pill')
  near(plain.text.left - plain.outer.left, 10, '9px and the frame in from the left')
  near(plain.outer.right - plain.text.right, 10, 'the same from the right')
  near(plain.text.top + plain.text.height / 2, plain.outer.top + plain.outer.height / 2, 'the word centred')
})

test('compact is 20px at 10px type, the word 7px in', { skip }, async () => {
  const compact = await geometry('compact')
  near(compact.outer.height, 20, '20px tall')
  assert.equal(compact.fontSize, '10px')
  near(compact.text.left - compact.outer.left, 8, '7px and the frame in')
})

test('the dot is 6px, before the word; a glyph in its place is 12px', { skip }, async () => {
  const dot = await geometry('dot')
  near(dot.dot.width, 6, 'the dot')
  near(dot.dot.height, 6, 'round')
  near(dot.text.left - dot.dot.right, 6, '6px before the word')
  near(dot.dot.top + 3, dot.outer.top + dot.outer.height / 2, 'centred on the chip')
  const glyph = await geometry('glyph')
  near(glyph.leading.width, 12, 'a glyph is 12px')
  near(glyph.text.left - glyph.leading.right, 5, '5px before the word when compact')
})

test('a long word never wraps: the chip ends where its box does and the word is cut with an ellipsis', { skip }, async () => {
  const long = await geometry('long')
  assert.equal(long.whiteSpace, 'nowrap')
  near(long.outer.height, 20, 'still one line')
  assert.ok(long.outer.right <= long.box.right + 1, `no wider than its box: ${long.outer.right} vs ${long.box.right}`)
  assert.ok(long.label.scrollWidth > long.label.clientWidth, 'the word is cut')
  assert.equal(long.label.overflow, 'ellipsis')
})

test('at a row\'s trailing end it is centred on the name', { skip }, async () => {
  const row = await geometry('row-chip')
  near(row.outer.top + row.outer.height / 2, row.rowName.top + row.rowName.height / 2, 'centred on the name')
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// A multi-select ComboBox with `collapseChips` keeps to one line: the chips
// that fit, then "+N" for the rest, so a field with seven values is as tall
// as one with none and the row it sits in does not grow. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-combobox-collapse-page.mjs')
})
after(closeBrowser)

const labels = ['Server', 'RAM', 'Motherboard', 'GPU', 'CPU', 'HDD', 'SSD (this class)']

// What the user sees in the control: its height, the chips drawn inside it
// (left to right), the "+N" chip's words and tooltip, and whether anything
// spills past the control's edge or onto a second line.
const state = (field = '#f-collapse') => page.evaluate(field => {
  const control = document.querySelector(`${field} .ik-combo`)
  const box = control.getBoundingClientRect()
  const seen = [...control.querySelectorAll('.ik-combo__chip')]
    .filter(chip => chip.checkVisibility({ visibilityProperty: true }))
    .map(chip => ({ chip, rect: chip.getBoundingClientRect() }))
    .sort((a, b) => Math.round(a.rect.top) - Math.round(b.rect.top) || a.rect.left - b.rect.left)
  const more = seen.find(({ chip }) => chip.textContent.trim().startsWith('+'))
  const chips = seen.filter(item => item !== more)
  const input = control.querySelector('input').getBoundingClientRect()
  return {
    height: Math.round(box.height),
    shown: chips.map(({ chip }) => chip.querySelector('.ik-combo__chip-label').textContent),
    cut: chips.map(({ chip }) => { const label = chip.querySelector('.ik-combo__chip-label'); return label.scrollWidth > label.clientWidth }),
    more: more ? more.chip.querySelector('[aria-hidden="true"]')?.textContent.trim() ?? more.chip.textContent.trim() : null,
    moreTitle: more ? more.chip.title : null,
    lines: new Set(seen.map(({ rect }) => Math.round(rect.top))).size,
    inside: seen.every(({ rect }) => rect.left >= box.left - 0.5 && rect.right <= input.left + 0.5),
    inputWidth: Math.round(input.width),
  }
}, field)
const setWidth = async width => {
  await page.evaluate(width => { window.fixture.width.value = width }, width)
  await page.waitForTimeout(100)
}
const setValue = async count => {
  await page.evaluate(count => { window.fixture.value.value = window.fixture.all.slice(0, count) }, count)
  await page.waitForTimeout(100)
}
const textHeight = () => page.evaluate(() => Math.round(document.querySelector('#f-text .ik-control').getBoundingClientRect().height))

test('narrow: the control is as tall with seven chips as with one or none, as tall as a text field', { skip }, async () => {
  await setWidth(320)
  const heights = []
  for (const count of [0, 1, 7]) {
    await setValue(count)
    const now = await state()
    heights.push(now.height)
    assert.equal(now.lines, count ? 1 : 0, `${count} chosen: one line of chips`)
  }
  const text = await textHeight()
  assert.deepEqual(heights, [text, text, text], 'no chosen value grows the control')
})

test('"+N" counts the values not drawn and names them, in order, for a pointer and a screen reader', { skip }, async () => {
  await setWidth(320)
  await setValue(7)
  const now = await state()
  assert.ok(now.shown.length >= 1 && now.shown.length < 7, `some chips, not all: ${now.shown}`)
  assert.deepEqual(now.shown, labels.slice(0, now.shown.length), 'the first values chosen are the ones drawn')
  const hidden = labels.slice(now.shown.length)
  assert.equal(now.more, `+${hidden.length}`)
  assert.equal(now.moreTitle, `${hidden.length} more: ${hidden.join(', ')}`)
  assert.ok(now.inside, 'every chip ends before the input')
  const tree = await page.locator('#f-collapse .ik-combo__field').ariaSnapshot()
  assert.ok(tree.includes(`${hidden.length} more: ${hidden.join(', ')}`), `the hidden names are read out: ${tree}`)
  assert.ok(!tree.includes(`+${hidden.length}`), 'and the "+N" glyphs are not read as well')
})

test('wider shows more chips, wide enough all of them and no "+N"; narrower shows fewer again', { skip }, async () => {
  await setValue(7)
  await setWidth(320)
  const narrow = await state()
  await setWidth(560)
  const wider = await state()
  assert.ok(wider.shown.length > narrow.shown.length, `${wider.shown.length} chips at 560px, ${narrow.shown.length} at 320px`)
  assert.equal(wider.more, `+${7 - wider.shown.length}`)
  await setWidth(1100)
  const wide = await state()
  assert.deepEqual(wide.shown, labels, 'every chip')
  assert.equal(wide.more, null, 'nothing left for "+N"')
  await setWidth(320)
  assert.deepEqual((await state()).shown, narrow.shown, 'back as it was')
})

test('very narrow: one chip, cut with an ellipsis, then "+6", on the line, the input still there', { skip }, async () => {
  await setValue(7)
  await setWidth(190)
  const now = await state()
  assert.equal(now.shown.length, 1, `one chip: ${now.shown}`)
  assert.equal(now.more, '+6')
  assert.equal(now.lines, 1)
  assert.ok(now.inside, 'the chip and "+6" end before the input')
  assert.ok(now.inputWidth >= 60, `room to type: ${now.inputWidth}px`)
  assert.equal(now.height, await textHeight())
  await setValue(1)
  await setWidth(140)
  const alone = await state()
  assert.deepEqual(alone.shown, ['Server'])
  assert.equal(alone.more, null)
})

test('open, it stays one line; a ticked option unticked in the list leaves the chips; Backspace takes the last value, hidden or not', { skip }, async () => {
  await setWidth(320)
  await setValue(7)
  const before = await state()
  await page.click('#collapse-combo')
  await page.waitForTimeout(200)
  assert.equal((await state()).height, before.height, 'open, the same height')
  await page.click('.ik-combo__option >> text=Server')
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => window.fixture.value.value), ['ram', 'board', 'gpu', 'cpu', 'hdd', 'ssd'])
  assert.equal((await state()).shown[0], 'RAM', 'its chip went')
  await page.keyboard.press('Backspace')
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => window.fixture.value.value), ['ram', 'board', 'gpu', 'cpu', 'hdd'])
  const after = await state()
  const hidden = labels.slice(1, 6).slice(after.shown.length)
  assert.equal(after.more, hidden.length ? `+${hidden.length}` : null)
  assert.equal(after.height, before.height)
  await page.keyboard.press('Escape')
})

test('a chip added re-measures at once: "+N" grows by one, the height stays', { skip }, async () => {
  await setWidth(320)
  await setValue(6)
  const six = await state()
  await page.evaluate(() => { window.fixture.value.value = [...window.fixture.value.value, 'ssd'] })
  const seven = await until(page, () => document.querySelector('#f-collapse .ik-combo__more')?.title ?? null, `${7 - six.shown.length} more: ${labels.slice(six.shown.length).join(', ')}`)
  assert.equal(seven, `${7 - six.shown.length} more: ${labels.slice(six.shown.length).join(', ')}`)
  assert.equal((await state()).height, six.height)
})

test('a label is named as written, `$&` and all', { skip }, async () => {
  await setWidth(320)
  await page.evaluate(() => { window.fixture.value.value = [...window.fixture.all, 'nic'] })
  await page.waitForTimeout(100)
  const now = await state()
  const hidden = [...labels, 'Q&A $& card'].slice(now.shown.length)
  assert.equal(now.moreTitle, `${hidden.length} more: ${hidden.join(', ')}`)
})

test('without collapseChips the chips still wrap onto more lines, as before', { skip }, async () => {
  const wrapped = await state('#f-wrap')
  assert.deepEqual(wrapped.shown, labels, 'every chip drawn')
  assert.equal(wrapped.more, null)
  assert.ok(wrapped.lines > 1, `wrapped: ${wrapped.lines} lines`)
  assert.ok(wrapped.height > await textHeight(), 'taller than one line')
})

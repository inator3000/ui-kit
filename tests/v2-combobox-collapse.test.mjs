import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// A multi-select ComboBox keeps to one line, `wrapChips` the way back: the
// chips that fit, then "+N" for the rest, so a field with seven values is as
// tall as one with none and the row it sits in does not grow. Chromium.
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

test('narrowing: fewer chips, then one cut with "…", then "+7" alone naming all seven; one line throughout', { skip }, async () => {
  await setValue(7)
  const seen = []
  for (let width = 300; width >= 100; width -= 5) {
    await setWidth(width)
    seen.push({ width, ...await page.evaluate(() => {
      const labels = [...document.querySelectorAll('#f-collapse .ik-combo__chip-label')].filter(label => label.checkVisibility({ visibilityProperty: true }))
      return { least: Math.min(...labels.map(label => label.clientWidth)) }
    }), ...await state() })
  }
  const text = await textHeight()
  for (const now of seen) {
    assert.equal(now.height, text, `${now.width}px: one line's height`)
    assert.ok(now.inside, `${now.width}px: every chip ends before the input`)
    assert.equal(now.more, now.shown.length < 7 ? `+${7 - now.shown.length}` : null, `${now.width}px: "+N" counts the rest`)
    assert.equal(now.moreTitle, `${7 - now.shown.length} more: ${labels.slice(now.shown.length).join(', ')}`, `${now.width}px: and names them`)
    if (now.shown.length) assert.ok(now.least >= 20, `${now.width}px: a chip drawn shows a few letters at least (${now.least}px)`)
  }
  for (let i = 1; i < seen.length; i += 1) assert.ok(seen[i].shown.length <= seen[i - 1].shown.length, `${seen[i].width}px: no more chips than wider`)
  assert.ok(seen.some(now => now.shown.length === 1 && now.cut[0]), 'somewhere one chip, cut with "…", beside "+6"')
  assert.deepEqual(seen.at(-1).shown, [], '100px: no chip')
  assert.equal(seen.at(-1).more, '+7')
})

test('one value narrowing: its chip whole, then cut with "…" and no "+N" beside it, then "+1" alone naming it', { skip }, async () => {
  await setValue(1)
  const seen = []
  for (let width = 220; width >= 90; width -= 5) {
    await setWidth(width)
    seen.push({ width, ...await state() })
  }
  for (const now of seen) {
    assert.equal(now.height, await textHeight(), `${now.width}px: one line's height`)
    if (now.shown.length) assert.equal(now.more, null, `${now.width}px: the chip alone, no "+N"`)
    else assert.equal(now.moreTitle, '1 more: Server', `${now.width}px: "+1" names it`)
  }
  assert.deepEqual(seen[0].shown, ['Server'])
  assert.equal(seen[0].cut[0], false, 'wide: whole')
  assert.ok(seen.some(now => now.shown.length === 1 && now.cut[0]), 'somewhere cut with "…"')
  assert.equal(seen.at(-1).more, '+1', '90px: "+1" alone')
})

test('with focus the input has 60px to type in and the chips give way; without, they may use that room; the height stays', { skip }, async () => {
  await setValue(7)
  const pairs = []
  for (const width of [320, 280, 240, 220, 200, 180, 160]) {
    await setWidth(width)
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.waitForTimeout(50)
    const before = await state()
    await page.focus('#collapse-combo')
    await page.waitForTimeout(50)
    const typing = await state()
    pairs.push({ width, before, typing })
    assert.ok(typing.inputWidth >= 60, `${width}px, focused: room to type (${typing.inputWidth}px)`)
    assert.ok(typing.shown.length <= before.shown.length, `${width}px: no more chips with focus`)
    assert.equal(typing.height, before.height, `${width}px: the same height`)
    assert.equal(typing.more, typing.shown.length < 7 ? `+${7 - typing.shown.length}` : null)
  }
  assert.ok(pairs.some(({ before, typing }) => typing.shown.length < before.shown.length), 'somewhere focus takes a chip\'s room for typing')
  await page.evaluate(() => document.activeElement?.blur?.())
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

test('in a row that sizes its field to content, the chips do not size the control: one value or seven, the same width, no layout loop', { skip }, async () => {
  // On one line the chips' widths added up to the control's own width, so a
  // field sized to its content took them all first, was measured, lost the
  // chips past "+N" and narrowed again: the page laid out twice (the
  // browser's "ResizeObserver loop") and the row moved.
  const width = () => page.evaluate(() => Math.round(document.querySelector('#f-row .ik-combo').getBoundingClientRect().width))
  await page.evaluate(() => { window.errors.length = 0; window.fixture.inGrid.value = window.fixture.all.slice(0, 1) })
  await page.waitForTimeout(150)
  const one = await width()
  await page.evaluate(() => { window.fixture.inGrid.value = [...window.fixture.all] })
  await page.waitForTimeout(150)
  assert.equal(await width(), one, 'as wide with seven values as with one')
  assert.ok((await state('#f-row')).more, 'the rest behind "+N"')
  await page.evaluate(() => { window.fixture.gridWidth.value = 300 })
  await page.waitForTimeout(150)
  assert.ok(await width() < one, 'and narrower with its row')
  assert.deepEqual(await page.evaluate(() => window.errors.filter(message => /ResizeObserver/.test(message))), [], 'no layout loop')
})

test('with wrapChips the chips wrap onto more lines, the control growing', { skip }, async () => {
  const wrapped = await state('#f-wrap')
  assert.deepEqual(wrapped.shown, labels, 'every chip drawn')
  assert.equal(wrapped.more, null)
  assert.ok(wrapped.lines > 1, `wrapped: ${wrapped.lines} lines`)
  assert.ok(wrapped.height > await textHeight(), 'taller than one line')
})

test('a chip’s × is a target a finger hits, and leaves the chip as wide as its label and glyph', { skip }, async () => {
  await page.evaluate(() => { window.fixture.wrapped.value = window.fixture.all.slice(0, 2) })
  await page.waitForTimeout(100)
  const { chip, label, remove, hit, labelHit } = await page.evaluate(() => {
    const chip = document.querySelector('#f-wrap .ik-combo__chip')
    const remove = chip.querySelector('.ik-combo__chip-remove')
    remove.scrollIntoView({ block: 'center' })
    const rect = element => element.getBoundingClientRect().toJSON()
    const box = rect(remove)
    return {
      chip: rect(chip), label: rect(chip.querySelector('.ik-combo__chip-label')), remove: box,
      hit: remove.contains(document.elementFromPoint(box.right - 1, box.bottom - 2)),
      labelHit: (label => label.contains(document.elementFromPoint(rect(label).right - 1, rect(label).top + 2)))(chip.querySelector('.ik-combo__chip-label')),
    }
  })
  assert.ok(remove.width >= 24 && remove.height >= 24, `the × is ${remove.width}×${remove.height}`)
  assert.equal(hit, true, 'its corner is the button too')
  assert.equal(labelHit, true, 'a press on the end of the label is not a press on the ×')
  assert.ok(Math.abs(chip.width - (label.width + 35)) <= 1, `the chip is ${chip.width} wide over a label of ${label.width}`)
})

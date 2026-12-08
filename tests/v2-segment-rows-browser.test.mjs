import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage, settled, slowMotion, until } from './support/browser.mjs'

// A SegmentedPicker on more than one row (`columns`, `phoneColumns`): a
// date's six qualifiers do not fit a phone's row, so they go three to a row.
// The thumb raises the chosen segment alone, on its row, and slides there
// from the other row. Before 3.1.0 it was measured across only, pinned to
// the picker's top and bottom, and on two rows it raised a segment of each
// (familyinator's Edit marriage, «Between» chosen: «About» raised as well).
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="core.css"><body>', { entry: '../fixtures/v2-segment-rows-page.mjs' })
  await page.waitForSelector('#small')
})
after(closeBrowser)

const seen = id => page.evaluate((id) => {
  const root = document.getElementById(id)
  const rect = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(v => Math.round(v * 10) / 10) }
  const radios = [...root.querySelectorAll('[role="radio"]')]
  return {
    thumb: rect(root.querySelector('.ik-segments__thumb')),
    radios: radios.map(rect),
    chosen: radios.findIndex(radio => radio.getAttribute('aria-checked') === 'true'),
  }
}, id)

async function at(width) {
  await page.setViewportSize({ width, height: 720 })
  await settled(page, 120)
}

/** The tops of the rows the radios sit on, in order, and how many radios each has. */
function rows(one) {
  const tops = []
  for (const [, top] of one.radios) {
    const row = tops.find(r => Math.abs(r.top - top) <= 1)
    if (row) row.count += 1
    else tops.push({ top, count: 1 })
  }
  return tops.map(row => row.count)
}

function assertThumbOnChosen(one, where) {
  const chosen = one.radios[one.chosen]
  assert.ok(chosen.every((v, i) => Math.abs(v - one.thumb[i]) <= 1), `${where}: the thumb ${one.thumb} is the chosen segment ${chosen}`)
  // No other segment is under it: on two rows the old thumb ran from the first row's top to the last row's bottom.
  for (const [index, [left, top, width, height]] of one.radios.entries()) {
    if (index === one.chosen) continue
    const overlapX = Math.min(left + width, one.thumb[0] + one.thumb[2]) - Math.max(left, one.thumb[0])
    const overlapY = Math.min(top + height, one.thumb[1] + one.thumb[3]) - Math.max(top, one.thumb[1])
    assert.ok(overlapX <= 1 || overlapY <= 1, `${where}: segment ${index} ${[left, top, width, height]} is not under the thumb ${one.thumb}`)
  }
}

const slid = id => until(page, id => document.querySelector(`#${id} .ik-segments__thumb`).getAnimations().length, 0, { arg: id })

test('columns: three to a row at any width, the thumb under the chosen segment alone, on its row', { skip }, async () => {
  for (const width of [1280, 390]) {
    await at(width)
    const one = await seen('columns')
    assert.deepEqual(rows(one), [3, 3], `columns at ${width}: two rows of three`)
    assert.equal(one.chosen, 4, 'Between is chosen')
    assertThumbOnChosen(one, `columns at ${width}`)
    const small = await seen('small')
    assert.deepEqual(rows(small), [2, 2, 2], `small at ${width}: three rows of two`)
    assertThumbOnChosen(small, `small at ${width}`)
  }
})

test('choosing a segment on the other row slides the thumb to that row; the arrows keep their order across rows', { skip }, async () => {
  await at(1280)
  const sliding = await slowMotion(page, async () => {
    await page.locator('#columns').getByRole('radio', { name: 'Exact', exact: true }).click()
    return until(page, () => document.querySelector('#columns .ik-segments__thumb').getAnimations().some(a => a.playState === 'running'), true)
  })
  assert.ok(sliding, 'the thumb is on its way to the first row')
  await slid('columns')
  let one = await seen('columns')
  assert.equal(one.chosen, 0)
  assertThumbOnChosen(one, 'Exact chosen')
  // ArrowRight from the end of the first row goes to the start of the second, as it did on one row.
  await page.locator('#columns').getByRole('radio', { name: 'Before', exact: true }).click()
  await page.keyboard.press('ArrowRight')
  await slid('columns')
  one = await seen('columns')
  assert.equal(one.chosen, 3, 'After, the next segment, is chosen')
  assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), 'After', 'and focused')
  assertThumbOnChosen(one, 'After chosen by ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await slid('columns')
  one = await seen('columns')
  assert.equal(one.chosen, 2, 'ArrowLeft goes back to Before, on the first row')
  assertThumbOnChosen(one, 'Before chosen by ArrowLeft')
})

test('phoneColumns: three to a row up to 767px, one row above it, the thumb on the chosen segment at each', { skip }, async () => {
  await page.evaluate(() => { window.models.phone = 'between' })
  for (const [width, expected] of [[390, [3, 3]], [767, [3, 3]], [768, [6]], [1280, [6]], [412, [3, 3]]]) {
    await at(width)
    const one = await seen('phone')
    assert.deepEqual(rows(one), expected, `phone at ${width}`)
    assertThumbOnChosen(one, `phone at ${width}`)
  }
  // Three to a row read as three segments do, not at the density for four or more to a row.
  await at(390)
  const face = id => page.evaluate(id => getComputedStyle(document.querySelector(`#${id} [role="radio"]`)).fontSize, id)
  assert.equal(await face('phone'), '13px', 'phoneColumns 3 at 390: the medium size\'s 13px')
  assert.equal(await face('small'), '12.5px', 'small, two to a row, at 390: the small size\'s 12.5px')
})

test('with reduced motion the thumb goes to the other row without a slide', { skip }, async () => {
  await at(1280)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  try {
    await page.evaluate(() => { window.models.columns = 'range' })
    await settled(page, 40)
    await page.locator('#columns').getByRole('radio', { name: 'About', exact: true }).click()
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const running = await page.evaluate(() => document.querySelector('#columns .ik-segments__thumb').getAnimations().length)
    assert.equal(running, 0, 'no transition runs')
    const one = await seen('columns')
    assert.equal(one.chosen, 1)
    assertThumbOnChosen(one, 'About chosen with reduced motion')
  } finally {
    await page.emulateMedia({ reducedMotion: null })
  }
})

import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 controls share one geometry: 36px tall, the field's full width, a
// 9px radius; the boundary is drawn on focus and on an error, and a resting
// pointer changes nothing (the root's #109: hover looked like focus). A
// textarea grows with its lines between its bounds. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-inputs-page.mjs')
})
after(closeBrowser)

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const rect = selector => page.evaluate(s => document.querySelector(s).getBoundingClientRect().toJSON(), selector)
const shadow = selector => page.evaluate(s => getComputedStyle(document.querySelector(s)).boxShadow, selector)

test('every control is 36px tall, as wide as its field, on a 9px radius', { skip }, async () => {
  for (const [id, field] of [['text', 'f-text'], ['number', 'f-number'], ['date', 'f-date'], ['select', 'f-select']]) {
    const control = await rect(`#${field} .ik-control`)
    const box = await rect(`#${field}`)
    near(control.height, 36, `${id} is 36px tall`)
    near(control.left, box.left, `${id} starts at the field's edge`)
    near(control.right, box.right, `${id} ends at the field's edge`)
    assert.equal(await page.evaluate(s => getComputedStyle(document.querySelector(s)).borderTopLeftRadius, `#${field} .ik-control`), '9px')
  }
  const picker = await rect('#segments')
  near(picker.height, 36, 'the segmented picker is as tall as a control')
  const toggle = await rect('#toggle')
  near(toggle.width, 40, 'a toggle is 40 wide')
  near(toggle.height, 22, 'and 22 tall')
  // A Checkbox's and a Radio's attributes land on their input; the box is its sibling.
  const box = await rect('label.ik-check .ik-check__box')
  near(box.width, 16, 'a checkbox is 16px')
  const dot = await rect('label.ik-radio .ik-radio__dot')
  near(dot.width, 16, 'a radio is 16px')
})

test('the boundary shows on focus and on an error; a hover changes nothing', { skip }, async () => {
  const resting = await shadow('#f-text .ik-control')
  await page.hover('#text')
  await page.waitForTimeout(200)
  assert.equal(await shadow('#f-text .ik-control'), resting, 'the pointer over it draws nothing')
  await page.focus('#text')
  await page.waitForTimeout(200)
  const focused = await shadow('#f-text .ik-control')
  assert.notEqual(focused, resting, 'focus draws the ring')
  assert.ok(focused.includes('2px') || focused.split('),').length > 1, 'a ring outside the boundary')
  await page.hover('#f-invalid .ik-control')
  const invalid = await shadow('#f-invalid .ik-control')
  assert.notEqual(invalid, resting, 'an invalid field colours the boundary')
  assert.notEqual(invalid, focused, 'not the focus colour')
  await page.focus('#text')
  await page.keyboard.press('Tab')
  await page.waitForTimeout(100)
})

test('the caption sits 6px over the control, the error 6px under; the date shows its placeholder while empty', { skip }, async () => {
  const label = await rect('#f-text .ik-field__label')
  const control = await rect('#f-text .ik-control')
  near(control.top - label.bottom, 6, 'caption to control')
  const error = await rect('#f-invalid .ik-field__error')
  const invalid = await rect('#f-invalid .ik-control')
  near(error.top - invalid.bottom, 6, 'control to error')
  const placeholder = await page.evaluate(() => {
    const p = document.querySelector('#f-date .ik-date__placeholder')
    return p && getComputedStyle(p).display !== 'none' ? p.textContent : null
  })
  assert.equal(placeholder, 'Pick a date')
})

test('a textarea grows with its lines between minRows and maxRows', { skip }, async () => {
  const two = (await rect('#notes')).height
  await page.fill('#notes', 'a\nb\nc')
  await page.waitForTimeout(100)
  const three = (await rect('#notes')).height
  assert.ok(three > two, `three lines are taller than two (${three} > ${two})`)
  await page.fill('#notes', 'a\nb\nc\nd\ne\nf\ng')
  await page.waitForTimeout(100)
  const capped = (await rect('#notes')).height
  assert.ok(capped > three, 'four lines taller than three')
  assert.ok(capped - three < three - two + 1, 'and no taller than maxRows: the rest scrolls')
})

test('a textarea with preset text inside a Modal opens at its lines, not at minRows', { skip }, async () => {
  await page.fill('#notes', 'a\nb\nc\nd\ne\nf\ng')
  await page.waitForTimeout(100)
  const capped = (await rect('#notes')).height
  // A fit inside the ResizeObserver changes the observed height; done on every notification it is the loop Chromium reports on `window` (not to Playwright's pageerror).
  await page.evaluate(() => { window.resizeErrors = 0; window.addEventListener('error', e => { if (String(e.message).includes('ResizeObserver')) window.resizeErrors += 1 }) })
  await page.click('#open-modal')
  await page.waitForTimeout(500)
  const preset = await rect('#preset')
  near(preset.height, capped, 'six preset lines in a closed dialog: as tall as maxRows once shown')
  assert.equal(await page.evaluate(() => window.resizeErrors), 0, 'no ResizeObserver loop error on open')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => window.fixture.open.value), false)
})

test('a clearable Select reaches null by keyboard: the placeholder is in the list', { skip }, async () => {
  assert.equal(await page.evaluate(() => window.fixture.cleared.value), 'EUR')
  await page.focus('#select-clear')
  await page.keyboard.press('Home')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => window.fixture.cleared.value), null, 'Home lands on the placeholder: null')
  assert.equal(await page.evaluate(() => document.querySelector('#f-clear .ik-select').classList.contains('ik-select--empty')), true, 'the placeholder look')
  await page.keyboard.press('End')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => window.fixture.cleared.value), 'UAH')
  // Not clearable: the placeholder is hidden from the list, so Home stays on the first option.
  await page.focus('#select')
  await page.keyboard.press('End')
  await page.keyboard.press('Home')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => document.querySelector('#select').value), '0', 'the first option, not the placeholder')
})

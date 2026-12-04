import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2's Slider (2.60.0): a native range input in v2's look, so the keyboard,
// a pointer and a finger move it as the browser does, and a screen reader
// hears a slider named by its Field's caption (or aria-label) with its value.
// v-model a number or null (no value yet: the thumb waits in the middle and
// says "Not set"); marks stand under the thumb at their values. Movieinator's
// rating control is the first user.
after(closeBrowser)

const open = (options = {}) => openPage('../fixtures/v2-slider-page.mjs', options)
const values = page => page.evaluate(() => ({ ...window.values }))

test('a slider in a Field is named by the caption and says its value as asked', { skip }, async () => {
  const page = await open()
  const rating = page.getByRole('slider', { name: 'Rating', exact: true })
  assert.equal(await rating.count(), 1)
  assert.equal(await rating.getAttribute('aria-valuetext'), '7 out of 10')
  assert.deepEqual(
    [await rating.getAttribute('min'), await rating.getAttribute('max'), await rating.getAttribute('step'), await rating.inputValue()],
    ['0', '10', '0.5', '7'],
  )
  assert.equal(await page.getByRole('slider', { name: 'Volume', exact: true }).count(), 1, 'or by aria-label')
})

test('the keyboard moves it by its step and to its ends', { skip }, async () => {
  const page = await open()
  const rating = page.getByRole('slider', { name: 'Rating', exact: true })
  await rating.focus()
  await page.keyboard.press('ArrowRight')
  assert.equal((await values(page)).rating, 7.5)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  assert.equal((await values(page)).rating, 6.5)
  await page.keyboard.press('End')
  assert.equal((await values(page)).rating, 10)
  await page.keyboard.press('Home')
  assert.equal((await values(page)).rating, 0)
  assert.equal(await rating.getAttribute('aria-valuetext'), '0 out of 10')
})

test('the Field\'s error describes the slider and is not part of its name', { skip }, async () => {
  const page = await open()
  const rating = page.getByRole('slider', { name: 'Rating', exact: true })
  await rating.focus()
  await page.keyboard.press('Home')
  const error = page.getByText('Rate it 1 or more')
  assert.equal(await error.count(), 1, 'the error shows')
  assert.equal(await page.getByRole('slider', { name: 'Rating', exact: true }).count(), 1, 'the name is the caption alone')
  const described = await rating.getAttribute('aria-describedby')
  assert.ok(described && described === await error.getAttribute('id'), 'described by the error')
  assert.equal(await rating.getAttribute('aria-invalid'), 'true', 'and invalid')
  const colour = () => page.locator('#rating').evaluate(el => getComputedStyle(el.closest('.ik-slider')).getPropertyValue('--ik-slider-color').trim())
  const danger = await colour()
  await page.keyboard.press('End')
  assert.equal(await rating.getAttribute('aria-invalid'), null, 'valid again without the error')
  assert.notEqual(await colour(), danger, 'drawn in the danger colour only while invalid')
})

// Where the thumb's centre is at a value: it travels the input's width less
// one thumb (18px), half a thumb in from each end.
const thumbX = (box, ratio) => box.x + 9 + (box.width - 18) * ratio

test('a press or a tap on the track takes the value there, snapped to the step', { skip }, async () => {
  for (const options of [{}, { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } }]) {
    const page = await open(options)
    const box = await page.locator('#rating').boundingBox()
    const at = { x: thumbX(box, 0.25), y: box.y + box.height / 2 }
    if (options.hasTouch) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.click(at.x, at.y)
    assert.equal((await values(page)).rating, 2.5, options.hasTouch ? 'a tap' : 'a click')
  }
})

test('with no value yet the thumb waits in the middle, says Not set, and the first move sets a value', { skip }, async () => {
  const page = await open()
  const volume = page.getByRole('slider', { name: 'Volume', exact: true })
  assert.equal(await volume.getAttribute('aria-valuetext'), 'Not set')
  assert.equal(await volume.inputValue(), '50')
  assert.equal((await values(page)).volume, null)
  await volume.focus()
  await page.keyboard.press('ArrowRight')
  assert.equal((await values(page)).volume, 51)
  assert.equal(await volume.getAttribute('aria-valuetext'), null, 'then it says the number')
})

test('with no value yet, a press or a tap on the waiting thumb takes the value there', { skip }, async () => {
  for (const options of [{}, { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } }]) {
    const page = await open(options)
    const box = await page.locator('#volume').boundingBox()
    const at = { x: thumbX(box, 0.5), y: box.y + box.height / 2 }
    if (options.hasTouch) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.click(at.x, at.y)
    assert.equal((await values(page)).volume, 50, options.hasTouch ? 'a tap' : 'a click')
    assert.equal(await page.evaluate(() => window.emits.volume), 1, 'once')
  }
})

test('a press that moves a null slider sets its value once; a right-click or a drag from outside sets nothing', { skip }, async () => {
  let page = await open()
  let box = await page.locator('#volume').boundingBox()
  await page.mouse.click(thumbX(box, 0.8), box.y + box.height / 2)
  assert.equal((await values(page)).volume, 80)
  assert.equal(await page.evaluate(() => window.emits.volume), 1, 'one value for one press')
  // That press is over: when the page sets the slider back to no value, a
  // drag from the empty page let go over it is still not a press on it.
  await page.evaluate(() => { window.values.volume = null })
  await page.mouse.move(box.x + box.width + 60, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(thumbX(box, 0.5), box.y + box.height / 2, { steps: 4 })
  await page.mouse.up()
  assert.equal((await values(page)).volume, null, 'a drag from outside after a press that set a value')
  page = await open()
  box = await page.locator('#volume').boundingBox()
  const middle = { x: thumbX(box, 0.5), y: box.y + box.height / 2 }
  await page.mouse.click(middle.x, middle.y, { button: 'right' })
  assert.equal((await values(page)).volume, null, 'a right-click')
  // From the empty page beside the slider (not from another control).
  const dragFromOutside = async () => {
    await page.mouse.move(box.x + box.width + 60, middle.y)
    await page.mouse.down()
    await page.mouse.move(middle.x, middle.y, { steps: 4 })
    await page.mouse.up()
  }
  await dragFromOutside()
  assert.equal((await values(page)).volume, null, 'a drag from outside let go over it')
  // A touch on the slider that turned into a scroll ends in pointercancel,
  // not a release on the slider: the drag after it is still from outside.
  await page.locator('#volume').evaluate((input) => {
    input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'touch' }))
    input.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch' }))
  })
  await dragFromOutside()
  assert.equal((await values(page)).volume, null, 'a drag from outside after a cancelled touch')
})

test('each mark stands under the thumb at its value, its label under the tick', { skip }, async () => {
  const page = await open()
  const box = await page.locator('#rating').boundingBox()
  const marks = await page.evaluate(() => [...document.querySelectorAll('.ik-slider__mark')].map((mark) => {
    const r = mark.getBoundingClientRect()
    return { x: r.left + r.width / 2, text: mark.textContent.trim(), top: r.top }
  }))
  assert.deepEqual(marks.map(m => m.text), ['0', '5', '10', '', ''])
  for (const [index, ratio] of [[0, 0], [1, 0.5], [2, 1], [3, 0.25], [4, 0.75]]) {
    assert.ok(Math.abs(marks[index].x - thumbX(box, ratio)) < 1, `mark ${index} under the thumb at ${ratio}: ${marks[index].x} vs ${thumbX(box, ratio)}`)
  }
  assert.ok(marks.every(m => m.top >= box.y + box.height), 'under the track')
  const label = await page.locator('.ik-slider__mark-label').first().evaluate(e => getComputedStyle(e).fontSize)
  assert.equal(label, '11px')
})

test('a disabled slider does not move', { skip }, async () => {
  const page = await open()
  const locked = page.getByRole('slider', { name: 'Locked', exact: true })
  assert.equal(await locked.isDisabled(), true)
  const box = await locked.boundingBox()
  await page.mouse.click(box.x + box.width - 10, box.y + box.height / 2)
  assert.equal((await values(page)).locked, 30)
})

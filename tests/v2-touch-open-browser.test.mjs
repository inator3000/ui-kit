import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A finger on a phone: a popup opens on a tap, never on the touch that
// starts a scroll. Chromium's own touch input (CDP), so the browser decides
// what a gesture is: a drag becomes a scroll (pointerdown, then
// pointercancel, no click), a tap ends in a click. thinginator's Add thing:
// a scroll begun on the Classes field opened its list and raised the
// keyboard.
let page
let cdp
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-touch-open-page.mjs', { viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true })
  cdp = await page.context().newCDPSession(page)
})
after(closeBrowser)

const pause = ms => page.waitForTimeout(ms)
// The middle of what of the element is on screen.
const center = selector => page.evaluate((s) => {
  const r = document.querySelector(s).getBoundingClientRect()
  const top = Math.max(r.top, 0)
  const bottom = Math.min(r.bottom, window.innerHeight)
  return { x: r.left + r.width / 2, y: (top + bottom) / 2 }
}, selector)
const state = () => page.evaluate(() => ({
  listOpen: document.querySelector('#f-classes .ik-combo__list').matches(':popover-open'),
  expanded: document.querySelector('#classes').getAttribute('aria-expanded'),
  focused: document.activeElement?.id || document.activeElement?.className || '',
  tipOpen: document.querySelector('.ik-info-tip__tip').matches(':popover-open'),
  classes: [...window.fixture.classes.value],
  scrolled: document.querySelector('#pane').scrollTop,
}))
const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) })
// A finger down at `from`, dragged 120px up in steps, lifted: the page scrolls.
async function scrollFrom({ x, y }) {
  await touch('touchStart', [[x, y]])
  for (let step = 1; step <= 8; step += 1) {
    await touch('touchMove', [[x, y - step * 15]])
    await pause(16)
  }
  await touch('touchEnd', [])
  await pause(250)
}
const tap = async (point) => { await page.touchscreen.tap(point.x, point.y); await pause(250) }
async function reset() {
  await page.evaluate(() => { document.activeElement?.blur?.(); document.querySelector('#pane').scrollTop = 0; window.fixture.classes.value = [1] })
  await pause(150)
}

test('a scroll begun on the field leaves the list shut and the input unfocused; a tap opens it', { skip }, async () => {
  await reset()
  const before = await state()
  await scrollFrom(await center('#f-classes .ik-combo__chevron'))
  let now = await state()
  assert.ok(now.scrolled > before.scrolled, `the drag scrolled the pane: ${before.scrolled} → ${now.scrolled}`)
  assert.equal(now.listOpen, false, 'the list did not open')
  assert.equal(now.expanded, 'false')
  assert.notEqual(now.focused, 'classes', 'the input has no focus (no keyboard)')
  // The same on the input itself.
  await page.evaluate(() => { document.querySelector('#pane').scrollTop = 0 })
  await pause(100)
  await scrollFrom(await center('#classes'))
  now = await state()
  assert.equal(now.listOpen, false, 'a scroll begun on the input leaves the list shut')
  assert.notEqual(now.focused, 'classes', 'and the input unfocused')
  // A tap does open it, with the focus in the input.
  await page.evaluate(() => { document.querySelector('#pane').scrollTop = 0 })
  await pause(100)
  await tap(await center('#classes'))
  now = await state()
  assert.equal(now.listOpen, true, 'a tap on the input opens the list')
  assert.equal(now.focused, 'classes')
  await page.keyboard.press('Escape')
})

test('a tap on the control beside the input (a chip\'s text) opens the list and the next shuts it, the focus kept in the input', { skip }, async () => {
  // The Field is a label: after the tap's click it sends one of its own on to
  // the input, which must not undo what the tap did.
  await reset()
  await tap(await center('#f-classes .ik-combo__chip-label'))
  let now = await state()
  assert.equal(now.listOpen, true, 'the tap opens it')
  assert.equal(now.focused, 'classes', 'focus in the input')
  await tap(await center('#f-classes .ik-combo__chip-label'))
  now = await state()
  assert.equal(now.listOpen, false, 'the next tap shuts it')
  assert.equal(now.focused, 'classes', 'and the input keeps the focus')
  assert.deepEqual(now.classes, [1], 'the chip stays')
})

test('on a touch screen a tap on an option picks it and the list stays, the input focused', { skip }, async () => {
  await reset()
  await tap(await center('#classes'))
  await tap(await center('.ik-combo__list:popover-open .ik-combo__option:nth-child(2)'))
  const now = await state()
  assert.deepEqual(now.classes, [1, 2], 'Phone picked beside Server')
  assert.equal(now.listOpen, true, 'multiple: the list stays')
  assert.equal(now.focused, 'classes', 'the input keeps the focus')
  await page.keyboard.press('Escape')
})

test('a tap on a chip\'s × takes the chip away without opening the list', { skip }, async () => {
  await reset()
  await tap(await center('#f-classes .ik-combo__chip-remove'))
  const now = await state()
  assert.deepEqual(now.classes, [], 'Server removed')
  assert.equal(now.listOpen, false, 'the list stays shut')
})

test('an open list stays through a scroll begun outside it; a tap outside shuts it', { skip }, async () => {
  await reset()
  await tap(await center('#classes'))
  assert.equal((await state()).listOpen, true)
  await scrollFrom(await center('#above'))
  let now = await state()
  assert.ok(now.scrolled > 0, 'the pane scrolled')
  assert.equal(now.listOpen, true, 'the list is still open, following the field')
  assert.equal(now.focused, 'classes')
  await tap(await center('#below'))
  now = await state()
  assert.equal(now.listOpen, false, 'a tap outside shuts it')
})

test('a v2 popover (InfoTip) opened by a tap stays through a scroll begun outside it; a tap outside shuts it', { skip }, async () => {
  await reset()
  await tap(await center('.ik-info-tip__trigger'))
  assert.equal((await state()).tipOpen, true, 'a tap opens the tip')
  await scrollFrom(await center('#above'))
  let now = await state()
  assert.ok(now.scrolled > 0, 'the pane scrolled')
  assert.equal(now.tipOpen, true, 'the tip is still open')
  await tap(await center('#below'))
  now = await state()
  assert.equal(now.tipOpen, false, 'a tap outside shuts it')
})

// What WebKit on iOS does for a tap on what has no click handler of its own:
// the pointer events and no click. A finger lifted outside closes on its
// pointerup; one the browser took for a scroll (a pointercancel) does not.
const fingerOn = (selector, types) => page.evaluate(([s, list]) => {
  const target = document.querySelector(s)
  for (const type of list) target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerType: 'touch', isPrimary: true, pointerId: 7 }))
}, [selector, types])

test('a finger lifted outside closes an open list and a v2 popover with no click after it; one cancelled (a scroll) does not', { skip }, async () => {
  await reset()
  await tap(await center('#classes'))
  assert.equal((await state()).listOpen, true)
  await fingerOn('#below', ['pointerdown', 'pointercancel', 'pointerup'])
  await pause(100)
  assert.equal((await state()).listOpen, true, 'a cancelled touch keeps the list')
  await fingerOn('#below', ['pointerdown', 'pointerup'])
  await pause(100)
  assert.equal((await state()).listOpen, false, 'a lifted touch closes it, with no click')
  await reset()
  await tap(await center('.ik-info-tip__trigger'))
  assert.equal((await state()).tipOpen, true)
  await fingerOn('#below', ['pointerdown', 'pointercancel', 'pointerup'])
  await pause(100)
  assert.equal((await state()).tipOpen, true, 'a cancelled touch keeps the tip')
  await fingerOn('#below', ['pointerdown', 'pointerup'])
  await pause(100)
  assert.equal((await state()).tipOpen, false, 'a lifted touch closes it, with no click')
})

test('the mouse still opens the list as it goes down, and a press outside shuts it as it goes down', { skip }, async () => {
  await reset()
  const field = await center('#f-classes .ik-combo__chevron')
  await page.mouse.move(field.x, field.y)
  await page.mouse.down()
  await pause(150)
  let now = await state()
  assert.equal(now.listOpen, true, 'open before the button comes up')
  assert.equal(now.focused, 'classes', 'focus in the input')
  await page.mouse.up()
  await pause(100)
  assert.equal((await state()).listOpen, true, 'and still open after the click')
  const below = await center('#below')
  await page.mouse.move(below.x, below.y)
  await page.mouse.down()
  await pause(150)
  now = await state()
  assert.equal(now.listOpen, false, 'a press outside shuts it before the button comes up')
  await page.mouse.up()
})

// A finger is wider than the chevron's 16px glyph: Chromium's touch
// adjustment moves a tap whose contact covers the chevron and the input
// onto the input, which only opens. Misaka on a phone: with the Classes
// list open, a tap on ▾ left it open. A finger's contact, 30px across.
const fingerTap = async ({ x, y }) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, radiusX: 15, radiusY: 15 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await pause(250)
}
// The glyph's centre, where a finger aims.
const glyph = () => center('#f-classes .ik-combo__chevron svg')

test('a finger\'s tap on the chevron shuts an open list and opens a shut one; one in the text keeps it open', { skip }, async () => {
  await reset()
  await tap(await center('#classes'))
  assert.equal((await state()).listOpen, true)
  await fingerTap(await glyph())
  let now = await state()
  assert.equal(now.listOpen, false, 'a tap on ▾ shuts the open list')
  assert.equal(now.expanded, 'false')
  await fingerTap(await glyph())
  now = await state()
  assert.equal(now.listOpen, true, 'the next opens it')
  assert.equal(now.focused, 'classes', 'focus in the input')
  // In the text, even at its end beside the chevron, a tap keeps the list for typing.
  const input = await page.evaluate(() => { const r = document.querySelector('#classes').getBoundingClientRect(); return { x: r.right - 24, y: r.top + r.height / 2 } })
  await fingerTap(input)
  assert.equal((await state()).listOpen, true, 'a tap in the text keeps it open')
  assert.deepEqual((await state()).classes, [1], 'and picks nothing')
  await page.keyboard.press('Escape')
})

test('the mouse\'s press on the chevron shuts an open list as the next opens it', { skip }, async () => {
  await reset()
  const point = await glyph()
  await page.mouse.click(point.x, point.y)
  await pause(100)
  assert.equal((await state()).listOpen, true, 'a click on ▾ opens it')
  await page.mouse.click(point.x, point.y)
  await pause(100)
  let now = await state()
  assert.equal(now.listOpen, false, 'the next shuts it')
  assert.equal(now.focused, 'classes', 'focus kept in the input')
  await page.mouse.click(point.x, point.y)
  await pause(100)
  now = await state()
  assert.equal(now.listOpen, true, 'and the next opens it again')
  await page.keyboard.press('Escape')
})

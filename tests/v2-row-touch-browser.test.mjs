import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// On a phone a row pressed, held about a second, then dragged into a scroll
// stayed lit after the scroll: the browser keeps `:hover` on the element a
// finger last pressed, and the row's underlay (and the add row's brand tile,
// a CardEmpty's brighter text, a table row's full-strength ⋮) were drawn on
// bare `:hover` (thinginator's dashboard, "Warranties ending"). With no
// pointer that hovers nothing is lit for a press; a mouse still lights the
// row under it. A tap is where an emulated touch screen keeps `:hover` (a
// held press dragged into a scroll does on a phone, not in headless
// Chromium), so the taps below are what fail on bare `:hover` rules; the
// press-hold-scroll checks the press ends in a pointercancel that leaves
// nothing behind and runs nothing.
let mouse
let touch
before(async () => {
  if (skip) return
  mouse = await openPage('../fixtures/v2-row-touch-page.mjs', { viewport: { width: 1280, height: 800 } })
  touch = await openPage('../fixtures/v2-row-touch-page.mjs', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

const transparent = 'rgba(0, 0, 0, 0)'

/** What a press could light: each surface's underlay, tile, text and ⋮. */
const look = page => page.evaluate(() => {
  const before = id => getComputedStyle(document.getElementById(id), '::before').backgroundColor
  return {
    add: before('add'),
    row: before('row-1'),
    tile: getComputedStyle(document.querySelector('#add .ik-row__tile--dashed')).borderTopColor,
    empty: getComputedStyle(document.getElementById('empty-add')).color,
    action: Number(getComputedStyle(document.querySelector('#tr .ik-row-action')).opacity),
  }
})

/** A finger down on `selector`, held `holdMs`, then dragged up into a scroll. */
async function pressHoldScroll(page, selector, holdMs) {
  const box = await page.locator(selector).boundingBox()
  const x = box.x + box.width / 2
  let y = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await page.waitForTimeout(holdMs)
  for (let i = 0; i < 12; i += 1) {
    y -= 20
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  await page.waitForTimeout(400)
}

test('a touch screen has no pointer that hovers', { skip }, async () => {
  assert.equal(await touch.evaluate(() => matchMedia('(hover: none)').matches), true)
  assert.equal(await mouse.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches), true)
})

test('a row pressed, held a second and dragged into a scroll is not left lit', { skip }, async () => {
  const rest = await look(touch)
  await touch.evaluate(() => {
    window.state.cancels = 0
    document.addEventListener('pointercancel', () => { window.state.cancels += 1 }, { capture: true })
  })
  for (const id of ['row-1', 'add', 'empty-add', 'tr']) {
    await touch.evaluate(() => { document.getElementById('scroller').scrollTop = 0 })
    await touch.waitForTimeout(100)
    await pressHoldScroll(touch, `#${id}`, 1000)
    const after = await touch.evaluate(() => ({ scrolled: document.getElementById('scroller').scrollTop, cancels: window.state.cancels, activations: window.state.activations.length }))
    assert.ok(after.scrolled > 0, `${id}: the drag scrolled the page (${after.scrolled})`)
    assert.ok(after.cancels > 0, `${id}: the press ended in a pointercancel`)
    assert.equal(after.activations, 0, `${id}: a scroll is not a tap`)
    assert.deepEqual(await look(touch), rest, `${id}: nothing still lit after the scroll`)
  }
})

test('a tapped row, add row, add line and table row are not left lit', { skip }, async () => {
  await touch.evaluate(() => { document.getElementById('scroller').scrollTop = 0 })
  const rest = await look(touch)
  for (const [id, target] of [['row-1', '#row-1 .ik-row__main'], ['add', '#add .ik-row__main'], ['empty-add', '#empty-add'], ['tr', '#tr td']]) {
    await touch.tap(target)
    await touch.waitForTimeout(300)
    assert.equal(await touch.evaluate(id => document.getElementById(id).matches(':hover'), id), true,
      `${id}: the browser keeps :hover where the finger was`)
    assert.deepEqual(await look(touch), rest, `${id}: nothing lit after the tap`)
  }
  assert.deepEqual(await touch.evaluate(() => window.state.activations), ['row-1', 'add'])
})

/** A row's actions and a table row's ⋮ as a device with no hover look shows them. */
const reachable = page => page.evaluate(() => {
  const actions = getComputedStyle(document.querySelector('#acts .ik-row__actions'))
  return {
    actions: [Number(actions.opacity), actions.pointerEvents],
    action: Number(getComputedStyle(document.querySelector('#tr .ik-row-action')).opacity),
  }
})

test('without a pointer that hovers finely the row actions are there to tap, and the table ⋮ stronger', { skip }, async () => {
  assert.deepEqual(await reachable(touch), { actions: [1, 'auto'], action: 0.7 }, 'a touch screen')
  // A pointer that hovers but is coarse (a stylus, a remote): no hover look,
  // so the actions must not wait for one.
  const coarse = await openPage('../fixtures/v2-row-touch-page.mjs', {
    viewport: { width: 390, height: 800 },
    launchArgs: ['--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=2,availablePointerTypes=2'],
  })
  assert.equal(await coarse.evaluate(() => matchMedia('(hover: hover) and (pointer: coarse)').matches), true)
  assert.deepEqual(await reachable(coarse), { actions: [1, 'auto'], action: 0.7 }, 'hover with a coarse pointer')
  await coarse.close()
})

test('with a mouse the row under the pointer is still lit', { skip }, async () => {
  await mouse.mouse.move(1200, 780)
  await mouse.waitForTimeout(250)
  const rest = await look(mouse)
  assert.equal(rest.row, transparent)
  await mouse.hover('#row-1')
  await mouse.waitForTimeout(250)
  assert.notEqual((await look(mouse)).row, transparent, 'the hovered row is lit')
  await mouse.hover('#add')
  await mouse.waitForTimeout(250)
  assert.notEqual((await look(mouse)).tile, rest.tile, 'the add row\'s tile turns brand')
  await mouse.hover('#tr td')
  await mouse.waitForTimeout(250)
  assert.equal((await look(mouse)).action, 1, 'the table row\'s ⋮ at full strength')
  await mouse.mouse.move(1200, 780)
  await mouse.waitForTimeout(250)
  assert.equal((await reachable(mouse)).actions[0], 0, 'a row\'s actions wait for the pointer')
})

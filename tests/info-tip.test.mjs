import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// naive's NTooltip opens on hover only, so on a phone or a touch tablet its
// content was out of reach (audit E4: steaminator, healthinator, cheatinator
// and familyinator use it raw; thinginator's ContentsValueChip carried the
// tap-or-hover variant). InfoTip opens on hover where there is hover, on a
// tap where there is none, and from the keyboard. A real pointer and real
// media queries: Chromium, one page with a mouse, one with a touch screen.
let mouse
let touch
before(async () => {
  if (skip) return
  mouse = await openPage('../fixtures/info-tip-page.mjs')
  touch = await openPage('../fixtures/info-tip-page.mjs', { hasTouch: true, isMobile: true })
})
after(closeBrowser)

const shown = (page, id) => page.evaluate(id => {
  const tip = document.querySelector(`.tip-${id}`)
  const trigger = document.getElementById(id)
  return {
    tip: Boolean(tip && tip.getBoundingClientRect().height > 0),
    expanded: trigger.getAttribute('aria-expanded'),
    described: Boolean(tip && trigger.getAttribute('aria-describedby') === tip.closest('[role="tooltip"]')?.id),
  }
}, id)

const OPEN = { tip: true, expanded: 'true', described: true }
const CLOSED = { tip: false, expanded: 'false', described: false }
const pause = page => page.waitForTimeout(600)

test('with a mouse, hovering opens the tip and leaving closes it', { skip }, async () => {
  await mouse.hover('#price')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  await mouse.mouse.move(700, 600)
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), CLOSED)
})

test('with a mouse, the pointer can move from the trigger onto the tip and read it; leaving both closes it', { skip }, async () => {
  await mouse.mouse.move(700, 600)
  await pause(mouse)
  await mouse.hover('#price')
  await pause(mouse)
  const tip = await mouse.locator('.tip-price').boundingBox()
  // Across the gap in small steps, as a hand moves a mouse.
  await mouse.mouse.move(tip.x + tip.width / 2, tip.y + tip.height / 2, { steps: 8 })
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  await mouse.mouse.move(700, 600, { steps: 4 })
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), CLOSED)
})

test('on a touch screen, a tap opens the tip, a second tap closes it, a tap elsewhere closes it too', { skip }, async () => {
  await touch.tap('#price')
  await pause(touch)
  assert.deepEqual(await shown(touch, 'price'), OPEN)
  await touch.tap('#price')
  await pause(touch)
  assert.deepEqual(await shown(touch, 'price'), CLOSED)

  await touch.tap('#price')
  await pause(touch)
  await touch.tap('#elsewhere')
  await pause(touch)
  assert.deepEqual(await shown(touch, 'price'), CLOSED)
})

test('from the keyboard, Tab opens the tip, Escape closes it and Enter opens it again', { skip }, async () => {
  await mouse.mouse.move(700, 600)
  await mouse.focus('#elsewhere')
  await mouse.keyboard.press('Shift+Tab')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  await mouse.keyboard.press('Escape')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), CLOSED)
  await mouse.keyboard.press('Enter')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  await mouse.keyboard.press('Tab')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), CLOSED)
})

test('a tip opened from the keyboard stays open while the pointer passes over it', { skip }, async () => {
  await mouse.mouse.move(700, 600)
  await mouse.focus('#elsewhere')
  await mouse.keyboard.press('Shift+Tab')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  const tip = await mouse.locator('.tip-price').boundingBox()
  await mouse.mouse.move(tip.x + tip.width / 2, tip.y + tip.height / 2, { steps: 4 })
  await mouse.mouse.move(700, 600, { steps: 4 })
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  await mouse.keyboard.press('Escape')
  await pause(mouse)
})

test('after Escape closed a keyboard-opened tip, the pointer passing over the trigger opens it only while it is there', { skip }, async () => {
  await mouse.mouse.move(700, 600)
  await mouse.focus('#elsewhere')
  await mouse.keyboard.press('Shift+Tab')
  await pause(mouse)
  await mouse.keyboard.press('Escape')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), CLOSED)
  await mouse.hover('#price')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  await mouse.mouse.move(700, 600, { steps: 4 })
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), CLOSED)
})

test('a tip the pointer opened stays once Tab gives its trigger focus, when the pointer leaves', { skip }, async () => {
  await mouse.mouse.move(700, 600)
  await mouse.focus('#before-price')
  await mouse.hover('#price')
  await pause(mouse)
  await mouse.keyboard.press('Tab')
  await mouse.mouse.move(700, 600, { steps: 4 })
  await pause(mouse)
  assert.equal(await mouse.evaluate(() => document.activeElement.id), 'price')
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  await mouse.keyboard.press('Escape')
  await pause(mouse)
})

test('Escape closes a tip opened by hover while focus is elsewhere in the page', { skip }, async () => {
  await mouse.mouse.move(700, 600)
  await mouse.focus('#elsewhere')
  await mouse.hover('#price')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), OPEN)
  assert.equal(await mouse.evaluate(() => document.activeElement.id), 'elsewhere')
  await mouse.keyboard.press('Escape')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'price'), CLOSED)
  await mouse.mouse.move(700, 600)
  await pause(mouse)
})

test('Escape on an open tip inside a dialog closes the tip, not the dialog', { skip }, async () => {
  await mouse.evaluate(() => { window.state.modal = true })
  await mouse.waitForTimeout(450)
  // The dialog moved focus to its first control, the trigger; the mouse
  // opens the tip.
  await mouse.hover('#modal-price')
  await pause(mouse)
  assert.equal(await mouse.evaluate(() => document.activeElement.id), 'modal-price')
  assert.deepEqual(await shown(mouse, 'modal-price'), OPEN)
  await mouse.keyboard.press('Escape')
  await pause(mouse)
  assert.deepEqual(await shown(mouse, 'modal-price'), CLOSED)
  assert.equal(await mouse.evaluate(() => window.state.modal), true)
  await mouse.keyboard.press('Escape')
  await mouse.waitForTimeout(450)
  assert.equal(await mouse.evaluate(() => window.state.modal), false)
})

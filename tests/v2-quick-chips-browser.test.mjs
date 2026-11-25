import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// The pressed chip keeps the brand's tint under the mouse and while held: a
// click leaves the pointer on the chip just picked, and that is when the
// choice must show. An unpressed chip under the mouse is filled a little.
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', { entry: '../fixtures/v2-quick-chips-page.mjs' })
  await page.waitForSelector('#dates')
})
after(closeBrowser)

const paint = (word) => page.evaluate((word) => {
  const chip = [...document.querySelectorAll('#dates button')].find((node) => node.textContent.trim() === word)
  const style = getComputedStyle(chip)
  return { color: style.color, background: style.backgroundColor, pressed: chip.getAttribute('aria-pressed') }
}, word)
const chip = (word) => page.locator('#dates button', { hasText: word })
// Past the chip's 120ms fade.
const settled = () => page.waitForTimeout(250)

test('the pressed chip stays in the brand tint under the mouse and while held', { skip }, async () => {
  await page.mouse.move(0, 0)
  await settled()
  const atRest = await paint('Yesterday')
  assert.equal(atRest.pressed, 'true')
  await chip('Yesterday').hover()
  await settled()
  assert.deepEqual(await paint('Yesterday'), atRest, 'hover keeps the pressed look')
  await page.mouse.down()
  await settled()
  assert.deepEqual(await paint('Yesterday'), atRest, 'a press keeps the pressed look')
  await page.mouse.up()
})

test('a chip clicked shows pressed while the pointer is still on it', { skip }, async () => {
  await page.mouse.move(0, 0)
  await settled()
  const pressedLook = await paint('Yesterday')
  await chip('Today').click()
  await settled()
  const picked = await paint('Today')
  assert.equal(picked.pressed, 'true')
  assert.equal(picked.color, pressedLook.color)
  assert.equal(picked.background, pressedLook.background)
  // The other one, under no pointer now, is back to the plain chip.
  const other = await paint('Yesterday')
  assert.equal(other.pressed, 'false')
  assert.notEqual(other.color, pressedLook.color)
})

test('an unpressed chip under the mouse is filled a little more than at rest', { skip }, async () => {
  // Today picked, so Yesterday is unpressed whatever ran before.
  await chip('Today').click()
  await page.mouse.move(0, 0)
  await settled()
  const atRest = await paint('Yesterday')
  assert.equal(atRest.pressed, 'false')
  await chip('Yesterday').hover()
  await settled()
  assert.notEqual((await paint('Yesterday')).background, atRest.background)
})

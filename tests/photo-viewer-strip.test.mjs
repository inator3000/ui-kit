import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The desktop filmstrip of a long album (familyinator, Misaka 18988: the
// mouse wheel did not scroll it): a vertical wheel or trackpad scroll over it
// scrolls it sideways while it overflows, and glass arrows at its sides
// scroll it by about its width, each shown only while there is more that
// way. A strip that fits passes the wheel on and has no arrows. Real wheel
// input and layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 1280, height: 800 } })
})
after(closeBrowser)

const back = '.inator-photo-viewer [aria-label="Scroll the photos back"]'
const forward = '.inator-photo-viewer [aria-label="Scroll the photos on"]'

async function open(count) {
  await page.evaluate(count => window.show({ shapes: Array.from({ length: count }, (_, place) => (place % 2 ? [1600, 1200] : [1200, 1600])) }), count)
  // The wheel's listener sees whether the strip took the event.
  await page.evaluate(() => {
    if (!window.wheels) document.addEventListener('wheel', event => window.wheels.push(event.defaultPrevented))
    window.wheels = []
  })
}

const strip = () => page.evaluate(() => {
  const element = document.querySelector('.inator-photo-viewer__strip')
  return { left: Math.round(element.scrollLeft), end: element.scrollWidth - element.clientWidth, width: element.clientWidth }
})
const shown = async selector => page.locator(selector).isVisible()

async function overStrip() {
  const box = await page.locator('.inator-photo-viewer__strip').boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

async function settledScroll() {
  let last = -1
  for (let frame = 0; frame < 120; frame += 1) {
    const { left } = await strip()
    if (left === last) return left
    last = left
    await page.waitForTimeout(50)
  }
  return last
}

test('a vertical wheel over a long strip scrolls it sideways; a sideways one still does', { skip }, async () => {
  await open(30)
  await overStrip()
  assert.equal((await strip()).left, 0)
  await page.mouse.wheel(0, 240)
  const down = await settledScroll()
  assert.ok(down >= 200, `scrolled on by ${down}`)
  await page.mouse.wheel(0, -120)
  assert.ok((await settledScroll()) < down, 'back up, back along')
  const before = await strip()
  await page.mouse.wheel(160, 0)
  assert.ok((await settledScroll()) > before.left, 'a sideways scroll moves it too')
  // The photo on screen stays: the wheel over the strip neither zooms nor pages.
  assert.equal(await page.locator('.inator-photo-viewer__percent').textContent(), '100 %')
  assert.equal((await page.locator('.inator-photo-viewer__counter').textContent()).trim(), '1 / 30')
})

test('a strip that fits has no arrows and leaves the wheel alone', { skip }, async () => {
  await open(3)
  assert.equal(await shown(back), false)
  assert.equal(await shown(forward), false)
  await overStrip()
  await page.mouse.wheel(0, 240)
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => window.wheels), [false])
  assert.equal((await strip()).end, 0)
})

test('the arrows scroll a long strip by about its width and hide at its ends', { skip }, async () => {
  await open(30)
  assert.equal(await shown(back), false, 'nothing before the start')
  assert.equal(await shown(forward), true)
  const { width, end } = await strip()
  await page.click(forward)
  const first = await settledScroll()
  assert.ok(first > width * 0.75 && first <= width, `one press: ${first} of ${width}`)
  assert.equal(await shown(back), true)

  for (let press = 0; press < 20 && await shown(forward); press += 1) {
    await page.click(forward)
    await settledScroll()
  }
  assert.equal((await strip()).left, end, 'at the end')
  assert.equal(await shown(forward), false, 'hidden at the end')
  assert.equal(await shown(back), true)

  for (let press = 0; press < 20 && await shown(back); press += 1) {
    await page.click(back)
    await settledScroll()
  }
  assert.equal((await strip()).left, 0, 'back at the start')
  assert.equal(await shown(back), false, 'hidden at the start')
  assert.equal(await shown(forward), true)
})

test('keyboard paging still moves the strip along, arrows following', { skip }, async () => {
  await open(30)
  await page.focus('.inator-photo-viewer__stage')
  await page.keyboard.press('ArrowLeft')
  await page.evaluate(() => window.waitForPhoto())
  assert.equal((await page.locator('.inator-photo-viewer__counter').textContent()).trim(), '30 / 30')
  const { left, end } = await strip()
  assert.equal(left, end, 'the last photo in view')
  await page.waitForTimeout(100)
  assert.equal(await shown(forward), false)
  assert.equal(await shown(back), true)
})

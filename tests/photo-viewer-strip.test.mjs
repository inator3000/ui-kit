import assert from './support/assert.mjs'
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

/** Once a smooth scroll has arrived at `target` (to a pixel), where the strip is. */
async function scrolledTo(target) {
  await page.waitForFunction(target => Math.abs(document.querySelector('.inator-photo-viewer__strip').scrollLeft - target) <= 1, target)
  return (await strip()).left
}

/** After an input that scrolls: once the strip has left `from`, where it comes to rest. */
async function scrolledFrom(from) {
  await page.waitForFunction(from => Math.round(document.querySelector('.inator-photo-viewer__strip').scrollLeft) !== from, from)
  return settledScroll()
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
  const down = await scrolledFrom(0)
  assert.ok(down >= 200, `scrolled on by ${down}`)
  await page.mouse.wheel(0, -120)
  assert.ok((await scrolledFrom(down)) < down, 'back up, back along')
  const before = await strip()
  await page.mouse.wheel(160, 0)
  assert.ok((await scrolledFrom(before.left)) > before.left, 'a sideways scroll moves it too')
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
  // One press: the strip's width less one thumb of what was already seen.
  const step = Math.max(width - 64, 64)
  assert.ok(step > width * 0.75 && step <= width, `a press scrolls ${step} of ${width}`)
  // Within a pixel of an end is the end (a smooth scroll can stop a fraction short).
  let left = 0
  while (left < end - 1) {
    await page.click(forward)
    left = await scrolledTo(Math.min(left + step, end))
    if (left < end - 1) assert.equal(await shown(forward), true, `more after ${left} of ${end}`)
  }
  await page.locator(forward).waitFor({ state: 'hidden', timeout: 5000 })
  assert.equal(await shown(back), true)

  while (left > 1) {
    await page.click(back)
    left = await scrolledTo(Math.max(left - step, 0))
  }
  await page.locator(back).waitFor({ state: 'hidden', timeout: 5000 })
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

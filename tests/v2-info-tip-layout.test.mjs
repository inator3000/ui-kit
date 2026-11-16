import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 InfoTip beside a card's title, as an application's "Fields (i)"
// puts it: the title is one line cut with an ellipsis, and its tip is a
// DOM child of the title though it shows on the top layer. A long tip
// still wraps inside its 280px (the screen less 16px on a phone): several
// lines, every one inside the box, nothing to scroll sideways. The same
// inside an open Modal. Wrapping is layout, so Chromium.
let page
let touch
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-info-tip-page.mjs')
  touch = await openPage('../fixtures/v2-info-tip-page.mjs', { hasTouch: true, viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

const settle = (on) => on.waitForTimeout(300)

/** The open tip's box, its scroll widths and its text lines. */
const measure = (on, id) => on.evaluate((id) => {
  const tip = document.getElementById(id).closest('.ik-info-tip').querySelector('.ik-info-tip__tip')
  const box = tip.getBoundingClientRect()
  const range = document.createRange()
  range.selectNodeContents(tip)
  const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top)))
  const rights = [...range.getClientRects()].map(r => r.right)
  return {
    open: tip.matches(':popover-open'),
    width: box.width,
    right: box.right,
    scrollWidth: tip.scrollWidth,
    clientWidth: tip.clientWidth,
    lines: lines.size,
    textRight: Math.max(...rights),
  }
}, id)

function assertWraps(tip, maxWidth, where) {
  assert.ok(tip.open, `${where}: the tip is open`)
  assert.ok(tip.width <= maxWidth + 0.5, `${where}: ${maxWidth}px at the most, got ${tip.width}`)
  assert.ok(tip.lines >= 3, `${where}: the long tip wraps onto several lines, got ${tip.lines}`)
  assert.ok(tip.scrollWidth <= tip.clientWidth, `${where}: nothing to scroll sideways (${tip.scrollWidth} in ${tip.clientWidth})`)
  assert.ok(tip.textRight <= tip.right, `${where}: every line inside the box (${tip.textRight} vs ${tip.right})`)
}

test('a long tip beside a card\'s one-line title wraps inside 280px and does not scroll sideways', { skip }, async () => {
  await page.hover('#card-tip')
  await settle(page)
  assertWraps(await measure(page, 'card-tip'), 280, 'desktop')
})

test('on a phone, tapped open, it wraps inside the screen', { skip }, async () => {
  await touch.tap('#card-tip')
  await settle(touch)
  assertWraps(await measure(touch, 'card-tip'), 280, 'phone')
  const tip = await measure(touch, 'card-tip')
  assert.ok(tip.right <= 390 - 8 + 0.5, `inside the screen: ${tip.right}`)
})

test('inside an open Modal it wraps the same', { skip }, async () => {
  await page.mouse.move(1000, 700)
  await page.evaluate(() => { window.fixture.modal = true })
  await settle(page)
  await page.hover('#modal-tip')
  await settle(page)
  assertWraps(await measure(page, 'modal-tip'), 280, 'in the Modal')
})

/** The reference tip's width, whether it scrolls, and which cut edges fade. */
const scrolled = (on) => on.evaluate(() => {
  const tip = document.getElementById('ref-tip').closest('.ik-info-tip').querySelector('.ik-info-tip__tip')
  const fade = (pseudo) => getComputedStyle(tip, pseudo).content !== 'none'
  return {
    open: tip.matches(':popover-open'),
    width: tip.getBoundingClientRect().width,
    scrolls: tip.scrollHeight > tip.clientHeight + 1,
    above: fade('::before'),
    below: fade('::after'),
  }
})

test('`width` lets a reference card be wider than 280px, never past the screen', { skip }, async () => {
  await page.mouse.move(0, 0)
  await page.evaluate(() => { window.fixture.modal = false })
  await settle(page)
  await page.hover('#ref-tip')
  await settle(page)
  const wide = await scrolled(page)
  assert.ok(wide.open, 'the tip is open')
  assert.ok(wide.width > 280 && wide.width <= 400.5, `wider than 280, 400 at the most: ${wide.width}`)
  assert.ok(!wide.scrolls && !wide.below && !wide.above, 'it fits a 720px window: no fade')
  await page.mouse.move(0, 0)
  await settle(page)
})

test('on a 360×640 phone a capped tip fades at the cut edge, and at the top once scrolled', { skip }, async () => {
  const phone = await openPage('../fixtures/v2-info-tip-page.mjs', { hasTouch: true, viewport: { width: 360, height: 640 } })
  await phone.evaluate(() => { document.querySelector('#app > div').style.paddingTop = '300px' })
  await phone.tap('#ref-tip')
  await settle(phone)
  const top = await scrolled(phone)
  assert.ok(top.open && top.scrolls, `capped and scrolling: ${JSON.stringify(top)}`)
  assert.ok(top.width <= 360 - 16 + 0.5, `inside the screen: ${top.width}`)
  assert.ok(top.below && !top.above, `more below: the bottom fades, not the top (${JSON.stringify(top)})`)
  await phone.evaluate(() => {
    const tip = document.getElementById('ref-tip').closest('.ik-info-tip').querySelector('.ik-info-tip__tip')
    tip.scrollTop = tip.scrollHeight
  })
  await settle(phone)
  const end = await scrolled(phone)
  assert.ok(end.above && !end.below, `scrolled to the end: the top fades, not the bottom (${JSON.stringify(end)})`)
})

test('a tip that fits and is capped when the window shrinks starts to fade', { skip }, async () => {
  const laptop = await openPage('../fixtures/v2-info-tip-page.mjs', { viewport: { width: 1280, height: 800 } })
  await laptop.hover('#ref-tip')
  await settle(laptop)
  const fits = await scrolled(laptop)
  assert.ok(fits.open && !fits.scrolls && !fits.below, `it fits at 800px: ${JSON.stringify(fits)}`)
  await laptop.setViewportSize({ width: 1280, height: 320 })
  await settle(laptop)
  const capped = await scrolled(laptop)
  assert.ok(capped.open && capped.scrolls && capped.below, `capped at 320px, the cut edge fades: ${JSON.stringify(capped)}`)
})

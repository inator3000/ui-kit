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


/** The reference tip's box and whether it scrolls. */
const scrolled = (on) => on.evaluate(() => {
  const tip = window.refTip()
  const box = tip.getBoundingClientRect()
  return {
    open: tip.matches(':popover-open'),
    width: box.width,
    right: box.right,
    scrolls: tip.scrollHeight > tip.clientHeight + 1,
  }
})

/**
 * Whether a fade is painted at the tip's `edge`: its 20px strip there,
 * against the same strip with the fades switched off. Text sharp under a
 * missing fade (or a fade drawn out of view) reads the same both ways.
 */
async function fades(on, edge) {
  const box = await on.evaluate(() => {
    const { x, y, width, height } = window.refTip().getBoundingClientRect()
    return { x, y, width, height }
  })
  const clip = { x: box.x + 2, y: edge === 'bottom' ? box.y + box.height - 22 : box.y + 2, width: box.width - 4, height: 20 }
  const shown = await on.screenshot({ clip })
  await on.addStyleTag({ content: '.ik-info-tip__tip::before, .ik-info-tip__tip::after { visibility: hidden !important }' })
  const hidden = await on.screenshot({ clip })
  await on.evaluate(() => document.head.lastElementChild.remove())
  return !shown.equals(hidden)
}

const setWidth = async (on, width) => {
  await on.evaluate((width) => { window.fixture.width = width }, width)
  await settle(on)
}

test('`width` lets a reference card be wider than 280px, never past the screen', { skip }, async () => {
  await page.mouse.move(0, 0)
  await page.evaluate(() => { window.fixture.modal = false })
  await settle(page)
  await page.hover('#ref-tip')
  await settle(page)
  for (const width of [400, '400', '400px']) {
    await setWidth(page, width)
    const wide = await scrolled(page)
    assert.ok(wide.open, 'the tip is open')
    assert.ok(wide.width > 280 && wide.width <= 400.5, `${JSON.stringify(width)}: wider than 280, 400 at the most: ${wide.width}`)
    assert.ok(!wide.scrolls, `${JSON.stringify(width)}: it fits a 720px window`)
  }
  assert.equal(await fades(page, 'bottom'), false, 'nothing cut: no fade')
  await setWidth(page, 400)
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
  assert.equal(await fades(phone, 'bottom'), true, 'more below: the bottom fades')
  assert.equal(await fades(phone, 'top'), false, 'nothing above: the top does not')
  await phone.evaluate(() => { const tip = window.refTip(); tip.scrollTop = tip.scrollHeight })
  await settle(phone)
  assert.equal(await fades(phone, 'top'), true, 'scrolled to the end: the top fades')
  assert.equal(await fades(phone, 'bottom'), false, 'nothing below: the bottom does not')
})

test('a width the browser cannot read, or past the screen, keeps the tip inside a phone', { skip }, async () => {
  const phone = await openPage('../fixtures/v2-info-tip-page.mjs', { hasTouch: true, viewport: { width: 360, height: 640 } })
  await phone.tap('#ref-tip')
  await settle(phone)
  for (const width of ['400', 'auto', 'wide', 900]) {
    await setWidth(phone, width)
    const tip = await scrolled(phone)
    assert.ok(tip.open, `${JSON.stringify(width)}: open`)
    assert.ok(tip.right <= 360 - 8 + 0.5 && tip.width <= 344.5, `${JSON.stringify(width)}: inside the screen (${tip.width} wide, right ${tip.right})`)
  }
})

test('a tip that fits and is capped when the window shrinks starts to fade', { skip }, async () => {
  const laptop = await openPage('../fixtures/v2-info-tip-page.mjs', { viewport: { width: 1280, height: 800 } })
  await laptop.hover('#ref-tip')
  await settle(laptop)
  const fits = await scrolled(laptop)
  assert.ok(fits.open && !fits.scrolls, `it fits at 800px: ${JSON.stringify(fits)}`)
  assert.equal(await fades(laptop, 'bottom'), false, 'it fits: no fade')
  await laptop.setViewportSize({ width: 1280, height: 320 })
  await settle(laptop)
  const capped = await scrolled(laptop)
  assert.ok(capped.open && capped.scrolls, `capped at 320px: ${JSON.stringify(capped)}`)
  assert.equal(await fades(laptop, 'bottom'), true, 'capped: the cut edge fades')
})

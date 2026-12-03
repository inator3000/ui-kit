import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// A Thing's chips on a phone stay on one line: what does not fit scrolls
// sideways with no scrollbar, a side hiding chips fades, every chip can be
// scrolled to in its order, and the keyboard reaches them. Layout and
// scrolling, so a real browser.
after(closeBrowser)

const phone = { viewport: { width: 390, height: 844 } }

const read = page => page.evaluate(() => {
  const row = document.getElementById('row')
  const box = row.getBoundingClientRect()
  const items = [...row.children].map((item) => {
    const r = item.getBoundingClientRect()
    return { index: Number(item.dataset.index), text: item.textContent.trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom }
  })
  const style = getComputedStyle(row)
  return {
    row: { left: box.left, right: box.right, top: box.top, bottom: box.bottom, clientWidth: row.clientWidth, scrollWidth: row.scrollWidth, scrollLeft: row.scrollLeft },
    items,
    mask: style.maskImage || style.webkitMaskImage,
    scrollbar: row.offsetHeight - row.clientHeight,
    tabindex: row.getAttribute('tabindex'),
    role: row.getAttribute('role'),
    name: row.getAttribute('aria-label'),
    after: document.getElementById('after').getBoundingClientRect().top,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }
})

const oneLine = items => items.every(item => Math.abs(item.top - items[0].top) < 1)

test('chips that do not fit stay on one line in their order, scroll sideways with no scrollbar, and fade at the side hiding chips', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await settled(page, 50)
  const start = await read(page)
  assert.ok(start.row.scrollWidth > start.row.clientWidth + 20, 'the chips are wider than the row')
  assert.ok(oneLine(start.items), `one line: ${JSON.stringify(start.items.map(i => i.top))}`)
  assert.deepEqual(start.items.map(i => i.index), [0, 1, 2, 3, 4, 5], 'in their order')
  for (let i = 1; i < start.items.length; i++) assert.ok(start.items[i].left > start.items[i - 1].right, 'left to right')
  assert.ok(start.after - start.items[0].bottom < 12, 'the next line follows one row of chips')
  assert.equal(start.scrollbar, 0, 'no scrollbar takes height')
  assert.match(start.mask, /gradient/, 'the end that hides chips fades')
  assert.equal(start.overflow, false, 'nothing past the screen')
  assert.equal(start.role, 'group')
  assert.equal(start.name, 'About it')

  await page.evaluate(() => { const row = document.getElementById('row'); row.scrollLeft = row.scrollWidth })
  await settled(page, 50)
  const end = await read(page)
  const last = end.items.at(-1)
  assert.ok(last.right <= end.row.right + 0.5 && last.left >= end.row.left, 'scrolled to the end, the last chip is in view')
  assert.match(end.mask, /gradient/, 'now the start fades')
  assert.notEqual(end.mask, start.mask, 'the other side')
  await page.close()
})

test('chips that fit are drawn as before: no fade, no stop for the keyboard', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await page.evaluate(() => window.show({ chips: ['000-451', 'Owned'] }))
  await settled(page, 50)
  const seen = await read(page)
  assert.ok(seen.row.scrollWidth <= seen.row.clientWidth, 'it fits')
  assert.ok(!/gradient/.test(seen.mask ?? ''), `no fade: ${seen.mask}`)
  assert.equal(seen.tabindex, null)
  await page.close()
})

test('a row that hides chips is a keyboard stop whose arrows scroll it; a focused link chip comes clear of the fade', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await settled(page, 50)
  const start = await read(page)
  assert.equal(start.tabindex, '0', 'reachable by Tab')
  await page.focus('#row')
  await page.keyboard.press('ArrowRight')
  await settled(page, 300)
  const keyed = await read(page)
  assert.ok(keyed.row.scrollLeft > 0, 'an arrow scrolls it')

  await page.evaluate(() => { document.getElementById('row').scrollLeft = 0 })
  await settled(page, 50)
  await page.focus('a[data-index="3"]')
  await settled(page, 50)
  const focused = await read(page)
  const link = focused.items[3]
  assert.ok(focused.row.scrollLeft > 0, 'the row scrolled to it')
  assert.ok(link.right <= focused.row.right - 20, `the focused chip clear of the fade: ${JSON.stringify({ link, row: focused.row })}`)
  assert.ok(link.left >= focused.row.left, 'in view')
  await page.close()
})

test('a plain wheel over the row moves it along; at the end the page scrolls on', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await settled(page, 50)
  const box = await page.locator('#row').boundingBox()
  await page.mouse.move(box.x + 20, box.y + box.height / 2)
  await page.mouse.wheel(0, 120)
  await settled(page, 100)
  const moved = await read(page)
  assert.ok(moved.row.scrollLeft > 0, 'the wheel scrolled it')
  const prevented = await page.evaluate(() => {
    const row = document.getElementById('row')
    row.scrollLeft = row.scrollWidth
    const event = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })
    row.dispatchEvent(event)
    return event.defaultPrevented
  })
  assert.equal(prevented, false, 'at its end the wheel is the page\'s')
  await page.close()
})

test('a chip added or a narrower column measures again', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await page.evaluate(() => window.show({ chips: ['000-451', 'Owned'] }))
  await settled(page, 50)
  assert.equal((await read(page)).tabindex, null)
  await page.evaluate(() => window.show({ chips: ['000-451', 'Owned', 'Home server with a long class name', '€84.89 inside', 'Spare'] }))
  await settled(page, 100)
  const grown = await read(page)
  assert.equal(grown.tabindex, '0', 'a chip added makes it scroll')
  assert.ok(oneLine(grown.items), 'still one line')
  await page.evaluate(() => window.show({ chips: ['000-451', 'Owned', 'Home'], width: 358 }))
  await settled(page, 50)
  assert.equal((await read(page)).tabindex, null)
  await page.evaluate(() => window.show({ width: 120 }))
  await settled(page, 100)
  assert.equal((await read(page)).tabindex, '0', 'a narrower column makes it scroll')
  await page.close()
})

test('the row\'s bleed takes no press: a crumb\'s tap area reaching into the gap above keeps it; the chips keep theirs', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await settled(page, 50)
  const hits = await page.evaluate(() => {
    const crumb = document.getElementById('crumb').getBoundingClientRect()
    const row = document.getElementById('row')
    const chip = row.children[0].getBoundingClientRect()
    const x = chip.left + 5
    const at = y => document.elementFromPoint(x, y)?.closest('#crumb, #row > *, #row')?.id || document.elementFromPoint(x, y)?.closest('#row > *')?.dataset.index
    return {
      overlapping: row.getBoundingClientRect().top < crumb.bottom + 7,
      gap: at(crumb.bottom + 5),
      chip: at(chip.top + chip.height / 2),
    }
  })
  assert.equal(hits.overlapping, true, 'the bleed reaches the crumb\'s tap area')
  assert.equal(hits.gap, 'crumb', 'a press in the gap is the crumb\'s')
  assert.equal(hits.chip, '0', 'a press on a chip is the chip\'s')
  await page.close()
})

test('a finger swiping a chip sideways scrolls the row', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', { ...phone, hasTouch: true, isMobile: true })
  await settled(page, 50)
  const box = await page.locator('#row > :nth-child(3)').boundingBox()
  let x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 0; i < 8; i += 1) {
    x -= 15
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  await page.waitForTimeout(300)
  const seen = await read(page)
  assert.ok(seen.row.scrollLeft > 20, `scrolled: ${seen.row.scrollLeft}`)
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// A Thing's chips on a phone stay on one line: what does not fit scrolls
// sideways with no scrollbar, a side hiding chips fades, every chip can be
// scrolled to in its order, and the keyboard reaches them. Layout and
// scrolling, so a real browser.
after(closeBrowser)

const phone = { viewport: { width: 390, height: 844 } }

const read = page => page.evaluate(() => {
  const row = document.getElementById('row')
  const box = row.getBoundingClientRect()
  const items = [...row.querySelector('.ik-scroll-row__track').children].map((item) => {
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
  await until(page, () => document.getElementById('row').className.includes('--after'), false)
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
  // At its end, a narrower column hides more at the end: no scroll event,
  // the track's width the same; the row's own box says so.
  await page.evaluate(() => window.show({ width: 358, chips: ['000-451', 'Owned', 'Home server', 'In list Network gear', 'Fills Disk of its NAS', '€84.89 inside'] }))
  await settled(page, 50)
  await page.evaluate(() => { const row = document.getElementById('row'); row.scrollLeft = row.scrollWidth })
  assert.equal(await until(page, () => document.getElementById('row').className.includes('--after'), false), false, 'at the end')
  await page.evaluate(() => window.show({ width: 300 }))
  assert.equal(await until(page, () => document.getElementById('row').className.includes('--after'), true), true, 'narrowed at the end, the end fades')
  await page.close()
})

test('the row\'s bleed takes no press: a crumb\'s tap area reaching into the gap above keeps it; the chips keep theirs', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await settled(page, 50)
  const hits = await page.evaluate(() => {
    const crumb = document.getElementById('crumb').getBoundingClientRect()
    const row = document.getElementById('row')
    const chip = row.querySelector('[data-index="0"]').getBoundingClientRect()
    const x = chip.left + 5
    const at = (y) => {
      const hit = document.elementFromPoint(x, y)
      return hit?.closest('#crumb')?.id ?? hit?.closest('[data-index]')?.dataset.index ?? hit?.id
    }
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
  const box = await page.locator('[data-index="2"]').boundingBox()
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

/** A finger's swipe of 120px to the left from (x, y), as CDP touch events. */
async function swipe(page, x, y) {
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
}

/** The middle of the gap between chips `a` and `a + 1`. */
const gap = (page, a) => page.evaluate((a) => {
  const left = document.querySelector(`[data-index="${a}"]`).getBoundingClientRect()
  const right = document.querySelector(`[data-index="${a + 1}"]`).getBoundingClientRect()
  return { x: (left.right + right.left) / 2, y: left.top + left.height / 2 }
}, a)

test('a swipe or a wheel that starts in a gap between chips scrolls the row too', { skip }, async () => {
  const touch = await openPage('../fixtures/v2-scroll-row-page.mjs', { ...phone, hasTouch: true, isMobile: true })
  await settled(touch, 50)
  const at = await gap(touch, 1)
  await swipe(touch, at.x, at.y)
  assert.ok((await read(touch)).row.scrollLeft > 20, 'the swipe from a gap scrolled it')
  await touch.close()

  const mouse = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await settled(mouse, 50)
  const there = await gap(mouse, 1)
  await mouse.mouse.move(there.x, there.y)
  await mouse.mouse.wheel(0, 120)
  await settled(mouse, 100)
  assert.ok((await read(mouse)).row.scrollLeft > 0, 'a wheel in a gap scrolled it')
  await mouse.evaluate(() => { document.getElementById('row').scrollLeft = 0 })
  await mouse.mouse.wheel(120, 0)
  await settled(mouse, 100)
  assert.ok((await read(mouse)).row.scrollLeft > 0, 'a sideways wheel (a trackpad) in a gap scrolled it')
  await mouse.close()
})

test('a chip renamed so the row no longer fits fades and becomes a keyboard stop', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await page.evaluate(() => window.show({ chips: ['000-451', 'Owned', 'NAS'] }))
  await settled(page, 50)
  assert.equal((await read(page)).tabindex, null)
  await page.evaluate(() => { document.querySelector('[data-index="2"] .ik-chip__label').textContent = 'Network attached storage for the family photos' })
  assert.equal(await until(page, () => document.getElementById('row').getAttribute('tabindex'), '0'), '0', 'a stop')
  assert.match((await read(page)).mask, /gradient/, 'the end fades')
  await page.close()
})

for (const [edge, width, scrolled] of [['start', 358, 'end'], ['end', 300, 'start']]) {
  for (const input of ['mouse', 'touch']) {
    test(`a ${input} press on a link chip the ${edge} edge cuts follows the link`, { skip }, async () => {
      const options = input === 'touch' ? { ...phone, hasTouch: true, isMobile: true } : phone
      const page = await openPage('../fixtures/v2-scroll-row-page.mjs', options)
      await page.evaluate(width => window.show({ width }), width)
      await settled(page, 50)
      // The row at its other end, so the link chip #c3 stands cut by this edge.
      const at = await page.evaluate(([edge, scrolled]) => {
        const row = document.getElementById('row')
        const link = document.querySelector('[data-index="3"]')
        if (scrolled === 'end') {
          const box = row.getBoundingClientRect()
          row.scrollLeft = link.getBoundingClientRect().right - box.left + row.scrollLeft - 60
        }
        else row.scrollLeft = 0
        const view = row.getBoundingClientRect()
        const chip = link.getBoundingClientRect()
        const visibleLeft = Math.max(chip.left, view.left)
        const visibleRight = Math.min(chip.right, view.right)
        return {
          cut: chip.left < view.left || chip.right > view.right,
          x: edge === 'start' ? visibleLeft + 6 : visibleRight - 6,
          y: chip.top + chip.height / 2,
        }
      }, [edge, scrolled])
      assert.equal(at.cut, true, `the ${edge} edge cuts the chip`)
      if (input === 'touch') await page.touchscreen.tap(at.x, at.y)
      else await page.mouse.click(at.x, at.y)
      assert.equal(await until(page, () => location.hash, '#c3'), '#c3', 'followed')
      await page.close()
    })
  }
}

test('after a press dragged off the row (no click, no cancel), Tab onto a cut link chip still brings it clear of the fade', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  // A column where the end edge cuts the link chip #c3.
  await page.evaluate(() => window.show({ width: 300 }))
  await settled(page, 50)
  const box = await page.locator('[data-index="1"]').boundingBox()
  const off = await page.locator('#after').boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(off.x + 10, off.y + off.height / 2, { steps: 4 })
  await page.mouse.up()
  await page.evaluate(() => { document.getElementById('row').scrollLeft = 0 })
  await settled(page, 50)
  const cut = await read(page)
  assert.ok(cut.items[3].right > cut.row.right, 'the end edge cuts it')
  // On to the link chip (past the crumb and the row, wherever the press left the focus).
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(() => document.activeElement?.dataset.index === '3')) break
  }
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.index), '3', 'the link chip has the focus')
  const seen = await read(page)
  assert.ok(seen.items[3].right <= seen.row.right - 20, `clear of the fade: ${JSON.stringify({ chip: seen.items[3], row: seen.row })}`)
  await page.close()
})

for (const [before, how] of [['a click on a chip', 'click'], ['a swipe', 'swipe']]) {
  test(`after ${before}, focus() on a cut link chip reveals it`, { skip }, async () => {
    const options = how === 'swipe' ? { ...phone, hasTouch: true, isMobile: true } : phone
    const page = await openPage('../fixtures/v2-scroll-row-page.mjs', options)
    await page.evaluate(() => window.show({ width: 300 }))
    await settled(page, 50)
    const box = await page.locator('[data-index="1"]').boundingBox()
    if (how === 'click') await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    else await swipe(page, box.x + box.width / 2, box.y + box.height / 2)
    await page.evaluate(() => { document.getElementById('row').scrollLeft = 0 })
    await settled(page, 50)
    assert.ok((await read(page)).items[3].right > (await read(page)).row.right, 'the end edge cuts it')
    await page.evaluate(() => document.querySelector('[data-index="3"]').focus())
    const seen = await read(page)
    assert.ok(seen.row.scrollLeft > 0 && seen.items[3].right <= seen.row.right - 20, `revealed: ${JSON.stringify({ chip: seen.items[3], row: seen.row })}`)
    await page.close()
  })
}

// 2.69.0 (Rei r3 on #436): `reveal(element)` is public; an element outside the row moves nothing.
test('reveal: a cut item comes 24px clear of the fade; an element outside the row moves nothing', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  await settled(page, 50)
  await page.evaluate(() => window.reveal('[data-index="4"]'))
  await settled(page, 100)
  const shown = await read(page)
  const item = shown.items[4]
  const atEnd = shown.row.scrollLeft >= shown.row.scrollWidth - shown.row.clientWidth - 1
  assert.ok(shown.row.scrollLeft > 0, 'the row scrolled to it')
  assert.ok(item.right <= shown.row.right - 23.5 || atEnd, `clear of the fade: ${JSON.stringify({ item, row: shown.row })}`)
  assert.ok(item.left >= shown.row.left + 23.5, 'clear of the start fade too')
  const before = shown.row.scrollLeft
  await page.evaluate(() => window.reveal('#after'))
  await settled(page, 100)
  assert.equal((await read(page)).row.scrollLeft, before, 'outside the row: nothing moves')
  await page.close()
})

// Rei r4 on #436: a wrapper narrower than the row but wider than the room
// between its fades is not an item that fits: its focused button comes clear.
test('a focused button in a wrapper wider than the room between the fades comes clear of them', { skip }, async () => {
  const page = await openPage('../fixtures/v2-scroll-row-page.mjs', phone)
  for (const width of [300, 330, 350, 360, 380]) {
    await page.evaluate(w => window.show({ wrapper: w }), width)
    await settled(page, 50)
    await page.evaluate(() => { document.getElementById('row').scrollLeft = 0 })
    for (const label of ['One', 'Two', 'Three']) {
      await page.focus(`.wrapped:nth-child(${['One', 'Two', 'Three'].indexOf(label) + 1})`)
      await settled(page, 50)
      const seen = await page.evaluate(() => {
        const row = document.getElementById('row')
        const box = row.getBoundingClientRect()
        const focused = document.activeElement.getBoundingClientRect()
        return {
          left: focused.left - box.left, right: box.right - focused.right,
          atStart: row.scrollLeft <= 0, atEnd: row.scrollLeft >= row.scrollWidth - row.clientWidth - 1,
        }
      })
      assert.ok((seen.left >= 23.5 || seen.atStart) && (seen.right >= 23.5 || seen.atEnd), `${width}px wrapper, ${label}: ${JSON.stringify(seen)}`)
    }
  }
  await page.close()
})

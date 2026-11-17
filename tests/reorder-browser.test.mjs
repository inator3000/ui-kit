import assert from './support/assert.mjs'
import { readFile } from 'node:fs/promises'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, slowMotion, until } from './support/browser.mjs'

// useReorder (thinginator3000, Misaka 2026-11-15): a list's cards were
// dragged by the browser's own drag and drop, which carried the link's text
// or a stray image, showed no slot and slid nothing aside. These drive a
// real mouse, a real finger and the keyboard in Chromium over a column of
// link rows, a grid of tiles, a column with a handle and a column longer
// than its scroller (tests/fixtures/reorder-page.mjs).
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/reorder-page.mjs')
})
after(closeBrowser)

const order = name => page.evaluate(name => [...window.state[name]], name)
const moves = () => page.evaluate(() => window.state.moves.map(move => [...move]))
const followed = () => page.evaluate(() => [...window.state.followed])

/** The item called `name` in the list `list`: its box on the screen. */
async function box(list, name) {
  return page.evaluate(([list, name]) => {
    const { left, top, width, height } = document.querySelector(`#${list} [data-name="${name}"]`).getBoundingClientRect()
    return { left, top, width, height }
  }, [list, name])
}

/** The slot the dragged item will land in (the container's ::after), on the screen, or null. */
async function slot(list) {
  return page.evaluate((list) => {
    const container = document.getElementById(list)
    if (!container.classList.contains('ik-reorder-active')) return null
    const after = getComputedStyle(container, '::after')
    const origin = container.getBoundingClientRect()
    return {
      left: origin.left + container.clientLeft + parseFloat(after.left),
      top: origin.top + container.clientTop + parseFloat(after.top),
      width: parseFloat(after.width),
      height: parseFloat(after.height),
    }
  }, list)
}

const centre = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
const near = (a, b) => Math.abs(a - b) < 1.5
const sameBox = (a, b) => near(a.left, b.left) && near(a.top, b.top) && near(a.width, b.width) && near(a.height, b.height)

async function reset() {
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // A drop of the test before still settling tells its move after it has settled.
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
  await page.evaluate(() => {
    const names = n => Array.from({ length: n }, (_, i) => `Item ${i + 1}`)
    Object.assign(window.state, { rows: names(5), tiles: names(6), handled: names(4), long: names(14), wide: names(4), handleOn: true, enabledOn: true, moves: [], followed: [] })
    document.getElementById('scroller').scrollTop = 0
    window.getSelection().removeAllRanges()
  })
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
}

/** Press on `from` (a point), go to `to` in steps, as a hand does, and wait for the others to have slid aside. */
async function pressAndGo(from, to, steps = 12) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps })
  await settled(page, 0)
}

test('a row dragged over the third lands there; the slot shows where while it is held', { skip }, async () => {
  await reset()
  const third = await box('rows', 'Item 3')
  const before = await box('rows', 'Item 1')
  await pressAndGo(centre(before), { x: centre(third).x, y: centre(third).y + 4 })
  // Held: the slot is where the third row ends (the row goes after it),
  // the second and third have slid up to make room.
  const first = await box('rows', 'Item 1')
  const held = await slot('rows')
  assert.ok(held, 'a slot while a row is held')
  assert.ok(near(held.top + held.height, third.top + third.height), `the slot ends where the third row did: ${JSON.stringify({ held, third })}`)
  assert.ok(near(held.height, first.height / 1.02) || near(held.height, first.height), 'the slot is the dragged row\'s height')
  assert.equal(await page.evaluate(() => window.rowsReorder.target.value), 2)
  const second = await box('rows', 'Item 2')
  assert.ok(near(second.top, before.top), `the second row slid up into the first one's place: ${second.top}, ${before.top}`)
  assert.deepEqual(await moves(), [], 'nothing moved before the drop')
  await page.mouse.up()
  assert.deepEqual(await until(page, () => window.state.moves.length, 1), 1)
  assert.deepEqual(await moves(), [['rows', 0, 2]])
  assert.deepEqual(await order('rows'), ['Item 2', 'Item 3', 'Item 1', 'Item 4', 'Item 5'])
  assert.deepEqual(await followed(), [], 'the drop is not a click on the link')
  assert.equal(await page.evaluate(() => window.getSelection().toString()), '', 'no text selected by the drag')
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted, .ik-reorder-shifting'), false)
  // Settled: the row sits in its new place, with nothing left on it.
  assert.equal(await page.evaluate(() => document.querySelector('#rows [data-name="Item 1"]').style.transform), '')
})

test('a lifted copy of the item follows the pointer above everything, its place kept; no selection and no native drag meanwhile', { skip }, async () => {
  await reset()
  await page.evaluate(() => {
    window.nativeDrags = 0
    // After the kit's own listener (on the window, capturing): whether the browser's drag went ahead.
    document.addEventListener('dragstart', (event) => { if (!event.defaultPrevented) window.nativeDrags += 1 })
  })
  const start = centre(await box('rows', 'Item 2'))
  // On the picture in the row: the browser would drag the image.
  const image = await page.evaluate(() => {
    const { left, top, width, height } = document.querySelector('#rows [data-name="Item 2"] img').getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2 }
  })
  await pressAndGo(image, { x: image.x + 30, y: image.y + 60 })
  const lifted = await page.evaluate(() => {
    const row = document.querySelector('#rows [data-name="Item 2"]')
    const copies = [...document.querySelectorAll('body > .ik-reorder-lifted')]
    const copy = copies[0]
    const { left, top, width, height } = copy.getBoundingClientRect()
    const style = getComputedStyle(copy)
    return {
      copies: copies.length,
      text: copy.textContent,
      shadow: style.boxShadow !== 'none',
      fixed: style.position,
      hiddenFromReaders: copy.getAttribute('aria-hidden'),
      place: getComputedStyle(row).visibility,
      select: getComputedStyle(document.body).userSelect,
      box: { left, top, width, height },
    }
  })
  const { box: copyBox, ...look } = lifted
  assert.deepEqual(look, { copies: 1, text: 'Item 2⋮', shadow: true, fixed: 'fixed', hiddenFromReaders: 'true', place: 'hidden', select: 'none' })
  assert.ok(Math.abs(centre(copyBox).y - (start.y + 60)) < 4 && Math.abs(centre(copyBox).x - (start.x + 30)) < 6, `the copy follows the pointer: ${JSON.stringify(copyBox)}`)
  assert.equal(await page.evaluate(() => window.nativeDrags), 0, 'the browser dragged nothing of its own')
  // Whatever the browser would start on the picture or the link while the item is held is refused.
  const refused = await page.evaluate(() => {
    const event = new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() })
    document.querySelector('#rows [data-name="Item 2"] img').dispatchEvent(event)
    return event.defaultPrevented
  })
  assert.equal(refused, true)
  await page.mouse.up()
})

test('a tile dragged across a grid lands in the slot under it', { skip }, async () => {
  await reset()
  const fifth = await box('tiles', 'Item 5')
  await pressAndGo(centre(await box('tiles', 'Item 1')), centre(fifth))
  assert.ok(sameBox(await slot('tiles'), fifth), 'the slot is the fifth tile\'s place')
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['tiles', 0, 4]])
  assert.deepEqual(await order('tiles'), ['Item 2', 'Item 3', 'Item 4', 'Item 5', 'Item 1', 'Item 6'])
})

test('Escape puts the item back: no move, and letting go after is not a click', { skip }, async () => {
  await reset()
  const third = await box('rows', 'Item 3')
  await pressAndGo(centre(await box('rows', 'Item 1')), centre(third))
  assert.ok(await slot('rows'))
  await page.keyboard.press('Escape')
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
  await page.mouse.up()
  await page.waitForTimeout(250)
  assert.deepEqual(await moves(), [])
  assert.deepEqual(await order('rows'), ['Item 1', 'Item 2', 'Item 3', 'Item 4', 'Item 5'])
  assert.deepEqual(await followed(), [])
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('#rows .item')].map(el => el.style.transform).join('')), '')
})

test('a click on an item, or a press that moves less than the dead zone, still follows its link', { skip }, async () => {
  await reset()
  await page.click('#rows [data-name="Item 2"] span')
  const point = centre(await box('rows', 'Item 4'))
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  await page.mouse.move(point.x + 3, point.y + 2, { steps: 3 })
  await page.mouse.up()
  assert.deepEqual(await followed(), ['Item 2', 'Item 4'])
  assert.deepEqual(await moves(), [])
})

test('a press on a control inside the item (its ⋮) is the control\'s, not a drag', { skip }, async () => {
  await reset()
  const menu = await page.evaluate(() => {
    const { left, top, width, height } = document.querySelector('#rows [data-name="Item 1"] .menu').getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2 }
  })
  await pressAndGo(menu, { x: menu.x, y: menu.y + 90 })
  assert.equal(await page.evaluate(() => window.rowsReorder.dragging.value), null)
  await page.mouse.up()
  assert.deepEqual(await moves(), [])
})

test('with a handle, only a press on the handle picks the item up', { skip }, async () => {
  await reset()
  const third = await box('handled', 'Item 3')
  const name = await page.evaluate(() => {
    const { left, top, height } = document.querySelector('#handled [data-name="Item 1"] span:not(.ik-reorder-handle)').getBoundingClientRect()
    return { x: left + 4, y: top + height / 2 }
  })
  await pressAndGo(name, { x: name.x, y: centre(third).y + 4 })
  assert.equal(await page.evaluate(() => window.handledReorder.dragging.value), null, 'not by its name')
  await page.mouse.up()
  const handle = await page.evaluate(() => {
    const { left, top, width, height } = document.querySelector('#handled [data-name="Item 1"] .ik-reorder-handle').getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2 }
  })
  await pressAndGo(handle, { x: handle.x, y: centre(third).y + 4 })
  assert.equal(await page.evaluate(() => window.handledReorder.dragging.value), 0, 'by its handle')
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['handled', 0, 2]])
})

test('a handle given as a getter is read at each press: turned off, a press on the item picks it up', { skip }, async () => {
  await reset()
  await page.evaluate(() => { window.state.handleOn = false })
  const third = await box('handled', 'Item 3')
  const name = await page.evaluate(() => {
    const { left, top, height } = document.querySelector('#handled [data-name="Item 1"] span:not(.ik-reorder-handle)').getBoundingClientRect()
    return { x: left + 4, y: top + height / 2 }
  })
  await pressAndGo(name, { x: name.x, y: centre(third).y + 4 })
  assert.equal(await page.evaluate(() => window.handledReorder.dragging.value), 0, 'by its name')
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['handled', 0, 2]])
})

test('enabled given as a getter is read at each press: turned off, the handle picks nothing up', { skip }, async () => {
  await reset()
  await page.evaluate(() => { window.state.enabledOn = false })
  const third = await box('handled', 'Item 3')
  const handle = await page.evaluate(() => {
    const { left, top, width, height } = document.querySelector('#handled [data-name="Item 1"] .ik-reorder-handle').getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2 }
  })
  await pressAndGo(handle, { x: handle.x, y: centre(third).y + 4 })
  assert.equal(await page.evaluate(() => window.handledReorder.dragging.value), null, 'not while it is off')
  await page.mouse.up()
  await page.evaluate(() => { window.state.enabledOn = true })
  await pressAndGo(handle, { x: handle.x, y: centre(third).y + 4 })
  assert.equal(await page.evaluate(() => window.handledReorder.dragging.value), 0, 'once it is on again')
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['handled', 0, 2]])
})

test('the others slide aside in 180ms, and at once under reduced motion, where the drop lands at once too', { skip }, async () => {
  await reset()
  const third = await box('rows', 'Item 3')
  const over = { x: centre(third).x, y: centre(third).y + 4 }
  await pressAndGo(centre(await box('rows', 'Item 1')), over)
  const moving = () => page.evaluate(() => [
    getComputedStyle(document.querySelector('#rows [data-name="Item 2"]')).transitionDuration,
    getComputedStyle(document.getElementById('rows'), '::after').transitionDuration.split(',')[0].trim(),
  ])
  assert.deepEqual(await moving(), ['0.18s', '0.18s'])
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await reset()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await pressAndGo(centre(await box('rows', 'Item 1')), over)
  assert.deepEqual(await moving(), ['0s', '0s'])
  await page.mouse.up()
  // No settling to wait for: the order is the new one as soon as the hand lets go.
  assert.deepEqual(await moves(), [['rows', 0, 2]])
  assert.equal(await page.evaluate(() => !!document.querySelector('.ik-reorder-lifted')), false)
})

test('a move, dragged or by Move up and down, is told to a screen reader', { skip }, async () => {
  await reset()
  await page.evaluate(() => window.rowsReorder.move(3, 2))
  assert.deepEqual(await moves(), [['rows', 3, 2]])
  assert.equal(await until(page, () => document.querySelector('.ik-reorder-status')?.textContent, 'Item 4 moved to position 3 of 5'), 'Item 4 moved to position 3 of 5')
  assert.equal(await page.evaluate(() => document.querySelector('.ik-reorder-status').getAttribute('aria-live')), 'polite')
  const fifth = await box('tiles', 'Item 6')
  await pressAndGo(centre(await box('tiles', 'Item 2')), centre(fifth))
  await page.mouse.up()
  assert.equal(await until(page, () => document.querySelector('.ik-reorder-status')?.textContent, 'Item 2 moved to position 6 of 6'), 'Item 2 moved to position 6 of 6')
})

test('held at the scroller\'s edge, the list scrolls, and the item lands below what was on the screen', { skip }, async () => {
  await reset()
  const scroller = await page.evaluate(() => {
    const { left, top, width, height } = document.getElementById('scroller').getBoundingClientRect()
    return { left, top, width, height }
  })
  const start = centre(await box('long', 'Item 1'))
  await pressAndGo(start, { x: start.x, y: scroller.top + scroller.height - 6 })
  const scrolled = await until(page, () => document.getElementById('scroller').scrollTop > 150, true)
  assert.equal(scrolled, true, 'the scroller moved while the item was held at its bottom edge')
  await page.mouse.move(start.x, scroller.top + scroller.height / 2, { steps: 4 })
  const to = await page.evaluate(() => window.longReorder.target.value)
  assert.ok(to > 4, `the target is past what showed at first: ${to}`)
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['long', 0, to]])
})

test('a finger picks an item up after a long press and drags it; a quick swipe scrolls instead', { skip }, async () => {
  const touch = await (await import('./support/browser.mjs')).openPage('../fixtures/reorder-page.mjs', { hasTouch: true })
  try {
    const cdp = await touch.context().newCDPSession(touch)
    const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    const where = name => touch.evaluate((name) => {
      // On the name, away from the ⋮: Chromium moves a finger's press onto a control near it.
      const { left, top, height } = document.querySelector(`#rows [data-name="${name}"] span`).getBoundingClientRect()
      return { x: left + 8, y: top + height / 2 }
    }, name)
    const a = await where('Item 1')
    const c = await where('Item 3')
    // A swipe at once: no pick-up.
    await finger('touchStart', a.x, a.y)
    for (let i = 1; i <= 6; i++) await finger('touchMove', a.x, a.y + i * 15)
    await finger('touchEnd')
    assert.equal(await touch.evaluate(() => window.rowsReorder.dragging.value), null)
    assert.deepEqual(await touch.evaluate(() => window.state.moves.length), 0)
    // Held, then moved: picked up and dropped after the third.
    await finger('touchStart', a.x, a.y)
    await touch.waitForTimeout(500)
    assert.equal(await touch.evaluate(() => window.rowsReorder.dragging.value), 0)
    for (let i = 1; i <= 8; i++) await finger('touchMove', a.x, a.y + ((c.y + 4 - a.y) * i) / 8)
    await finger('touchEnd')
    await until(touch, () => window.state.moves.length, 1)
    assert.deepEqual(await touch.evaluate(() => window.state.moves.map(m => [...m])), [['rows', 0, 2]])
  } finally {
    await touch.close()
  }
})

test('setLiftedDragImage hands the browser a lifted copy of the element, held where the pointer took it, gone after', { skip }, async () => {
  await reset()
  const result = await page.evaluate(async () => {
    const { setLiftedDragImage } = window.reorderKit
    const row = document.querySelector('#rows [data-name="Item 2"]')
    const rect = row.getBoundingClientRect()
    const data = new DataTransfer()
    let given = null
    data.setDragImage = (element, x, y) => { given = { element, x, y } }
    const event = new DragEvent('dragstart', { dataTransfer: data, clientX: rect.left + 10, clientY: rect.top + 5 })
    setLiftedDragImage(event, row)
    const copy = given.element.firstElementChild
    const during = {
      inPage: given.element.isConnected,
      lifted: copy.classList.contains('ik-reorder-lifted'),
      text: copy.textContent,
      width: copy.getBoundingClientRect().width,
      shadow: getComputedStyle(copy).boxShadow !== 'none',
      held: [given.x - 24, given.y - 24],
    }
    await new Promise(resolve => setTimeout(resolve, 20))
    return { ...during, after: given.element.isConnected, rowWidth: rect.width }
  })
  assert.deepEqual(result, { inPage: true, lifted: true, text: 'Item 2⋮', width: result.rowWidth, shadow: true, held: [10, 5], after: false, rowWidth: result.rowWidth })
})

test('held outside the card that clips the list, the lifted copy is still whole on the screen', { skip }, async () => {
  await reset()
  const first = await box('rows', 'Item 1')
  const card = await page.evaluate(() => {
    const { left, top, width, height } = document.getElementById('card').getBoundingClientRect()
    return { left, top, width, height }
  })
  // Up and to the left, the row's top left corner out of the card.
  await pressAndGo(centre(first), { x: centre(first).x - 20, y: centre(first).y - 30 })
  const shown = await page.evaluate(() => {
    const copy = document.querySelector('body > .ik-reorder-lifted')
    const { left, top } = copy.getBoundingClientRect()
    // What is on top at the copy's top left corner, a little in, out of
    // the card: a clipped part is not there to hit. The copy lets the
    // pointer through (and is inert), so for this look it does not.
    copy.style.pointerEvents = 'auto'
    copy.inert = false
    const there = document.elementFromPoint(left + 4, top + 4)
    copy.inert = true
    copy.style.pointerEvents = 'none'
    return copy === there || copy.contains(there)
  })
  const held = await page.evaluate(() => document.querySelector('body > .ik-reorder-lifted').getBoundingClientRect().toJSON())
  assert.ok(held.left + 4 < card.left && held.top + 4 < card.top, `the copy's corner is outside the card: ${JSON.stringify({ held, card })}`)
  assert.equal(shown, true)
  await page.keyboard.press('Escape')
  await page.mouse.up()
})

test('the click a browser makes on the item as the hand lets go after a drag is not one; the next click is', { skip }, async () => {
  await reset()
  const result = await page.evaluate(async () => {
    const link = document.querySelector('#rows [data-name="Item 1"]')
    const { left, top, width, height } = link.getBoundingClientRect()
    const at = (dy) => ({ pointerId: 3, pointerType: 'mouse', isPrimary: true, bubbles: true, button: 0, clientX: left + width / 2, clientY: top + height / 2 + dy })
    link.querySelector('span').dispatchEvent(new PointerEvent('pointerdown', at(0)))
    window.dispatchEvent(new PointerEvent('pointermove', at(10)))
    window.dispatchEvent(new PointerEvent('pointermove', at(14)))
    // Released over the item itself, as where the pointer ends up may be: the click goes to the link.
    window.dispatchEvent(new PointerEvent('pointerup', at(14)))
    link.click()
    const afterDrop = [...window.state.followed]
    await new Promise(resolve => setTimeout(resolve, 20))
    link.click()
    return { afterDrop, later: [...window.state.followed] }
  })
  assert.deepEqual(result, { afterDrop: [], later: ['Item 1'] })
})

test('--ik-reorder-duration, however it is written, is how long the drop takes to settle, the move told after it', { skip }, async () => {
  await reset()
  await page.evaluate(() => document.getElementById('rows').style.setProperty('--ik-reorder-duration', 'calc(300ms * 2)'))
  try {
    const third = await box('rows', 'Item 3')
    await pressAndGo(centre(await box('rows', 'Item 1')), { x: centre(third).x, y: centre(third).y + 4 })
    await page.mouse.up()
    await page.waitForTimeout(300)
    // Half way: still settling into the slot.
    assert.deepEqual(await page.evaluate(() => ({ copy: !!document.querySelector('body > .ik-reorder-lifted'), moves: window.state.moves.length })), { copy: true, moves: 0 })
    assert.equal(await until(page, () => window.state.moves.length, 1), 1)
  } finally {
    await page.evaluate(() => document.getElementById('rows').style.removeProperty('--ik-reorder-duration'))
  }
})

test('an item a long press picks up is marked so iOS opens no callout on it; a list with a handle is not', { skip }, async () => {
  const marks = await page.evaluate(() => {
    const items = list => [...document.querySelectorAll(`#${list} [data-reorder-index]`)]
    return {
      pressed: items('rows').length > 0 && items('rows').every(item => item.hasAttribute('data-reorder-press')),
      handled: items('handled').some(item => item.hasAttribute('data-reorder-press')),
    }
  })
  assert.deepEqual(marks, { pressed: true, handled: false })
  // Chromium has no -webkit-touch-callout to compute, so the rule is read
  // from the stylesheet the package ships.
  const css = await readFile(new URL('../dist/v2.css', import.meta.url), 'utf8')
  assert.ok(/\[data-reorder-press\]\s*\{[^}]*-webkit-touch-callout\s*:\s*none/.test(css), 'dist/v2.css shuts the callout on [data-reorder-press]')
})

/** The slot over the next `count` frames, as each is painted. */
function slotFrames(list, count = 6) {
  return page.evaluate(([list, count]) => new Promise(resolve => {
    const frames = []
    const read = () => {
      const container = document.getElementById(list)
      const after = getComputedStyle(container, '::after')
      const origin = container.getBoundingClientRect()
      frames.push(container.classList.contains('ik-reorder-active')
        ? {
            left: origin.left + container.clientLeft + parseFloat(after.left),
            top: origin.top + container.clientTop + parseFloat(after.top),
            width: parseFloat(after.width),
            height: parseFloat(after.height),
          }
        : null)
      if (frames.length < count) requestAnimationFrame(read)
      else resolve(frames)
    }
    read()
  }), [list, count])
}

test('the slot appears under the item as it is lifted, not sliding in from the list\'s corner; from there it slides to where the item goes', { skip }, async () => {
  await reset()
  // The second drag of the rows comes after a drop: it starts the same way.
  for (const [list, name, other] of [['rows', 'Item 3', 'Item 5'], ['rows', 'Item 2', 'Item 4'], ['tiles', 'Item 5', 'Item 2']]) {
    const own = await box(list, name)
    const there = await box(list, other)
    // Slowed, a slide from the corner would still be on its way in every frame sampled.
    const [lifted, sliding] = await slowMotion(page, async () => {
      await page.mouse.move(centre(own).x, centre(own).y)
      await page.mouse.down()
      await page.mouse.move(centre(own).x + 8, centre(own).y + 8, { steps: 2 })
      const lifted = await slotFrames(list)
      await page.mouse.move(centre(there).x, centre(there).y + 4, { steps: 4 })
      // A tenth of the slowed slide in: well on its way, far from there.
      await page.waitForTimeout(1500)
      return [lifted, await slot(list)]
    })
    for (const frame of lifted) assert.ok(frame && sameBox(frame, own), `${list} ${name}: the slot is the item's own place from the first frame: ${JSON.stringify({ frame, own })}`)
    // Moving on, it slides: on its way, neither where it was nor yet there.
    assert.ok(sliding && !sameBox(sliding, own) && !sameBox(sliding, there), `${list} ${name}: the slot slides on to ${other}: ${JSON.stringify({ sliding, own, there })}`)
    await page.mouse.up()
    await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
  }
})

// Last: it takes the page's lists away.
test('a column in a box that scrolls sideways is dragged along its column; the box never scrolls sideways', { skip }, async () => {
  await reset()
  const wrap = await page.evaluate(() => {
    const box = document.getElementById('sideways')
    box.scrollLeft = 0
    const { right } = box.getBoundingClientRect()
    return { right, overflows: box.scrollWidth > box.clientWidth }
  })
  assert.ok(wrap.overflows)
  const first = await box('wide', 'Item 1')
  const third = await box('wide', 'Item 3')
  // Held inside the band where a row of tabs scrolls (50px of this box),
  // clear of the last pixels where Chromium scrolls a box under a press itself.
  const x = wrap.right - 35
  await pressAndGo({ x, y: centre(first).y }, { x, y: centre(third).y + 4 })
  await new Promise(resolve => setTimeout(resolve, 400))
  assert.equal(await page.evaluate(() => document.getElementById('sideways').scrollLeft), 0)
  await page.mouse.up()
  assert.deepEqual(await until(page, () => window.state.moves.length, 1), 1)
  assert.deepEqual(await moves(), [['wide', 0, 2]])
})

test('a list unmounted while a drop settles is not told of the move, and leaves nothing behind', { skip }, async () => {
  await reset()
  const third = await box('rows', 'Item 3')
  await pressAndGo(centre(await box('rows', 'Item 1')), { x: centre(third).x, y: centre(third).y + 4 })
  await page.mouse.up()
  await page.evaluate(() => window.app.unmount())
  await page.waitForTimeout(400)
  assert.deepEqual(await page.evaluate(() => ({
    moves: window.state.moves.length,
    copies: document.querySelectorAll('.ik-reorder-lifted').length,
    reordering: document.documentElement.classList.contains('ik-reordering'),
  })), { moves: 0, copies: 0, reordering: false })
})

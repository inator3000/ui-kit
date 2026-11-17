import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// useReorderLists (thinginator3000 Dashboard v2, 2026-11-17): a dashboard
// card goes from the main column to the side one by the same drag that
// orders a column. These drive a real mouse and the keyboard in Chromium
// over two columns side by side, then one under the other as on a phone, an
// empty list, a list that takes nothing and two grids (tests/fixtures/reorder-lists-page.mjs).
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/reorder-lists-page.mjs')
})
after(closeBrowser)

const state = name => page.evaluate(name => [...window.state[name]], name)
const moves = () => page.evaluate(() => window.state.moves.map(move => [...move]))
const targetOf = () => page.evaluate(() => {
  const at = window.listsReorder.target.value
  return at && { list: at.list, index: at.index }
})

async function box(name) {
  return page.evaluate((name) => {
    const { left, top, width, height } = document.querySelector(`[data-name="${name}"]`).getBoundingClientRect()
    return { left, top, width, height }
  }, name)
}

async function listBox(list) {
  return page.evaluate((list) => {
    const { left, top, width, height } = document.getElementById(list).getBoundingClientRect()
    return { left, top, width, height }
  }, list)
}

/** The slot in `list` (its container's ::after) on the screen, or null where none shows. */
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

async function reset({ stacked = false } = {}) {
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
  await page.evaluate((stacked) => {
    window.reset()
    window.stacked(stacked)
  }, stacked)
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
}

/** Press on the middle of `name`, take it in steps to `to`, as a hand does, and wait for the others to have slid. */
async function hold(name, to) {
  const from = centre(await box(name))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 14 })
  await settled(page, 0)
}

test('a card held over the other column makes room there, its own column closing up; dropped, it goes there', { skip }, async () => {
  await reset()
  const main2 = await box('Main 2')
  const main3 = await box('Main 3')
  const side1 = await box('Side 1')
  const side2 = await box('Side 2')
  await hold('Main 2', { x: centre(side2).x, y: side2.top + 5 })

  assert.deepEqual(await targetOf(), { list: 1, index: 1 })
  assert.equal(await slot('main'), null, 'no slot left in its own column')
  const held = await slot('side')
  assert.ok(held, 'the slot shows in the side column')
  assert.ok(near(held.top, side2.top) && near(held.left, side1.left), `before Side 2: ${JSON.stringify({ held, side2 })}`)
  assert.ok(near(held.width, side1.width), `as wide as the side column's cards: ${held.width}, ${side1.width}`)
  assert.ok(near(held.height, main2.height), 'as high as the card it takes')
  assert.ok(near((await box('Side 2')).top, side2.top + main2.height + 12), 'Side 2 moved down by the card and a gap')
  assert.ok(near((await box('Side 1')).top, side1.top), 'Side 1 stayed')
  assert.ok(near((await box('Main 3')).top, main2.top), `Main 3 rose into the gap: ${(await box('Main 3')).top}, ${main3.top}`)
  assert.deepEqual(await moves(), [], 'nothing moved before the drop')

  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['main', 1, 'side', 1]])
  assert.deepEqual(await state('side'), ['Side 1', 'Main 2', 'Side 2', 'Side 3'])
  assert.deepEqual(await state('main'), ['Main 1', 'Main 3', 'Main 4'])
  assert.equal(await until(page, () => document.querySelector('.ik-reorder-status')?.textContent, 'Main 2 moved to Side, position 2 of 4'), 'Main 2 moved to Side, position 2 of 4')
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted, .ik-reorder-shifting, [style*="translate"]'), false)
})

test('past the last card of the other column it goes after it', { skip }, async () => {
  await reset()
  const side3 = await box('Side 3')
  await hold('Main 1', { x: centre(side3).x, y: side3.top + side3.height + 30 })
  assert.deepEqual(await targetOf(), { list: 1, index: 3 })
  const held = await slot('side')
  assert.ok(near(held.top, side3.top + side3.height + 12), `after Side 3 and a gap: ${JSON.stringify({ held, side3 })}`)
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['main', 0, 'side', 3]])
  assert.deepEqual(await state('side'), ['Side 1', 'Side 2', 'Side 3', 'Main 1'])
})

test('into an empty list it goes first, the slot in the corner of its content', { skip }, async () => {
  await reset()
  const empty = await listBox('empty')
  const side1 = await box('Side 1')
  await hold('Side 1', centre(empty))
  assert.deepEqual(await targetOf(), { list: 2, index: 0 })
  const held = await slot('empty')
  assert.ok(held, 'a slot in the empty list')
  assert.ok(near(held.left, empty.left + 8) && near(held.top, empty.top + 8), `inside its padding: ${JSON.stringify({ held, empty })}`)
  assert.ok(near(held.width, empty.width - 16) && near(held.height, side1.height), 'as wide as its content, as high as the card')
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['side', 0, 'empty', 0]])
})

test('a list that takes nothing gets no slot and no card; one that gives nothing keeps its own', { skip }, async () => {
  await reset()
  // Over `own`: the main column above is the list it is over.
  await hold('Main 1', centre(await listBox('own')))
  assert.equal(await slot('own'), null)
  assert.notEqual((await targetOf()).list, 3)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
  assert.deepEqual(await moves(), [])

  await hold('Own 1', centre(await box('Side 2')))
  assert.equal((await targetOf()).list, 3, 'Own 1 stays in its own list')
  assert.equal(await slot('side'), null)
  await page.mouse.up()
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
  assert.deepEqual(await moves(), [], 'above its own first card: where it was')

  await page.evaluate(() => window.listsReorder.move({ list: 0, index: 0 }, { list: 3, index: 0 }))
  await page.evaluate(() => window.listsReorder.move({ list: 3, index: 0 }, { list: 0, index: 0 }))
  assert.deepEqual(await moves(), [], 'move() is refused both ways too')
  assert.deepEqual(await state('own'), ['Own 1', 'Own 2'])
})

test('move() takes a card to another list, at its end too, and says where; past the end it does nothing', { skip }, async () => {
  await reset()
  await page.evaluate(() => window.listsReorder.move({ list: 1, index: 0 }, { list: 0, index: 4 }))
  assert.deepEqual(await moves(), [['side', 0, 'main', 4]])
  assert.deepEqual(await state('main'), ['Main 1', 'Main 2', 'Main 3', 'Main 4', 'Side 1'])
  assert.equal(await until(page, () => document.querySelector('.ik-reorder-status')?.textContent, 'Side 1 moved to Main, position 5 of 5'), 'Side 1 moved to Main, position 5 of 5')
  await page.evaluate(() => window.listsReorder.move({ list: 1, index: 0 }, { list: 0, index: 6 }))
  assert.equal((await moves()).length, 1, 'past the end: nothing')
  // Within its own list it says the position alone, as useReorder does.
  await page.evaluate(() => window.listsReorder.move({ list: 0, index: 0 }, { list: 0, index: 1 }))
  assert.equal(await until(page, () => document.querySelector('.ik-reorder-status')?.textContent, 'Main 1 moved to position 2 of 5'), 'Main 1 moved to position 2 of 5')
})

test('with the columns one under the other (a phone), a card dragged down past its column goes into the next', { skip }, async () => {
  await reset({ stacked: true })
  const side2 = await box('Side 2')
  const main = await listBox('main')
  const side = await listBox('side')
  assert.ok(side.top > main.top + main.height, 'the side column is under the main one')
  await hold('Main 4', { x: centre(side2).x, y: side2.top + 5 })
  assert.deepEqual(await targetOf(), { list: 1, index: 1 })
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['main', 3, 'side', 1]])
})

test('Escape over the other column puts the card back and leaves both columns as they were', { skip }, async () => {
  await reset()
  const side2 = await box('Side 2')
  await hold('Main 1', centre(side2))
  assert.equal((await targetOf()).list, 1)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted, .ik-reorder-shifting'), false)
  assert.deepEqual(await moves(), [])
  assert.ok(near((await box('Side 2')).top, side2.top), 'Side 2 back in its place')
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.card')].filter(card => card.style.transform).length), 0)
})

test('into another grid a tile goes beside its last where the row has room; the tiles after the slot move on', { skip }, async () => {
  await reset()
  const b1 = await box('B 1')
  const b2 = await box('B 2')
  const step = b2.left - b1.left
  await hold('A 1', { x: b2.left + b2.width + 40, y: centre(b2).y })
  assert.deepEqual(await targetOf(), { list: 5, index: 2 })
  const end = await slot('gridB')
  assert.ok(near(end.left, b2.left + step) && near(end.top, b2.top), `beside B 2: ${JSON.stringify({ end, b2 })}`)
  await page.mouse.move(centre(b1).x, centre(b1).y, { steps: 8 })
  await settled(page, 0)
  assert.deepEqual(await targetOf(), { list: 5, index: 0 })
  assert.ok(near((await box('B 1')).left, b2.left), 'B 1 moved into B 2\'s place')
  assert.ok(near((await box('B 2')).left, b2.left + step) && near((await box('B 2')).top, b2.top), 'B 2 moved on beside it')
  assert.ok(near((await box('A 2')).left, (await listBox('gridA')).left + 8), 'A 2 closed the gap in its own grid')
  await page.mouse.up()
  await until(page, () => window.state.moves.length, 1)
  assert.deepEqual(await moves(), [['gridA', 0, 'gridB', 0]])
  assert.deepEqual(await state('gridB'), ['A 1', 'B 1', 'B 2'])
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// useReorderLists over lists one under another whose application closes the
// place of the card dragged out of a list while another list takes it
// (thinginator's dashboard: each card across the row is a list of its own).
// The list below then comes up where the dragged card was. Held still over
// the card below, the drag stays there: it went back and forth between its
// own list and the one below at each frame while the lists were measured
// where they were when the drag began, as large as they were then.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-reorder-lists-page.mjs')
})
after(closeBrowser)

const box = (selector) => page.locator(selector).boundingBox()
const fixture = () => page.evaluate(() => ({
  target: window.fixture.target.value,
  targets: [...window.fixture.targets.value],
  moves: JSON.parse(JSON.stringify(window.fixture.moves.value)),
}))

test('a card held over the list below its own, which closes its place, stays there', { skip }, async () => {
  const handle = await box('#card-Counts .handle')
  const counts = await box('#card-Counts')
  const paid = await box('#card-Paid')
  const at = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }
  // The dragged card's middle on the middle of Paid, where it was.
  const goal = {
    x: at.x + (paid.x + paid.width / 2) - (counts.x + counts.width / 2),
    y: at.y + (paid.y + paid.height / 2) - (counts.y + counts.height / 2),
  }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + 8, { steps: 2 })
  await page.mouse.move(goal.x, goal.y, { steps: 10 })
  const before = (await fixture()).targets.length
  // Held still for a while: a pointer that does not move, frame after frame.
  for (let frame = 0; frame < 12; frame += 1) {
    await page.mouse.move(goal.x, goal.y + (frame % 2))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
  }
  const held = await fixture()
  // Paid has come up where Counts was: the pointer is past it, so after it.
  assert.deepEqual(held.target, { list: 1, index: 1 })
  assert.deepEqual(held.targets.slice(before), [], `it went on through lists ${held.targets.slice(before)}`)
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.ik-reorder-lifted'))
  assert.deepEqual((await fixture()).moves.at(-1), [{ list: 0, index: 0 }, { list: 1, index: 1 }])
})

// A list of one card says by its row gap how far apart two would be: a card
// dragged in before its card goes a gap above it (it went right on it, the
// gap left after the slot instead), whatever list the card comes from.
test('a list of one card takes a card a row gap above its own', { skip }, async () => {
  await page.close()
  page = await openPage('../fixtures/v2-reorder-lists-page.mjs')
  const handle = await box('#card-Counts .handle')
  const counts = await box('#card-Counts')
  const places = await box('#card-Places')
  const at = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + 8, { steps: 2 })
  // The dragged card's middle a little below the top of Places, as it is once
  // Counts closes, and past where Counts was (held there, it goes back).
  for (let step = 0; step < 14; step += 1) {
    const now = await box('#list-2')
    const y = Math.max(now.y, counts.y + counts.height) + 4
    await page.mouse.move(at.x + (places.x + places.width / 2) - (counts.x + counts.width / 2), at.y + y - (counts.y + counts.height / 2))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
  }
  await page.waitForTimeout(400)
  const seen = await page.evaluate(() => {
    const list = document.getElementById('list-2')
    const after = getComputedStyle(list, '::after')
    const top = list.getBoundingClientRect().top + list.clientTop + parseFloat(after.top)
    return {
      active: list.classList.contains('ik-reorder-active'),
      slotBottom: top + parseFloat(after.height),
      card: document.getElementById('card-Places').getBoundingClientRect().top,
    }
  })
  assert.equal(seen.active, true)
  assert.ok(Math.abs(seen.card - seen.slotBottom - 16) <= 0.5, `Places ${seen.card - seen.slotBottom}px below the slot`)
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.ik-reorder-lifted'))
})

// Taken over the list below, then held where it was: it goes back to its own
// list, closed as that is, and a drop there moves nothing.
test('a card taken over the list below and held where it was goes back, and moves nothing', { skip }, async () => {
  await page.close()
  page = await openPage('../fixtures/v2-reorder-lists-page.mjs')
  const handle = await box('#card-Counts .handle')
  const counts = await box('#card-Counts')
  const paid = await box('#card-Paid')
  const at = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }
  const over = at.y + (paid.y + paid.height / 2) - (counts.y + counts.height / 2)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + 8, { steps: 2 })
  await page.mouse.move(at.x, over, { steps: 10 })
  await page.waitForTimeout(200)
  assert.equal((await fixture()).target.list, 1)
  await page.mouse.move(at.x, at.y, { steps: 10 })
  const before = (await fixture()).targets.length
  for (let frame = 0; frame < 12; frame += 1) {
    await page.mouse.move(at.x, at.y + (frame % 2))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
  }
  const held = await fixture()
  assert.deepEqual(held.target, { list: 0, index: 0 })
  assert.deepEqual(held.targets.slice(before), [], `it went on through lists ${held.targets.slice(before)}`)
  const moves = held.moves.length
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.ik-reorder-lifted'))
  assert.equal((await fixture()).moves.length, moves)
})

// Taken up into the list above, which grows to make room for its slot and so
// pushes the card's own (closed) list down, then held where it was: it goes
// back to its own list, and a drop there moves nothing. Its own list is where
// it was moved only by the scroll; it went on being looked for where the
// growing list above had pushed its container, and stayed in that list.
test('a card taken into the list above, which pushes its own down, and held where it was goes back', { skip }, async () => {
  await page.close()
  page = await openPage('../fixtures/v2-reorder-lists-page.mjs')
  const handle = await box('#card-Paid .handle')
  const counts = await box('#card-Counts')
  const paid = await box('#card-Paid')
  const at = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }
  const over = at.y + (counts.y + counts.height / 2) - (paid.y + paid.height / 2)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + 8, { steps: 2 })
  await page.mouse.move(at.x, over, { steps: 10 })
  await page.waitForTimeout(200)
  assert.equal((await fixture()).target.list, 0)
  assert.ok((await box('#list-1')).y > paid.y + 50, 'Counts making room pushes the list Paid came from down')
  await page.mouse.move(at.x, at.y, { steps: 10 })
  const before = (await fixture()).targets.length
  for (let frame = 0; frame < 12; frame += 1) {
    await page.mouse.move(at.x, at.y + (frame % 2))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
  }
  const held = await fixture()
  assert.deepEqual(held.target, { list: 1, index: 0 })
  assert.deepEqual(held.targets.slice(before), [], `it went on through lists ${held.targets.slice(before)}`)
  const moves = held.moves.length
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.ik-reorder-lifted'))
  assert.equal((await fixture()).moves.length, moves)
})

// The same with the page scrolled while the card is held in the list above:
// where it was has moved up with the page, and held there it goes back.
test('a card taken into the list above goes back where it was, moved by the page\'s scroll', { skip }, async () => {
  await page.close()
  page = await openPage('../fixtures/v2-reorder-lists-page.mjs')
  await page.evaluate(() => { document.body.style.minHeight = '3000px' })
  const handle = await box('#card-Paid .handle')
  const counts = await box('#card-Counts')
  const paid = await box('#card-Paid')
  const at = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }
  const over = at.y + (counts.y + counts.height / 2) - (paid.y + paid.height / 2)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + 8, { steps: 2 })
  await page.mouse.move(at.x, over, { steps: 10 })
  await page.waitForTimeout(200)
  assert.equal((await fixture()).target.list, 0)
  await page.evaluate(() => window.scrollTo({ top: 80, behavior: 'instant' }))
  const scrolled = await page.evaluate(() => window.scrollY)
  assert.ok(scrolled > 60, `the page scrolled ${scrolled}px`)
  await page.mouse.move(at.x, at.y - scrolled, { steps: 10 })
  for (let frame = 0; frame < 12; frame += 1) {
    await page.mouse.move(at.x, at.y - scrolled + (frame % 2))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
  }
  assert.deepEqual((await fixture()).target, { list: 1, index: 0 })
  const moves = (await fixture()).moves.length
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.ik-reorder-lifted'))
  assert.equal((await fixture()).moves.length, moves)
})

// In a fixed box (a modal dialog, a sheet) the page's scroll does not move the
// lists: where the card was is still where it was, and held there it goes back.
test('in a fixed box, a card taken into the list above goes back where it was, the page scrolled behind it', { skip }, async () => {
  await page.close()
  page = await openPage('../fixtures/v2-reorder-lists-page.mjs')
  await page.evaluate(() => {
    document.body.style.minHeight = '3000px'
    Object.assign(document.getElementById('board').style, { position: 'fixed', inset: '0', overflow: 'auto', alignContent: 'start' })
  })
  const handle = await box('#card-Paid .handle')
  const counts = await box('#card-Counts')
  const paid = await box('#card-Paid')
  const at = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }
  const over = at.y + (counts.y + counts.height / 2) - (paid.y + paid.height / 2)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + 8, { steps: 2 })
  await page.mouse.move(at.x, over, { steps: 10 })
  await page.waitForTimeout(200)
  assert.equal((await fixture()).target.list, 0)
  await page.evaluate(() => window.scrollTo({ top: 80, behavior: 'instant' }))
  assert.ok((await page.evaluate(() => window.scrollY)) > 60)
  // Straight back: on the way, a list it passes through could take it first.
  await page.mouse.move(at.x, at.y)
  for (let frame = 0; frame < 12; frame += 1) {
    await page.mouse.move(at.x, at.y + (frame % 2))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
  }
  assert.deepEqual((await fixture()).target, { list: 1, index: 0 })
  const moves = (await fixture()).moves.length
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.ik-reorder-lifted'))
  assert.equal((await fixture()).moves.length, moves)
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 Card clips what it holds to its rounded frame, and a `position:
// sticky` child of it sticks to the page's scroll while the card is in view
// (cookinator's ingredients column beside the steps), with nothing set on
// the card. Needs a layout engine, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-card-sticky-page.mjs')
})
after(closeBrowser)

const rect = selector => page.evaluate(s => document.querySelector(s).getBoundingClientRect().toJSON(), selector)
const hits = (x, y) => page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.id ?? null, [x, y])

test('a sticky child of a Card sticks at the top of the page while the card passes, and goes with the card at its end', { skip }, async () => {
  await page.evaluate(() => window.scrollTo(0, 0))
  const start = await rect('#stuck')
  assert.ok(start.top > 40, `it starts in the card's content: ${start.top}`)
  await page.evaluate(top => window.scrollTo(0, top), start.top + 400)
  await page.evaluate(() => window.settle())
  const stuck = await rect('#stuck')
  assert.ok(Math.abs(stuck.top) <= 1, `held at the top of the screen: ${stuck.top}`)
  const steps = await rect('#steps')
  assert.ok(steps.top < -300, `while the long column scrolls on: ${steps.top}`)
  await page.evaluate(() => window.scrollBy(0, 2000))
  await page.evaluate(() => window.settle())
  const gone = await rect('#stuck')
  const card = await rect('#recipe')
  assert.ok(gone.bottom <= card.bottom, `it stays inside the card: ${gone.bottom} vs ${card.bottom}`)
  await page.evaluate(() => window.scrollTo(0, 0))
})

test('a Card still clips: nothing it holds is drawn past its edge or its rounded corner', { skip }, async () => {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.evaluate(() => document.querySelector('#clipping').scrollIntoView({ block: 'center' }))
  await page.evaluate(() => window.settle())
  const card = await rect('#clipping')
  const overhang = await rect('#overhang')
  assert.ok(overhang.right > card.right + 20 && overhang.top < card.top - 20, 'the child reaches past the card\'s top-right corner')
  assert.equal(await hits(card.right - 12, card.top + 24), 'overhang', 'drawn inside the card')
  assert.notEqual(await hits(card.right + 10, card.top + 24), 'overhang', 'not past its right edge')
  assert.notEqual(await hits(card.right - 24, card.top - 10), 'overhang', 'not above its top edge')
  assert.notEqual(await hits(card.right - 2, card.top + 2), 'overhang', 'not in the corner the radius cuts off')
})

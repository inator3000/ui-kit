import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 Card's geometry is its contract: one step (14px) from the edge to the
// title, from the title to the first line and from the last line to the edge;
// the content's text and a header action's glyph on the same inset as the
// title; no line under the header. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-card-page.mjs')
})
after(closeBrowser)

const STEP = 14

async function geometry(id) {
  return page.evaluate((id) => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const card = document.querySelector(`#${id}`)
    const c = rect(card)
    const header = card.querySelector('.ik-card__header')
    const glyph = card.querySelector('.ik-card__actions svg')
    const rows = [...card.querySelectorAll('.ik-card__rows > .ik-row')]
    const empty = card.querySelector('.ik-card__empty')
    return {
      inner: { left: c.left + 1, right: c.right - 1, top: c.top + 1, bottom: c.bottom - 1 },
      title: rect(card.querySelector('.ik-card__title')),
      header: header && { ...rect(header), borderBottom: getComputedStyle(header).borderBottomWidth },
      glyph: rect(glyph),
      text: rect(document.querySelector(`#${id}-text`)),
      textB: rect(document.querySelector(`#${id}-b-text`)),
      rows: rows.map(row => ({ ...rect(row), border: getComputedStyle(row).borderBottomWidth })),
      rowText: rows.map(row => rect(row.querySelector('.ik-row__content span'))),
      tile: rect(card.querySelector('.ik-row__tile')),
      empty: empty && { ...rect(empty), text: rect(empty.querySelector('.ik-card__empty-text')) },
    }
  }, id)
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)

test('the title, the content and the action glyph share the inset; the step above and below', { skip }, async () => {
  const kv = await geometry('kv')
  near(kv.title.left - kv.inner.left, 20, 'the title on the 20px inset')
  near(kv.text.left, kv.title.left, 'the content starts where the title does')
  near(kv.inner.right - kv.glyph.right, kv.title.left - kv.inner.left, 'the glyph as far from the right edge as the title from the left')
  near(kv.header.top, kv.inner.top, 'the header starts at the edge')
  near(kv.title.top - kv.inner.top, STEP, 'the step above the title line')
  assert.equal(kv.header.borderBottom, '0px', 'no line under the header')
  near(kv.text.top - kv.header.bottom, 10, 'the content 10px under the strip, its 4px making the step')
  near(kv.inner.bottom - kv.text.bottom, STEP, 'the step under the last line')
})

test('two contents share one step; a card without a header starts with the step', { skip }, async () => {
  const two = await geometry('two')
  near(two.textB.top - two.text.bottom, STEP, 'one step between two contents')
  const bare = await geometry('bare')
  assert.equal(bare.header, null)
  near(bare.text.top - bare.inner.top, STEP, 'the step above the first line')
  near(bare.inner.bottom - bare.text.bottom, STEP, 'the step under the last line')
})

test('a card that is only its header ends with the step it began with', { skip }, async () => {
  const only = await geometry('only')
  near(only.title.top - only.inner.top, STEP, 'the step above the title line')
  near(only.inner.bottom - only.title.bottom, STEP, 'the same step under it')
  near(only.inner.bottom - only.header.bottom, 0, 'the header is the card\'s last child')
})

test('rows sit on the inset with no line between them; the step at the top and the bottom', { skip }, async () => {
  const list = await geometry('list')
  near(list.tile.left, list.title.left, 'a row\'s tile starts where the title does')
  for (const row of list.rows) assert.equal(row.border, '0px', 'no line under a row')
  near(list.rows[0].top - list.header.bottom, 0, 'the first row follows the strip; its 10px make the step')
  near(list.inner.bottom - list.rows.at(-1).bottom, 4, 'the card ends 4px under the last row, the row\'s 10px making the step')
  near(list.rows[1].top - list.rows[0].bottom, 0, 'rows touch: the step between their lines is their own padding')
})

test('an empty card\'s add row sits on the inset and ends with the step', { skip }, async () => {
  const empty = await geometry('empty')
  near(empty.empty.text.left - empty.title.left, 23, 'the words after the plus and its gap, the plus on the inset')
  near(empty.empty.left - empty.inner.left, 0, 'the row is the card\'s width')
  near(empty.inner.bottom - empty.empty.bottom, 0, 'the row is the card\'s last child')
  near(empty.empty.bottom - empty.empty.text.bottom, STEP, 'the step under its words')
})

test('a plain empty line sits where the add row does and does not brighten under the pointer', { skip }, async () => {
  const add = await geometry('empty')
  const plain = await geometry('plain')
  near(plain.empty.left - plain.inner.left, 0, 'the row is the card\'s width')
  near(plain.inner.bottom - plain.empty.bottom, 0, 'the row is the card\'s last child')
  near(plain.empty.bottom - plain.empty.text.bottom, STEP, 'the step under its words')
  near(plain.empty.text.left - plain.title.left, 0, 'no plus: the words on the inset, under the title')
  near(plain.empty.height, add.empty.height, 'the same line height as the add row')
  const colour = () => page.evaluate(() => getComputedStyle(document.querySelector('#plain-line')).color)
  const addColour = () => page.evaluate(() => getComputedStyle(document.querySelector('#empty-add')).color)
  await page.mouse.move(5, 5)
  await page.waitForTimeout(200)
  const rest = await colour()
  const addRest = await addColour()
  assert.equal(rest, addRest, 'the same muted words at rest')
  await page.hover('#plain-line')
  await page.waitForTimeout(250)
  assert.equal(await colour(), rest, 'the plain line does not brighten under the pointer')
  await page.hover('#empty-add')
  await page.waitForTimeout(250)
  assert.notEqual(await addColour(), addRest, 'the add row still does')
  await page.mouse.move(5, 5)
})

test('a row\'s actions show under the pointer, stay while one holds focus, and go when neither', { skip }, async () => {
  const opacity = () => page.evaluate(() => getComputedStyle(document.querySelector('#list-row-2 .ik-row__actions')).opacity)
  await page.mouse.move(5, 5)
  await page.waitForTimeout(250)
  assert.equal(await opacity(), '0', 'hidden at rest')
  await page.hover('#list-row-2')
  await page.waitForTimeout(250)
  assert.equal(await opacity(), '1', 'shown under the pointer')
  // A click on the ⋮ opens a menu; the pointer moves into it, off the row.
  await page.click('#list-row-2-menu')
  await page.mouse.move(5, 5)
  await page.waitForTimeout(200)
  assert.equal(await opacity(), '1', 'stays while the trigger holds focus')
  await page.evaluate(() => document.activeElement.blur())
  await page.waitForTimeout(200)
  assert.equal(await opacity(), '0', 'gone once the focus is')
})

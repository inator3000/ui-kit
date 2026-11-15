import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// A row deleted by keyboard from its ⋮ (⋮, Delete, the question's Delete)
// takes the ⋮ the question would give focus back to. Focus goes to the ⋮
// of the row now in its place, else the row before; with the kit's own
// `Row`s that needs nothing from the application (no `data-row-id`), and
// the application's own rows marked `data-row-id` keep working. A card
// drawn only while it has rows goes with its last one: focus goes to the
// nearest heading still there, the section's over that card, never the
// page's body (which throws a keyboard user out to the browser).
after(closeBrowser)

async function open() {
  const page = await openPage('../fixtures/v2-row-delete-focus-page.mjs')
  await page.evaluate(() => window.ready)
  return page
}

const trigger = name => `button[aria-label="${name} actions"]`

async function deleteByKeyboard(page, name, answer = 'Delete') {
  await page.focus(trigger(name))
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role="menuitem"]:visible')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.ik-confirm[open]')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 320)))
  if (answer === 'Delete') await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
}

/** Where focus is, in words: the ⋮ of a row, a heading, or the body. */
const focusedOn = page => page.evaluate(() => {
  const active = document.activeElement
  if (!active || active === document.body) return 'body'
  const label = active.getAttribute('aria-label')
  if (label?.endsWith(' actions')) return `⋮ ${label.slice(0, -' actions'.length)}`
  if (/^H[1-6]$/.test(active.tagName)) return `heading ${active.textContent.trim()}`
  return `${active.tagName} ${active.textContent.trim()}`
})

const settled = (page, expected) => until(page, () => {
  const active = document.activeElement
  if (!active || active === document.body) return 'body'
  const label = active.getAttribute('aria-label')
  if (label?.endsWith(' actions')) return `⋮ ${label.slice(0, -' actions'.length)}`
  if (/^H[1-6]$/.test(active.tagName)) return `heading ${active.textContent.trim()}`
  return `${active.tagName} ${active.textContent.trim()}`
}, expected, { timeout: 3000 })

test('kit Rows without data-row-id: a deleted row hands focus to the ⋮ of the row in its place, at the end to the one before', { skip }, async () => {
  const page = await open()
  await deleteByKeyboard(page, 'Receipt', 'Cancel')
  const cancelled = await settled(page, '⋮ Receipt')
  await deleteByKeyboard(page, 'Receipt')
  const middle = await settled(page, '⋮ Warranty')
  await deleteByKeyboard(page, 'Warranty')
  const last = await settled(page, '⋮ Manual')
  const rows = await page.evaluate(() => [...window.state.documents])
  await page.close()
  assert.equal(cancelled, '⋮ Receipt', 'Cancel: back on its own ⋮')
  assert.equal(middle, '⋮ Warranty', 'a middle row: the next row\'s ⋮, not the card\'s heading')
  assert.equal(last, '⋮ Manual', 'the last row: the one before it')
  assert.deepEqual(rows, ['Manual'])
})

test('kit Rows: a row that goes after its request still hands focus to the row in its place', { skip }, async () => {
  const page = await open()
  await page.evaluate(() => { window.delay = 400 })
  await deleteByKeyboard(page, 'Manual')
  const moved = await settled(page, '⋮ Receipt')
  await page.close()
  assert.equal(moved, '⋮ Receipt')
})

test('a card drawn only while it has rows goes with its last one: focus goes to its section\'s heading, not the body', { skip }, async () => {
  const page = await open()
  await deleteByKeyboard(page, 'Broken things')
  const searches = await settled(page, 'heading Saved searches')
  const gone = await page.evaluate(() => document.querySelectorAll('.fixture-section')[1].querySelector('.fixture-rows') === null)
  await deleteByKeyboard(page, 'Packing')
  const picked = await settled(page, 'heading Picked by hand')
  const ring = await page.evaluate(() => document.activeElement.tabIndex)
  await page.close()
  assert.ok(gone, 'the card went with its row')
  assert.equal(searches, 'heading Saved searches', 'its own section\'s heading: not the Pinned card\'s beside it, nor the section above')
  assert.equal(picked, 'heading Picked by hand')
  assert.equal(ring, -1, 'the heading takes focus without joining the Tab order')
})

test('the application\'s own rows marked data-row-id keep handing focus to the row in their place', { skip }, async () => {
  const page = await open()
  await deleteByKeyboard(page, 'first')
  const next = await settled(page, '⋮ second')
  await deleteByKeyboard(page, 'second')
  const none = await settled(page, 'heading Notes')
  await page.close()
  assert.equal(next, '⋮ second')
  assert.equal(none, 'heading Notes', 'no rows left: the heading of what held them')
})

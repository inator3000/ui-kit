import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// A list's keys work from anywhere on its page (`useListKeys` with `page`),
// unless the focus is in a field or a menu or a dialog is open: the first
// arrow only puts the focus on an item (the one worked on last if it is in
// view, else the first item in view, with no scroll), the next one moves.
// ↓ from the page's search goes into the results, ↑ from the first item
// and Esc go back to it, "/" goes to it. A grid moves by its columns, a
// tree opens and closes; Space picks (entering selection), Shift with an
// arrow picks the run. Back on the list, the item opened is where the keys
// stand. The view scrolls only as far as the item needs; a click shows no ring.
after(closeBrowser)

let page
async function open(path) {
  await page?.close()
  page = await openRoutedPage('../fixtures/v2-list-page-keys-page.mjs', path, { viewport: { width: 1280, height: 720 } })
  await page.waitForSelector('[data-list-item]')
  await frames()
  return page
}
after(() => page?.close())
const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
const focused = () => page.evaluate(() => {
  const now = document.activeElement
  return now?.dataset?.key ?? (now?.id || now?.tagName.toLowerCase())
})
async function press(...keys) {
  for (const key of keys) await page.keyboard.press(key)
  await frames()
  return focused()
}
const scrollY = () => page.evaluate(() => Math.round(window.scrollY))
const box = key => page.evaluate(key => {
  const rect = document.querySelector(`[data-key="${key}"]`).getBoundingClientRect()
  return { top: Math.round(rect.top), bottom: Math.round(rect.bottom), left: Math.round(rect.left) }
}, key)
// Where an item is on the page, whatever the scroll.
const top = key => page.evaluate(key => Math.round(document.querySelector(`[data-key="${key}"]`).getBoundingClientRect().top + window.scrollY), key)
const picked = () => page.evaluate(() => [...window.state.picked])
const ring = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)

test('the first arrow only puts the focus on the first item in view, not the first of the list, and nothing scrolls; the next one moves', { skip }, async () => {
  await open('/grid')
  // t8's row 10px under the top: t4's row is gone but for a sliver.
  await page.evaluate(() => window.scrollTo(0, document.querySelector('[data-key="t8"]').getBoundingClientRect().top + window.scrollY - 10))
  const y = await scrollY()
  assert.equal(await focused(), 'body')
  assert.equal(await press('ArrowDown'), 't8', 'the first item in view')
  assert.equal(await scrollY(), y, 'nothing scrolled')
  assert.equal(await press('ArrowDown'), 't12', 'the next press moves')
  assert.equal(await press('ArrowRight'), 't13')
  // From a button outside the list: the same.
  await page.evaluate(() => document.querySelector('#before').focus({ preventScroll: true }))
  assert.equal(await press('ArrowRight'), 't13', 'the item worked on last, in view')
  assert.equal(await scrollY(), y)
})

test('a field keeps its keys: the arrows, Home, End and "/" stay in a text field, a select or a contenteditable', { skip }, async () => {
  await open('/grid')
  for (const field of ['#other', '#search', '#editor']) {
    await page.click(field)
    await page.keyboard.type('ab/')
    assert.equal(await press('ArrowLeft', 'ArrowRight', 'ArrowUp', 'Home', 'End'), field.slice(1), `${field} keeps the focus`)
    const text = await page.evaluate(field => { const one = document.querySelector(field); return one.value ?? one.textContent }, field)
    assert.equal(text, 'ab/', `${field}: "/" is typed`)
  }
  await page.focus('#pick')
  assert.equal(await press('ArrowDown'), 'pick')
  assert.equal(await page.evaluate(() => document.querySelector('[data-list-item]:focus')), null)
})

test('with a menu or a dialog open, the arrows and "/" are left alone', { skip }, async () => {
  await open('/grid')
  for (const popup of ['menu', 'dialog']) {
    await page.evaluate((popup) => { window.state.popup = popup; document.activeElement?.blur() }, popup)
    await frames()
    assert.equal(await press('ArrowDown'), 'body', `${popup}: no item takes the focus`)
    assert.equal(await press('ArrowRight', '/'), 'body', `${popup}: nor the search`)
  }
  await page.evaluate(() => { window.state.popup = '' })
  assert.equal(await press('ArrowDown'), 't0', 'closed, the arrows are the list\'s again')
})

test('a grid moves by its columns; Home and End; Page Down and Up a screen at a time; the view scrolls only as far as the item needs', { skip }, async () => {
  await open('/grid')
  assert.equal(await press('ArrowDown'), 't0')
  assert.equal(await press('ArrowDown', 'ArrowRight'), 't5', '4 columns: ↓ to the item under')
  assert.equal(await press('End'), 't59')
  assert.equal(await press('Home'), 't0')
  const height = await page.evaluate(() => window.innerHeight)
  const start = await top('t0')
  const to = await press('PageDown')
  const index = Number(to.slice(1))
  assert.equal(index % 4, 0, 'Page Down keeps the column')
  const moved = await top(to) - start
  assert.ok(moved >= height * 0.6 && moved <= height, `a screen down, no more: ${moved}px of ${height}`)
  const after = await box(to)
  assert.ok(after.top >= 0 && after.bottom <= height, 'in view')
  assert.equal(await press('PageUp'), 't0')
  // Down to the first item under the fold: it comes up to the bottom edge, not to the middle.
  await press('Home')
  const under = await page.evaluate(() => [...document.querySelectorAll('#grid [data-list-item]')].filter((_, index) => index % 4 === 0).find(one => one.getBoundingClientRect().bottom > window.innerHeight).dataset.key)
  let key = 't0'
  for (let step = 0; step < 20 && key !== under; step++) key = await press('ArrowDown')
  assert.equal(key, under)
  assert.ok(Math.abs((await box(key)).bottom - height) <= 2, `the item lines up with the bottom: ${(await box(key)).bottom} of ${height}`)
})

// In a DataTable that holds its header (`stickyHeader`), the item is a link
// inside a padded cell, as in a Things table: a move that scrolls brings the
// item's whole row into view below the header, not the link alone and not
// under it (WCAG 2.2 SC 2.4.11 Focus Not Obscured).
test('in a table holding its header, an ↑ or Page Up that scrolls leaves the row below the header; a ↓ leaves it above the bottom', { skip }, async () => {
  await open('/held')
  const where = () => page.evaluate(() => {
    const row = document.activeElement.closest('tr').getBoundingClientRect()
    const box = document.querySelector('.ik-data-table').getBoundingClientRect()
    return { top: row.top, bottom: row.bottom, head: document.querySelector('thead th').getBoundingClientRect().bottom, end: Math.min(box.bottom, window.innerHeight) }
  })
  await page.evaluate(() => { document.querySelector('.ik-data-table').scrollTop = 600 })
  await frames()
  const first = await press('ArrowUp')
  assert.ok(Number(first.slice(1)) > 0, `the first in view: ${first}`)
  await press('ArrowUp')
  let at = await where()
  assert.ok(at.top >= at.head - 0.5, `↑: the row's top ${at.top} is not under the header's bottom ${at.head}`)
  await page.evaluate(() => { document.querySelector('.ik-data-table').scrollTop = 900 })
  await frames()
  await press('PageUp')
  at = await where()
  assert.ok(at.top >= at.head - 0.5, `Page Up: the row's top ${at.top} is not under the header's bottom ${at.head}`)
  await press('End')
  await press('Home')
  for (let step = 0; step < 14; step++) await press('ArrowDown')
  at = await where()
  assert.ok(at.bottom <= at.end + 0.5, `↓: the row's bottom ${at.bottom} is in view (${at.end})`)
})

test('a tree: → opens a node, then goes to its first child; ← goes to the parent, then closes it', { skip }, async () => {
  await open('/tree')
  assert.equal(await press('ArrowDown'), 'A')
  assert.equal(await press('ArrowRight'), 'A', 'opens, the focus stays')
  assert.equal(await page.getAttribute('[data-key="A"]', 'aria-expanded'), 'true')
  assert.equal(await press('ArrowRight'), 'A1', 'open: to the first child')
  assert.equal(await press('ArrowDown'), 'A2')
  assert.equal(await press('ArrowLeft'), 'A', 'to the parent')
  assert.equal(await press('ArrowLeft'), 'A', 'closes')
  assert.equal(await page.getAttribute('[data-key="A"]', 'aria-expanded'), 'false')
  assert.equal(await press('ArrowDown'), 'B', 'A1 and A2 are hidden')
  assert.equal(await press('ArrowDown', 'ArrowRight'), 'C', 'a leaf does not open')
  await press('Enter')
  assert.deepEqual(await page.evaluate(() => [...window.state.opened]), ['C'], 'Enter opens')
})

test('the search: "/" goes to it from anywhere, ↓ goes into the results, ↑ from the first item and Esc come back', { skip }, async () => {
  await open('/grid')
  assert.equal(await press('/'), 'search', '"/" from the page')
  assert.equal(await page.inputValue('#search'), '', 'and is not typed')
  await page.keyboard.type('t')
  assert.equal(await press('ArrowDown'), 't0', '↓ goes into the results')
  assert.equal(await press('ArrowRight'), 't1')
  assert.equal(await press('ArrowUp'), 'search', '↑ from the first row')
  assert.equal(await page.inputValue('#search'), 't', 'what was typed stays')
  assert.equal(await press('ArrowDown', 'ArrowDown', 'ArrowRight'), 't5')
  assert.equal(await press('Escape'), 'search', 'Esc from the results')
  assert.equal(await press('Tab', 'Tab', 'Tab', 'Tab'), 'before')
  assert.equal(await press('/'), 'search', '"/" from a button')
  // Rei #355 r1: the slash key on a Ukrainian or Russian layout types "." (as the shell's "/" takes it).
  const slash = await page.evaluate(() => {
    document.activeElement.blur()
    const event = new KeyboardEvent('keydown', { key: '.', code: 'Slash', bubbles: true, cancelable: true })
    document.body.dispatchEvent(event)
    return [document.activeElement.id, event.defaultPrevented]
  })
  assert.deepEqual(slash, ['search', true], 'the slash key typing "." goes to the search too')
  // The table too.
  await open('/table')
  await page.focus('#search')
  assert.equal(await press('ArrowDown'), 'r0')
  assert.equal(await press('ArrowDown', 'ArrowUp', 'ArrowUp'), 'search')
})

test('back on the list the item opened is where the keys stand', { skip }, async () => {
  await open('/grid')
  assert.equal(await press('ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight'), 't6')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#item')
  assert.deepEqual(await page.evaluate(() => [...window.state.opened]), ['t6'], 'Enter opens')
  await page.goBack()
  await page.waitForSelector('[data-key="t6"]')
  await frames()
  assert.equal(await focused(), 'body')
  assert.equal(await press('ArrowDown'), 't6', 'the first arrow comes back to it')
  assert.equal(await press('ArrowDown'), 't10')
  // One opened with a click: the same.
  await page.click('[data-key="t2"]')
  await page.waitForSelector('#item')
  await page.goBack()
  await page.waitForSelector('[data-key="t2"]')
  await frames()
  assert.equal(await press('ArrowLeft'), 't2')
})

test('Space picks and enters selection; Shift with an arrow picks the run and gives it back', { skip }, async () => {
  await open('/grid')
  await press('ArrowDown')
  assert.deepEqual([await press(' '), await picked(), await page.evaluate(() => window.state.selecting)], ['t0', ['t0'], true], 'the tile drawn anew as a button keeps the focus')
  await press('Shift+ArrowRight', 'Shift+ArrowRight')
  assert.deepEqual(await picked(), ['t0', 't1', 't2'])
  assert.equal(await press('Shift+ArrowLeft'), 't1')
  assert.deepEqual(await picked(), ['t0', 't1'], 'back over t2 gives it back')
  await press('Shift+ArrowDown')
  assert.deepEqual(await picked(), ['t0', 't1', 't2', 't3', 't4', 't5'], '↓ picks the run to the item under')
  assert.equal(await press(' '), 't5')
  assert.deepEqual(await picked(), ['t0', 't1', 't2', 't3', 't4'], 'Space lets it go')
  assert.equal(await scrollY(), 0, 'Space does not scroll the page')
})

test('a Shift run begun out of selection mode keeps its start while the tiles are drawn anew: back to it, only it stays picked', { skip }, async () => {
  await open('/grid')
  // Rei #355 r2: the first Shift move starts selection, the tiles become buttons under the focus.
  await press('ArrowDown', 'Shift+ArrowRight', 'Shift+ArrowRight')
  assert.deepEqual(await picked(), ['t0', 't1', 't2'])
  assert.equal(await press('Shift+ArrowLeft', 'Shift+ArrowLeft'), 't0')
  assert.deepEqual(await picked(), ['t0'], 'back at the start of the run')
})

test('Shift with arrows picks the run from where it began: onto a picked tile it keeps the run\'s start, back over it gives back only what it picked', { skip }, async () => {
  await open('/grid')
  // t2 and t6 picked one by one, t3–t5 not (Rei #355 r1).
  await press('ArrowDown', 'ArrowRight', 'ArrowRight', ' ', 'ArrowDown', ' ')
  assert.deepEqual(await picked(), ['t2', 't6'])
  await press('ArrowUp')
  assert.equal(await press('Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight'), 't6')
  assert.deepEqual(await picked(), ['t2', 't3', 't4', 't5', 't6'], 'the run t2–t6, its start kept')
  await press('Shift+ArrowLeft', 'Shift+ArrowLeft')
  assert.deepEqual(await picked(), ['t2', 't3', 't4', 't6'], 'back to t4: t5 given back, t6 picked before the run stays')
  // A move without Shift ends the run: the next one starts where the keys are.
  await press('ArrowDown', 'Shift+ArrowUp')
  assert.deepEqual(await picked(), ['t2', 't3', 't4', 't5', 't6', 't7', 't8'], 'a new run t8 back to t4')
})

test('a click shows no ring; the keyboard\'s next move does', { skip }, async () => {
  await open('/table')
  await page.click('[data-key="r3"]')
  assert.equal(await focused(), 'r3')
  assert.equal(await ring(), 'none', 'no ring after a click')
  assert.equal(await press('ArrowDown'), 'r4')
  assert.equal(await ring(), 'solid', 'the keyboard\'s ring')
  // A table's first arrow from the page: the first row in view.
  await open('/table')
  await page.evaluate(() => window.scrollTo(0, document.querySelector('[data-key="r10"]').getBoundingClientRect().top + window.scrollY - 4))
  const y = await scrollY()
  assert.equal(await press('ArrowUp'), 'r10', 'the first row in view, not r9 above it')
  assert.equal(await scrollY(), y)
})

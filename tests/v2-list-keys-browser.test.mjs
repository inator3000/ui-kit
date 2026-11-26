import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The keys move over a list's items, the same in every list (`useListKeys`,
// a CardRows' rows): Tab comes into the list once, on the item the keys
// last stood on, and the next Tab leaves it (a roving tabindex); in a grid
// the arrows follow the grid as the width lays it out (↓ to the item under,
// the closest in a shorter last row), Home and End go to the ends, Enter
// opens, Space picks in selection mode only. A page loaded after keeps the
// keys where they were; an item that goes leaves them on its neighbour. The
// item the keyboard stands on wears the kit's ring.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-list-keys-page.mjs', { viewport: { width: 1280, height: 900 } })
})
after(closeBrowser)

const focused = () => page.evaluate(() => document.activeElement?.dataset?.key || document.activeElement?.id || document.activeElement?.textContent?.trim())
const tabbable = selector => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(one => one.tabIndex >= 0 && !one.disabled).map(one => one.dataset.key ?? one.textContent.trim()), selector)
async function press(...keys) {
  for (const key of keys) await page.keyboard.press(key)
  return focused()
}
async function reset(patch = {}) {
  await page.evaluate((patch) => Object.assign(window.state, { tiles: 10, width: 680, selecting: false, opened: [], toggled: [], activated: [], clicks: [], start: 0 }, patch), patch)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  // The keys back on the first item of each list.
  await page.focus('[data-key="t0"]')
  await page.focus('#rows .ik-row__main')
  await page.focus('#before')
}

test('Tab comes into the grid once, on the item the keys last stood on, and leaves it with the next Tab', { skip }, async () => {
  await reset()
  assert.deepEqual(await tabbable('#grid [data-list-item]'), ['t0'], 'one item in the Tab order')
  // Rei #337 r1: a screen reader is told which keys move inside (no composite role).
  assert.equal(await page.getAttribute('[data-key="t3"]', 'aria-keyshortcuts'), 'ArrowUp ArrowDown ArrowLeft ArrowRight Home End PageUp PageDown')
  assert.equal(await page.getAttribute('#rows .ik-row__main', 'aria-keyshortcuts'), 'ArrowUp ArrowDown Home End PageUp PageDown')
  assert.equal(await press('Tab'), 't0')
  assert.equal(await press('Tab'), 'between', 'the next Tab leaves the grid')
  assert.equal(await press('Shift+Tab', 'ArrowRight', 'ArrowRight'), 't2')
  assert.equal(await press('Tab', 'Shift+Tab'), 't2', 'back in on t2')
  assert.deepEqual(await tabbable('#grid [data-list-item]'), ['t2'])
})

test('in a grid the arrows follow its columns: ↓ the item under, the closest in a shorter last row; Home and End the ends', { skip }, async () => {
  await reset()
  // 4 columns of 10: t0–t3, t4–t7, t8 t9.
  assert.equal(await press('Tab', 'ArrowRight'), 't1')
  assert.equal(await press('ArrowDown'), 't5')
  assert.equal(await press('ArrowDown'), 't9')
  assert.equal(await press('ArrowDown'), 't9', 'no row under the last')
  assert.equal(await press('ArrowUp', 'ArrowRight'), 't6')
  assert.equal(await press('ArrowDown'), 't9', 'under t6 the last row has only t8 and t9: the closest')
  assert.equal(await press('Home'), 't0')
  assert.equal(await press('ArrowLeft', 'ArrowUp'), 't0', 'nothing before the first')
  assert.equal(await press('End'), 't9')
  // Narrower: 2 columns, ↓ steps over 2.
  await page.evaluate(() => { window.state.width = 340 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
  assert.equal(await press('Home', 'ArrowDown'), 't2')
  assert.equal(await press('ArrowDown', 'ArrowRight'), 't5')
})

test('Enter opens; Space picks only in selection mode', { skip }, async () => {
  await reset()
  await press('Tab', 'ArrowRight', 'Enter')
  let state = await page.evaluate(() => ({ ...window.state }))
  assert.deepEqual([state.opened, state.toggled, state.clicks], [['t1'], [], []], 'Enter opens, the button is not pressed')
  await page.evaluate(() => { window.state.selecting = true })
  await press('ArrowRight', ' ')
  state = await page.evaluate(() => ({ ...window.state }))
  assert.deepEqual([state.opened, state.toggled, state.clicks], [['t1'], ['t2'], []], 'Space picks, nothing else')
})

test('a page loaded after keeps the keys on their item and they go on into it; an item that goes leaves them on its neighbour', { skip }, async () => {
  await reset()
  assert.equal(await press('Tab', 'End'), 't9')
  await page.evaluate(() => { window.state.tiles = 20 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
  assert.deepEqual(await tabbable('#grid [data-list-item]'), ['t9'])
  assert.equal(await press('ArrowDown'), 't13', 'on into the next page')
  assert.equal(await press('End'), 't19')
  // The last ones go: the keys stand on the last that is left.
  await page.evaluate(() => { window.state.tiles = 5 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
  assert.deepEqual(await tabbable('#grid [data-list-item]'), ['t4'])
})

test('the item the keyboard stands on wears a ring', { skip }, async () => {
  await reset()
  await press('Tab', 'ArrowRight')
  const ring = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement)
    return { style: style.outlineStyle, width: style.outlineWidth }
  })
  assert.deepEqual(ring, { style: 'solid', width: '2px' })
})

test('a CardRows list: ↑/↓, Home and End over the rows that open something, past a disabled one; Enter is the row\'s own', { skip }, async () => {
  await reset()
  await page.focus('#between')
  assert.deepEqual(await tabbable('#rows .ik-row__main'), ['One'], 'one row in the Tab order')
  assert.equal(await press('Tab'), 'One')
  assert.equal(await press('ArrowDown'), 'Two')
  assert.equal(await press('ArrowDown'), 'Four', 'the disabled row is passed over')
  assert.equal(await press('Home'), 'One')
  assert.equal(await press('End', 'Enter'), 'Four')
  assert.deepEqual(await page.evaluate(() => [...window.state.activated]), ['Four'])
  assert.equal(await press('Tab'), 'after', 'the next Tab leaves the list')
})

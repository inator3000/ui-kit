import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A `resizable` column (thinginator3000's Name): ten names that differ only at
// their end read the same, cut, while columns of dashes stood wide. By itself
// it takes the spare width first; its header's edge is dragged to another.
const fixture = '../fixtures/v2-data-table-width-page.mjs'
const short = ['name', 'changed', 'class', 'place', 'status', 'model']
const wide = ['name', 'changed', 'class', 'place', 'status', 'model', 'maker', 'part', 'link']
const long = Array.from({ length: 40 }, (_, i) => `Filament PLA Basic Orbit Works Translucent Colour ${i} (10${100 + i})`)
let desktop
let phone
before(async () => {
  if (skip) return
  desktop = await openPage(fixture, { viewport: { width: 1280, height: 800 } })
  phone = await openPage(fixture, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
})
after(closeBrowser)

async function show(page, next = {}) {
  await page.evaluate(async (state) => {
    Object.assign(window.state, state)
    Object.assign(window.log, { sorts: 0, presses: 0 })
    getSelection().removeAllRanges()
    document.activeElement?.blur()
    await window.nextTick()
    document.querySelector('#table').scrollTo(0, 0)
  }, { keys: short, names: long, place: '', pinned: 1, widths: {}, selecting: false, resizable: ['name'], shown: true, box: '', ...next })
  await page.waitForTimeout(80)
}
beforeEach(async () => {
  if (skip) return
  await desktop.setViewportSize({ width: 1280, height: 800 })
  await show(desktop)
  await show(phone)
})

const edge = page => page.getByRole('separator', { name: 'Name column width' })
const widthsOf = page => page.locator('#table thead th').evaluateAll(all => all.map(th => Math.round(th.getBoundingClientRect().width * 10) / 10))
const nameWidth = async (page, at = 0) => (await widthsOf(page))[at]
const cut = page => page.locator('#table .text').evaluateAll(all => all.filter(el => el.scrollWidth > el.clientWidth).length)
const overflow = page => page.locator('#table').evaluate(el => el.scrollWidth - el.clientWidth)
const saved = page => page.evaluate(() => ({ ...window.state.widths }))
const log = page => page.evaluate(() => ({ ...window.log }))
async function drag(page, by, { steps = 8, drop = true } = {}) {
  const box = await edge(page).boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + by, y + 3, { steps })
  if (drop) await page.mouse.up()
  await page.waitForTimeout(80)
}

test('the spare width goes to the resizable column first: long names read whole beside a path that folds, and the table still fits', { skip }, async () => {
  const list = { names: [...long, 'Lamp'], place: 'Garage › Shelf 3 by the window › Box 7', box: '1000px' }
  // From no rows at all: a page added to others would keep the width it has.
  await show(desktop, { names: [] })
  await show(desktop, list)
  assert.equal(await cut(desktop), 0, 'no name is cut')
  assert.equal(await overflow(desktop), 0, 'and nothing scrolls sideways')
  await show(desktop, { ...list, resizable: [] })
  assert.ok(await cut(desktop) > 0, 'without the option they are')
})

test('with less room than the names need it takes what there is, and no more', { skip }, async () => {
  await show(desktop, { names: long.map(name => name.repeat(4)) })
  assert.ok(await cut(desktop) > 0)
  assert.equal(await overflow(desktop), 0)
  const widths = await widthsOf(desktop)
  assert.ok(widths[0] > 600, `most of the box: ${widths}`)
  await show(desktop, { keys: wide, names: long.map(name => name.repeat(4)) })
  await desktop.setViewportSize({ width: 800, height: 800 })
  await desktop.waitForTimeout(80)
  assert.equal(await nameWidth(desktop), 288, 'a table wider than its box: 18rem, as a held first column has')
})

test('short names leave the rest of the width to the others', { skip }, async () => {
  await show(desktop, { names: ['Lamp', 'Vise', 'Saw'] })
  assert.ok(await nameWidth(desktop) <= 288, String(await widthsOf(desktop)))
})

test('the next page of rows moves no column, with longer names or a scrollbar', { skip }, async () => {
  for (const first of [long.slice(0, 5), ['Lamp', 'Vise']]) {
    await show(desktop, { names: first })
    const was = await widthsOf(desktop)
    await desktop.evaluate(more => { window.state.names = [...window.state.names, ...more] }, long.map(name => `${name} and a good deal more to say`))
    await desktop.waitForTimeout(120)
    assert.deepEqual(await widthsOf(desktop), was)
  }
})

test('with no room to spare a short column still grows for a longer page, to 18rem and no further', { skip }, async () => {
  await desktop.setViewportSize({ width: 800, height: 800 })
  await show(desktop, { keys: wide, names: [] })
  await show(desktop, { keys: wide, names: ['Lamp', 'Vise'] })
  assert.ok(await nameWidth(desktop) < 288)
  await desktop.evaluate(more => { window.state.names = [...window.state.names, ...more] }, long)
  await desktop.waitForTimeout(120)
  assert.equal(await nameWidth(desktop), 288)
})

test('other rows (a sort, a search) are measured again', { skip }, async () => {
  await show(desktop, { names: ['Lamp', 'Vise'] })
  const was = await nameWidth(desktop)
  await show(desktop, { names: long })
  assert.ok(await nameWidth(desktop) > was)
  assert.equal(await cut(desktop), 0)
})

test('a table first shown after it mounted hidden is measured then', { skip }, async () => {
  await show(desktop, { shown: false, names: ['Lamp'] })
  await show(desktop, { shown: false })
  await show(desktop)
  assert.equal(await cut(desktop), 0)
})

test('dragging the edge changes the width by as much, and says it once, when let go', { skip }, async () => {
  const was = await nameWidth(desktop)
  await drag(desktop, -120, { drop: false })
  assert.equal(await nameWidth(desktop), was - 120, 'as it is dragged')
  assert.deepEqual(await saved(desktop), {}, 'not kept yet')
  await desktop.mouse.up()
  await desktop.waitForTimeout(50)
  assert.deepEqual(await saved(desktop), { name: was - 120 })
  assert.equal(await nameWidth(desktop), was - 120)
  assert.equal(await edge(desktop).getAttribute('aria-valuenow'), String(was - 120))
})

test('a drag sorts nothing, picks no row and selects no text, though it ends over the rows', { skip }, async () => {
  const box = await edge(desktop).boundingBox()
  await desktop.mouse.move(box.x + 6, box.y + 10)
  await desktop.mouse.down()
  await desktop.mouse.move(box.x - 150, box.y + 200, { steps: 6 })
  await desktop.mouse.up()
  assert.deepEqual(await log(desktop), { sorts: 0, presses: 0 })
  assert.equal(await desktop.evaluate(() => String(getSelection())), '')
  await desktop.getByRole('button', { name: 'Name', exact: true }).click()
  assert.equal((await log(desktop)).sorts, 1, 'the header itself still sorts')
})

test('Escape while dragging puts the width back', { skip }, async () => {
  const was = await nameWidth(desktop)
  await drag(desktop, -90, { drop: false })
  await desktop.keyboard.press('Escape')
  await desktop.mouse.up()
  await desktop.waitForTimeout(50)
  assert.equal(await nameWidth(desktop), was)
  assert.deepEqual(await saved(desktop), {})
})

test('it stops at 8rem, and where the other columns still have a part of the box', { skip }, async () => {
  await show(desktop, { keys: wide })
  await drag(desktop, -900)
  assert.equal(await nameWidth(desktop), 128)
  await drag(desktop, 1100)
  const box = await desktop.locator('#table').evaluate(el => el.clientWidth)
  assert.equal(await nameWidth(desktop), Math.floor(box * 0.75))
})

test('widened to its most, the columns pinned after it are still held', { skip }, async () => {
  await show(desktop, { keys: wide, pinned: 3 })
  await drag(desktop, 1100)
  await desktop.locator('#table').evaluate(el => { el.scrollLeft = 400 })
  await desktop.waitForTimeout(80)
  const box = await desktop.locator('#table').boundingBox()
  const at = await desktop.locator('#table tbody tr').first().locator('td').evaluateAll(all => all.slice(0, 4).map(td => td.getBoundingClientRect().left))
  const widths = await widthsOf(desktop)
  const close = (a, b) => Math.abs(a - b) < 1
  assert.ok(close(at[0], box.x) && close(at[1], box.x + widths[0]) && close(at[2], box.x + widths[0] + widths[1]), `held: ${at}`)
  assert.ok(at[3] < at[2] + widths[2], 'the next one scrolls under them')
  assert.ok(widths[0] + widths[1] + widths[2] <= box.width * 0.75 + 1, 'and a quarter of the box is theirs')
})

test('a double click fits the longest name; a single one changes nothing', { skip }, async () => {
  await show(desktop, { widths: { name: 150 } })
  const box = await edge(desktop).boundingBox()
  await desktop.mouse.click(box.x + 6, box.y + 10)
  await desktop.waitForTimeout(500)
  await desktop.mouse.click(box.x + 6, box.y + 10)
  await desktop.waitForTimeout(500)
  assert.deepEqual(await saved(desktop), { name: 150 }, 'nor do two slow ones')
  await desktop.mouse.dblclick(box.x + 6, box.y + 10)
  await desktop.waitForTimeout(80)
  assert.equal(await cut(desktop), 0)
  const fitted = await nameWidth(desktop)
  await edge(desktop).press('ArrowLeft')
  assert.ok(await cut(desktop) > 0, 'no wider than the longest needs')
  assert.equal(await nameWidth(desktop), fitted - 16)
})

test('the keyboard: a Tab stop with its value, arrows, Enter fits, Escape puts it back', { skip }, async () => {
  await show(desktop, { widths: { name: 200 } })
  await desktop.getByRole('button', { name: 'Name', exact: true }).focus()
  await desktop.keyboard.press('Tab')
  assert.ok(await edge(desktop).evaluate(el => el === document.activeElement))
  const said = () => edge(desktop).evaluate(el => [el.ariaValueNow, el.ariaValueText, Number(el.ariaValueMin) <= Number(el.ariaValueNow), Number(el.ariaValueNow) <= Number(el.ariaValueMax)])
  assert.deepEqual(await said(), ['200', '200 pixels', true, true])
  await desktop.keyboard.press('ArrowRight')
  await desktop.keyboard.press('Shift+ArrowRight')
  assert.deepEqual(await said(), ['280', '280 pixels', true, true])
  await desktop.keyboard.press('ArrowLeft')
  assert.equal(await nameWidth(desktop), 264)
  await desktop.keyboard.press('Enter')
  assert.equal(await cut(desktop), 0)
  await desktop.keyboard.press('Escape')
  assert.equal(await nameWidth(desktop), 200)
  assert.equal(await desktop.locator('th').first().getAttribute('aria-labelledby').then(id => desktop.locator(`[id="${id}"]`).textContent()), 'Name', 'the header is still named by its label alone')
})

test('a saved width too wide for the window is capped, and back in a wider one', { skip }, async () => {
  await show(desktop, { keys: wide, widths: { name: 700 } })
  assert.equal(await nameWidth(desktop), 700)
  await desktop.setViewportSize({ width: 700, height: 800 })
  await desktop.waitForTimeout(80)
  assert.ok(await nameWidth(desktop) < 520, 'capped')
  assert.deepEqual(await saved(desktop), { name: 700 }, 'not forgotten')
  await desktop.setViewportSize({ width: 1280, height: 800 })
  await desktop.waitForTimeout(80)
  assert.equal(await nameWidth(desktop), 700)
})

test('a width set by hand stays through other rows and columns, and Reset width goes back to automatic', { skip }, async () => {
  const own = await nameWidth(desktop)
  await show(desktop, { widths: { name: 210 } })
  await desktop.evaluate(() => { window.state.names = ['Lamp', 'Vise']; window.state.keys = ['name', 'status', 'class'] })
  await desktop.waitForTimeout(80)
  assert.equal(await nameWidth(desktop), 210)
  await show(desktop, { widths: { name: 210 }, selecting: true })
  assert.equal(await nameWidth(desktop, 1), 210, 'beside a check column')
  await show(desktop, { widths: { name: 210 } })
  await desktop.getByRole('button', { name: 'Columns' }).click()
  await desktop.getByRole('button', { name: 'Reset width' }).click()
  await desktop.waitForTimeout(80)
  assert.equal(await nameWidth(desktop), own)
  assert.equal(await desktop.getByRole('button', { name: 'Reset width' }).count(), 0)
  assert.equal(await desktop.evaluate(() => document.activeElement.type), 'search', 'the button gone, the focus is still in the panel')
  await desktop.keyboard.press('Escape')
  assert.equal(await desktop.getByRole('button', { name: 'Columns' }).getAttribute('aria-expanded'), 'false', 'and Escape closes it')
})

test('a cut name is whole in its tooltip, one that fits has none', { skip }, async () => {
  await show(desktop, { names: ['Lamp', long[3]], widths: { name: 180 } })
  const cells = desktop.locator('#table tbody tr td:first-child > span')
  await cells.nth(1).hover()
  assert.equal(await cells.nth(1).getAttribute('title'), long[3])
  await cells.nth(0).hover()
  assert.equal(await cells.nth(0).getAttribute('title'), null)
})

test('nothing new shows at rest; a line does under the mouse', { skip }, async () => {
  const line = () => edge(desktop).evaluate(async (el) => {
    await Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished))
    return getComputedStyle(el, '::after').backgroundColor
  })
  await desktop.mouse.move(5, 700)
  assert.equal(await line(), 'rgba(0, 0, 0, 0)')
  await desktop.locator('th').first().hover()
  assert.notEqual(await line(), 'rgba(0, 0, 0, 0)')
  assert.equal(await edge(desktop).evaluate(el => getComputedStyle(el).cursor), 'col-resize')
  await drag(desktop, -60)
  await desktop.mouse.move(5, 700)
  assert.equal(await line(), 'rgba(0, 0, 0, 0)', 'gone again after a drag')
  const ring = () => edge(desktop).evaluate(el => [el === document.activeElement, getComputedStyle(el).outlineStyle])
  assert.deepEqual(await ring(), [true, 'none'], 'nor a focus ring')
  await desktop.keyboard.press('Shift+Tab')
  await desktop.keyboard.press('Tab')
  assert.deepEqual(await ring(), [true, 'solid'], 'the keyboard has one')
})

test('on a phone a finger drags the edge: the page and the table stay, and the name never fills the screen', { skip }, async () => {
  const cdp = await phone.context().newCDPSession(phone)
  const box = await edge(phone).boundingBox()
  assert.ok(box.width >= 24 && box.height >= 24, 'a target for a finger')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const was = await nameWidth(phone)
  const touch = (type, dx, dy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y + dy }] })
  await touch('touchStart', 0, 0)
  for (const step of [10, 20, 30, 40]) await touch('touchMove', -step, -step * 2)
  await touch('touchEnd')
  await phone.waitForTimeout(100)
  assert.equal(await nameWidth(phone), was - 40)
  assert.deepEqual(await phone.evaluate(() => [scrollX, scrollY, document.querySelector('#table').scrollLeft]), [0, 0, 0])
  assert.deepEqual(await log(phone), { sorts: 0, presses: 0 })
  await show(phone, { names: ['Lamp', 'A lamp for the bench'], widths: { name: 140 } })
  const now = await edge(phone).boundingBox()
  for (let i = 0; i < 2; i++) await phone.touchscreen.tap(now.x + now.width / 2, now.y + now.height / 2)
  await phone.waitForTimeout(80)
  assert.equal(await cut(phone), 0, 'two taps fit the longest name')
  await show(phone, { widths: { name: 2000 } })
  const table = await phone.locator('#table').evaluate(el => el.clientWidth)
  assert.ok(table - await nameWidth(phone) >= 90, 'the other columns keep a part')
})

test('200 rows follow a drag without being drawn or measured again', { skip }, async () => {
  await show(desktop, { names: Array.from({ length: 200 }, (_, i) => (i % 2 ? 'Nut' : `${long[i % 40]} ${i}`)) })
  const changed = desktop.evaluate(() => new Promise((resolve) => {
    let count = 0
    const seen = new MutationObserver((list) => { count += list.length })
    seen.observe(document.querySelector('#table tbody'), { subtree: true, childList: true, attributes: true, characterData: true })
    // Measuring lays the whole table out twice more, marked by a class on it.
    seen.observe(document.querySelector('#table table'), { attributeFilter: ['class'] })
    setTimeout(() => { seen.disconnect(); resolve(count) }, 900)
  }))
  await drag(desktop, -200, { steps: 20 })
  assert.equal(await changed, 0)
})

test('a table of resizable columns alone has no edge to drag', { skip }, async () => {
  await show(desktop, { keys: ['name'] })
  assert.equal(await edge(desktop).count(), 0)
})

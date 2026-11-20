import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 DataTable wider than its box (thinginator's Things table, Misaka:
// "desktop and phone 390: the same table, scrolls sideways, the name held"):
// it scrolls inside its Card, never the page, and its first column stays at
// the left edge as it does; the ColumnPicker's panel fits a phone's screen.
let phone
let desktop
before(async () => {
  if (skip) return
  phone = await openPage('../fixtures/v2-data-table-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  desktop = await openPage('../fixtures/v2-data-table-page.mjs', { viewport: { width: 1280, height: 720 } })
})
after(closeBrowser)

const firstCell = page => page.locator('#table tbody tr').first().locator('td').first()
const secondCell = page => page.locator('#table tbody tr').first().locator('td').nth(1)

for (const [name, page] of [['phone', () => phone], ['desktop', () => desktop]]) {
  test(`on a ${name} the table scrolls inside its card, not the page, and the name column stays at the left`, { skip }, async () => {
    const p = page()
    await p.setViewportSize({ width: name === 'phone' ? 390 : 1280, height: 720 })
    if (name === 'desktop') {
      // A desktop's eight columns may fit; a narrower box makes them scroll.
      await p.evaluate(() => { document.querySelector('#card').style.width = '700px' })
    }
    const scroller = p.locator('#table')
    const sizes = await scroller.evaluate(el => ({ scroll: el.scrollWidth, client: el.clientWidth, page: document.documentElement.scrollWidth, view: window.innerWidth }))
    assert.ok(sizes.scroll > sizes.client, `the table is wider than its box: ${sizes.scroll} > ${sizes.client}`)
    assert.ok(sizes.page <= sizes.view, `the page itself does not scroll sideways: ${sizes.page} <= ${sizes.view}`)
    const before = await firstCell(p).boundingBox()
    const beside = await secondCell(p).boundingBox()
    await scroller.evaluate(el => { el.scrollLeft = 200 })
    await p.waitForTimeout(50)
    const after = await firstCell(p).boundingBox()
    const moved = await secondCell(p).boundingBox()
    assert.equal(Math.round(after.x), Math.round(before.x), 'the name cell stays where it was')
    assert.ok(moved.x < beside.x - 150, 'the other cells scrolled')
    // The sticky cell is opaque: the cell scrolled under it does not show through.
    const hit = await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('td')?.cellIndex, { x: after.x + after.width - 4, y: after.y + after.height / 2 })
    assert.equal(hit, 0, 'the name cell is on top')
    await scroller.evaluate(el => { el.scrollLeft = 0 })
  })
}

test('on a phone the Columns panel stays inside the screen and reaches its far end', { skip }, async () => {
  await phone.locator('.ik-column-picker__button').tap()
  await phone.waitForTimeout(250)
  const box = await phone.locator('.ik-column-picker__panel').boundingBox()
  assert.ok(box.x >= 8 && box.x + box.width <= 390 - 8 + 0.5, `inside the screen: ${box.x}..${box.x + box.width}`)
  await phone.locator('[aria-label="Add Phone Storage"]').tap()
  await phone.waitForTimeout(100)
  assert.equal((await phone.evaluate(() => [...window.state.keys])).at(-1), 'phone.storage')
  assert.ok(await phone.locator('#table thead th', { hasText: 'Storage' }).count(), 'the table shows the added column')
  await phone.keyboard.press('Escape')
  await phone.waitForTimeout(200)
  assert.equal(await phone.locator('.ik-column-picker__panel').evaluate(el => el.matches(':popover-open')), false)
})

// Rei #236: a table that fits its box is no extra Tab stop in front of its
// header buttons; one that scrolls is, so the keyboard reaches its hidden columns.
test('the table region is a Tab stop only while it scrolls sideways', { skip }, async () => {
  const card = desktop.locator('#card')
  const region = desktop.locator('#table')
  await card.evaluate(el => { el.style.width = '700px' })
  await desktop.waitForTimeout(100)
  assert.equal(await region.getAttribute('tabindex'), '0', 'a scrolling table can take focus')
  await card.evaluate(el => { el.style.width = '4000px' })
  await desktop.waitForTimeout(100)
  const fits = await region.evaluate(el => el.scrollWidth <= el.clientWidth)
  assert.ok(fits, 'the table fits a 4000px card')
  assert.equal(await region.getAttribute('tabindex'), null, 'a table that fits is no Tab stop')
  await card.evaluate(el => { el.style.width = '' })
})

test('every sorted header shows its arrow: the first sort full, each later one fainter and turned its own way', { skip }, async () => {
  // The fixture sorts by Name A to Z, then Status Z to A (and Name again, which stays the first's).
  const arrow = key => desktop.locator('#table thead th', { hasText: key }).locator('.ik-data-table__arrow').evaluate(el => {
    const style = getComputedStyle(el)
    return { opacity: Number(style.opacity), turned: style.transform !== 'none', sort: el.closest('th').getAttribute('aria-sort') }
  })
  await desktop.waitForTimeout(200)
  const name = await arrow('Name')
  const status = await arrow('Status')
  const place = await arrow('Place')
  assert.deepEqual(name, { opacity: 1, turned: false, sort: 'ascending' }, 'the first sort: full, up, aria-sort')
  // At .65 or more the dim arrow keeps WCAG's 3:1 over the header.
  assert.ok(status.opacity >= 0.65 && status.opacity < 1, `a later sort shows a fainter arrow, still 3:1: ${status.opacity}`)
  assert.equal(status.turned, true, 'turned down for Z to A')
  assert.equal(status.sort, null, 'aria-sort stays on the first sort')
  assert.equal(place.opacity, 0, 'an unsorted header shows none')
})

// thinginator3000 (Misaka 2026-11-20): a column in the Columns panel moved
// one place a press of ↑ or ↓; across eight it took seven. Each shown
// column has a grip (⋮⋮) a mouse or a finger drags it by, the arrows
// staying the keyboard's way.
const keys = page => page.evaluate(() => [...window.state.keys])
const grip = (page, key) => page.locator(`.ik-column-picker__row[data-key="${key}"] .ik-column-picker__grip`)
const row = (page, key) => page.locator(`.ik-column-picker__row[data-key="${key}"]`)
const centreOf = box => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

async function openPanel(page) {
  await page.evaluate(() => { window.state.keys = ['name', 'class', 'place', 'status', 'qty', 'server.ram', 'server.motherboard', 'maker'] })
  if (!(await page.locator('.ik-column-picker__panel').evaluate(el => el.matches(':popover-open')))) {
    await page.locator('.ik-column-picker__button').click()
  }
  await page.waitForTimeout(250)
}

test('a shown column dragged by its grip with a mouse lands where it is let go, lifted above the panel meanwhile', { skip }, async () => {
  await desktop.setViewportSize({ width: 1280, height: 900 })
  await openPanel(desktop)
  const from = centreOf(await grip(desktop, 'maker').boundingBox())
  const to = centreOf(await row(desktop, 'class').boundingBox())
  await desktop.mouse.move(from.x, from.y)
  await desktop.mouse.down()
  let held
  try {
    await desktop.mouse.move(to.x, to.y - 6, { steps: 14 })
    await desktop.waitForTimeout(250)
    // In the panel, it is on the top layer with it; in the body it would be under it.
    held = await desktop.evaluate(({ x, y }) => {
      const ghost = document.querySelector('.ik-reorder-ghost')
      const box = ghost?.getBoundingClientRect()
      return {
        inOpenPanel: !!ghost?.parentElement?.matches('.ik-column-picker__panel:popover-open'),
        underPointer: !!box && box.top <= y && y <= box.bottom && box.left <= x && x <= box.right,
      }
    }, { x: to.x, y: to.y - 6 })
  } finally {
    await desktop.mouse.up()
  }
  assert.deepEqual(held, { inOpenPanel: true, underPointer: true }, 'the lifted row is in the open panel, under the pointer')
  await desktop.waitForTimeout(300)
  assert.deepEqual(await keys(desktop), ['name', 'maker', 'class', 'place', 'status', 'qty', 'server.ram', 'server.motherboard'])
  assert.equal(await desktop.locator('.ik-column-picker__panel').evaluate(el => el.matches(':popover-open')), true, 'the panel stays open')
  assert.equal(await desktop.locator('#table thead th').nth(1).textContent().then(text => text.trim()), 'Maker', 'the table follows')
  await desktop.keyboard.press('Escape')
})

test('a press on a row\'s name is no drag; a finger on the grip drags at once, without a long press', { skip }, async () => {
  await openPanel(desktop)
  const name = centreOf(await desktop.locator('.ik-column-picker__row[data-key="maker"] .ik-column-picker__name').boundingBox())
  const up = centreOf(await row(desktop, 'class').boundingBox())
  await desktop.mouse.move(name.x, name.y)
  await desktop.mouse.down()
  await desktop.mouse.move(up.x, up.y, { steps: 10 })
  await desktop.mouse.up()
  await desktop.waitForTimeout(250)
  assert.equal((await keys(desktop)).at(-1), 'maker', 'the name is no handle')
  await desktop.keyboard.press('Escape')

  await phone.setViewportSize({ width: 390, height: 844 })
  await openPanel(phone)
  const from = centreOf(await grip(phone, 'maker').boundingBox())
  const to = centreOf(await row(phone, 'place').boundingBox())
  const cdp = await phone.context().newCDPSession(phone)
  const touch = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ x: point.x, y: point.y }] : [] })
  await touch('touchStart', from)
  for (let step = 1; step <= 12; step += 1) {
    await touch('touchMove', { x: from.x, y: from.y + ((to.y - 6 - from.y) * step) / 12 })
    await phone.waitForTimeout(16)
  }
  await phone.waitForTimeout(250)
  await touch('touchEnd')
  await phone.waitForTimeout(300)
  assert.deepEqual(await keys(phone), ['name', 'class', 'maker', 'place', 'status', 'qty', 'server.ram', 'server.motherboard'])
  await phone.keyboard.press('Escape')
})

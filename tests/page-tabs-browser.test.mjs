import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// PageTabs reorderable (dashinator3000's builder strip; thinginator3000's
// dashboards, 2026-11-17): a real mouse drags a tab along its group in
// Chromium; it never goes into the other group, and a drag is no click.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/page-tabs-page.mjs')
})
after(closeBrowser)

const centre = async (label) => page.evaluate((label) => {
  const tab = [...document.querySelectorAll('[role="tab"]')].find(tab => tab.textContent.trim() === label)
  const { left, top, width, height } = tab.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}, label)
const labels = () => page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map(tab => tab.textContent.trim()))
const state = () => page.evaluate(() => JSON.parse(JSON.stringify({ open: window.state.open, reorders: window.state.reorders })))

/** Drag the tab `label` to `to`; `held()` runs while it is held there. */
async function drag(label, to, held = async () => {}) {
  const from = await centre(label)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await settled(page, 0)
  await held()
  await page.mouse.up()
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
}

test('a tab dragged past the next one of its group goes there; the drag opens nothing', { skip }, async () => {
  await page.evaluate(() => window.reset())
  const office = await centre('Office')
  await drag('Home', { x: office.x + 10, y: office.y })
  assert.deepEqual(await state(), { open: 'home', reorders: [['shared', ['garage', 'office', 'home']]] })
  assert.deepEqual(await labels(), ['Garage', 'Office', 'Home', 'Mine', 'Wishes'])
})

test('a tab dragged over the other group stays in its own', { skip }, async () => {
  await page.evaluate(() => window.reset())
  const wishes = await centre('Wishes')
  await drag('Garage', wishes, async () => {
    // The slot stays among the shared tabs: the own group shows none.
    const active = await page.evaluate(() => [...document.querySelectorAll('.ik-page-tabs__group')].map(group => group.classList.contains('ik-reorder-active')))
    assert.deepEqual(active, [true, false])
  })
  const { reorders } = await state()
  assert.ok(reorders.every(([group]) => group === 'shared'), JSON.stringify(reorders))
  assert.deepEqual((await labels()).slice(3), ['Mine', 'Wishes'])
  // A plain click still opens a tab.
  const mine = await centre('Mine')
  await page.mouse.click(mine.x, mine.y)
  assert.equal(await until(page, () => window.state.open, 'mine'), 'mine')
})

test('a tab held at the edge of a strip that scrolls sideways scrolls it and goes past what was in view', { skip }, async () => {
  await page.evaluate(() => window.crowd())
  await settled(page, 0)
  const strip = () => page.evaluate(() => {
    const list = document.querySelector('.ik-page-tabs__list')
    const { left, right, top, height } = list.getBoundingClientRect()
    return { left, right, y: top + height / 2, scrollLeft: list.scrollLeft, overflows: list.scrollWidth > list.clientWidth }
  })
  const before = await strip()
  assert.ok(before.overflows)
  assert.equal(before.scrollLeft, 0)
  // The last tab wholly in view before the drag.
  const inView = await page.evaluate((right) => [...document.querySelectorAll('[role="tab"]')]
    .filter(tab => tab.getBoundingClientRect().right <= right).length, before.right)
  await drag('Page 1', { x: before.right - 4, y: before.y }, async () => {
    await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft > 300, true)
  })
  assert.ok((await strip()).scrollLeft > 300)
  const order = (await labels())
  assert.ok(order.indexOf('Page 1') >= inView, `${order.indexOf('Page 1')} < ${inView}: ${order.join(', ')}`)
  await page.evaluate(() => window.reset())
})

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

// Pages with very long names (thinginator's dashboards, 2026-11-17: the last
// tabs ran off the strip, out of reach).
const strip = () => page.evaluate(() => {
  const list = document.querySelector('.ik-page-tabs__list')
  const box = list.getBoundingClientRect()
  const inView = [...list.querySelectorAll('[role="tab"]')].map((tab) => {
    const at = tab.getBoundingClientRect()
    return at.left >= box.left - 0.5 && at.right <= box.right + 0.5
  })
  return { left: box.left, right: box.right, y: box.top + box.height / 2, scrollLeft: list.scrollLeft, end: list.scrollWidth - list.clientWidth, inView, mask: getComputedStyle(list).maskImage }
})

test('a very long name is cut with an ellipsis, its whole kept in the title and the accessible name', { skip }, async () => {
  await page.evaluate(() => window.long('l1'))
  await settled(page, 0)
  const tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((tab) => {
    const label = tab.querySelector('.ik-page-tabs__label')
    return { width: tab.getBoundingClientRect().width, clipped: label.scrollWidth > label.clientWidth, overflow: getComputedStyle(label).textOverflow, title: tab.title, name: tab.textContent.trim() }
  }))
  const frame = await page.evaluate(() => document.querySelector('.ik-page-tabs__list').clientWidth)
  assert.equal(tabs.length, 6)
  for (const [at, tab] of tabs.entries()) {
    const full = `${'superlongpagename'.repeat(4)} ${at + 1}`
    // One name never takes the whole strip: the next tab shows beside it.
    assert.ok(tab.width <= 240.5 && tab.width < frame / 2, `${tab.width} of ${frame}`)
    assert.ok(tab.clipped)
    assert.equal(tab.overflow, 'ellipsis')
    assert.equal(tab.title, full)
    assert.equal(tab.name, full)
  }
})

test('opened on its last tab, the strip shows it; Home and End bring the first and the last into view', { skip }, async () => {
  // As a dashboard loads: one page (no strip), then its pages, the last one open.
  await page.evaluate(() => { window.state.tabs = window.state.tabs.slice(0, 1) })
  await settled(page, 0)
  assert.equal(await page.evaluate(() => document.querySelector('.ik-page-tabs')), null)
  await page.evaluate(() => window.long('l6'))
  await settled(page, 0)
  const first = await strip()
  assert.ok(first.end > 0)
  assert.equal(first.inView[5], true, JSON.stringify(first))
  assert.ok(first.scrollLeft > 0)
  await page.evaluate(() => document.getElementById(document.querySelector('[aria-selected="true"]').id).focus())
  await page.keyboard.press('Home')
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  assert.equal((await strip()).inView[0], true)
  await page.keyboard.press('End')
  assert.equal(await until(page, () => window.state.open, 'l6'), 'l6')
  assert.equal(await until(page, () => {
    const list = document.querySelector('.ik-page-tabs__list')
    return list.scrollLeft >= list.scrollWidth - list.clientWidth - 1
  }, true), true)
  assert.equal((await strip()).inView[5], true)
  // The application opening a page out of view scrolls to it too.
  await page.keyboard.press('Home')
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  await page.evaluate(() => { window.state.open = 'l5' })
  assert.equal(await until(page, () => {
    const list = document.querySelector('.ik-page-tabs__list')
    const box = list.getBoundingClientRect()
    const at = document.querySelector('[aria-selected="true"]').getBoundingClientRect()
    return at.left >= box.left && at.right <= box.right
  }, true), true)
})

test('a plain mouse wheel over the strip scrolls it along to the last tab; the side hiding tabs fades', { skip }, async () => {
  await page.evaluate(() => window.long('l1'))
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  await settled(page, 0)
  const start = await strip()
  assert.equal(start.inView[5], false)
  assert.match(start.mask, /gradient/)
  await page.mouse.move(start.left + 100, start.y)
  for (let turn = 0; turn < 20; turn++) await page.mouse.wheel(0, 200)
  assert.equal(await until(page, () => {
    const list = document.querySelector('.ik-page-tabs__list')
    return list.scrollLeft >= list.scrollWidth - list.clientWidth - 1
  }, true), true)
  const end = await strip()
  assert.equal(end.inView[5], true)
  assert.match(end.mask, /gradient/)
  // Nothing hidden, nothing faded.
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  assert.equal((await strip()).mask, 'none')
})

test('the tools at the row\'s end stay in view beside long tabs; the strip scrolls, not the page', { skip }, async () => {
  await page.evaluate(() => window.long('l6'))
  await settled(page, 0)
  const at = await page.evaluate(() => {
    const frame = document.getElementById('frame').getBoundingClientRect()
    const tool = document.getElementById('add-page').getBoundingClientRect()
    const tabs = document.querySelector('.ik-page-tabs').getBoundingClientRect()
    return { frame: frame.right - 24, tool: tool.right, toolWidth: tool.width, tabs: tabs.right, page: document.documentElement.scrollWidth, view: window.innerWidth }
  })
  assert.ok(at.toolWidth > 0)
  assert.ok(at.tool <= at.frame + 0.5, JSON.stringify(at))
  assert.ok(at.tabs <= at.frame + 0.5, JSON.stringify(at))
  assert.ok(at.page <= at.view, JSON.stringify(at))
  await page.evaluate(() => window.reset())
})

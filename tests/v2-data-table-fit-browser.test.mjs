import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// thinginator3000's Things table (Misaka 2026-11-29): a `stickyHeader` table
// under a page's header and search card ran its foot, and its horizontal
// scrollbar, past the bottom of the window, so the page had to be scrolled
// first to reach them. The table's box now ends inside the window, or the
// pane the page scrolls in, above a phone's tab bar, at any window size,
// with nothing left for the page to scroll; the rows scroll inside it.
let desktop
let phone
before(async () => {
  if (skip) return
  desktop = await openPage('../fixtures/v2-data-table-fit-page.mjs', { viewport: { width: 1280, height: 900 } })
  phone = await openPage('../fixtures/v2-data-table-fit-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
})
after(closeBrowser)

const show = (page, shell) => page.evaluate(shell => window.show({ shell }), shell)
const settle = page => page.evaluate(() => new Promise(resolve => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(resolve)), 150)))
// Where the table's box ends, what the page may scroll, and where the
// visible part of the page ends: the window's foot, or (in the app) the
// pane's foot less the phone's floating tab bar over it.
const read = page => page.evaluate(() => {
  const table = document.querySelector('#table')
  const box = table.getBoundingClientRect()
  const pane = document.querySelector('.ik-app__scroll')
  const tabs = document.querySelector('.ik-app-tabs')
  const scroller = pane ?? document.scrollingElement
  let end = pane ? pane.getBoundingClientRect().bottom : window.innerHeight
  if (tabs) end = Math.min(end, tabs.getBoundingClientRect().top)
  return {
    top: box.top,
    bottom: box.bottom,
    height: box.height,
    end,
    innerHeight: window.innerHeight,
    pageScroll: scroller.scrollHeight - scroller.clientHeight,
    rowsScroll: table.scrollHeight - table.clientHeight,
    sideways: table.scrollWidth > table.clientWidth,
    belowBottom: document.querySelector('#below').getBoundingClientRect().bottom,
  }
})

function fits(at, what) {
  assert.ok(at.bottom <= at.end + 0.5, `${what}: the table ends at ${at.bottom}, past the visible foot ${at.end}`)
  assert.ok(at.pageScroll <= 1, `${what}: the page still scrolls ${at.pageScroll}px`)
  assert.ok(at.rowsScroll > 100, `${what}: the rows scroll inside the table (${at.rowsScroll})`)
}

test('on a desktop window the table under a 200px header ends inside the window, its scrollbar on screen', { skip }, async () => {
  await show(desktop, false)
  const at = await read(desktop)
  assert.ok(at.top >= 200, `under the header: ${at.top}`)
  assert.equal(at.sideways, true, 'twelve columns scroll sideways')
  fits(at, '1280×900')
  // Not a token sliver: it takes the room down to the window's foot.
  assert.ok(at.bottom >= at.end - 40, `it fills the room: ends at ${at.bottom} of ${at.end}`)
})

test('in the app on a desktop the table ends inside the pane, with no page scroll', { skip }, async () => {
  await show(desktop, true)
  fits(await read(desktop), 'app 1280×900')
})

test('on a 390px phone the table ends above the floating tab bar, with no page scroll', { skip }, async () => {
  await show(phone, true)
  const at = await read(phone)
  assert.ok(at.end < at.innerHeight - 40, `the tab bar is up: ${at.end} of ${at.innerHeight}`)
  fits(at, 'app 390×844')
  await show(phone, false)
  fits(await read(phone), 'page 390×844')
})

test('a window made shorter or taller refits the table to it', { skip }, async () => {
  await show(desktop, false)
  const tall = await read(desktop)
  try {
    await desktop.setViewportSize({ width: 1280, height: 700 })
    await settle(desktop)
    fits(await read(desktop), '1280×700')
    await desktop.setViewportSize({ width: 1280, height: 1100 })
    await settle(desktop)
    const taller = await read(desktop)
    fits(taller, '1280×1100')
    assert.ok(taller.height > tall.height + 150, `taller with the window: ${taller.height} vs ${tall.height}`)
  } finally {
    await desktop.setViewportSize({ width: 1280, height: 900 })
    await settle(desktop)
  }
})

test('what is above or below the table changing height refits it', { skip }, async () => {
  await show(desktop, true)
  await desktop.evaluate(() => { window.state.above = 320 })
  await settle(desktop)
  fits(await read(desktop), 'a taller header')
  await desktop.evaluate(() => { window.state.below = 90 })
  await settle(desktop)
  const at = await read(desktop)
  fits(at, 'a bar below')
  assert.ok(at.belowBottom <= at.end + 0.5, `the block below is in sight too: ${at.belowBottom}`)
})

test('with too little room left the table keeps its screen-tall box and the page scrolls to it', { skip }, async () => {
  await show(desktop, false)
  await desktop.evaluate(() => { window.state.above = 760 })
  await settle(desktop)
  const at = await read(desktop)
  assert.ok(at.height >= 600, `not squeezed to a sliver: ${at.height}`)
  assert.ok(at.height <= at.innerHeight, `no taller than the window: ${at.height}`)
})

test('an app\'s own --ik-data-table-max-height still sets the box', { skip }, async () => {
  await show(desktop, false)
  await desktop.evaluate(() => { window.state.tableStyle = { '--ik-data-table-max-height': '300px' } })
  await settle(desktop)
  assert.equal(Math.round((await read(desktop)).height), 300)
})

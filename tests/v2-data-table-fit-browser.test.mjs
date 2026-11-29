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

const show = (page, shell, options = {}) => page.evaluate(([shell, options]) => window.show({ shell, ...options }), [shell, options])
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

// Each frame's height of the table, for `frames` frames.
const heights = (page, frames) => page.evaluate(frames => new Promise((resolve) => {
  const seen = []
  const step = () => {
    seen.push(Math.round(document.querySelector('#table').getBoundingClientRect().height))
    if (seen.length >= frames) resolve(seen)
    else requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}), frames)

// A side panel beside the table (a flex row) is not below it: its foot
// does not move with the table's, and counting it made the box chase its
// own height every frame.
test('a table beside a side panel taller than the room settles on one height', { skip }, async () => {
  await show(desktop, false)
  for (const aside of [850, 1000]) {
    await desktop.evaluate(aside => { window.state.above = 100; window.state.aside = aside }, aside)
    await settle(desktop)
    const seen = await heights(desktop, 30)
    assert.equal(new Set(seen).size, 1, `aside ${aside}px: one height, not ${[...new Set(seen)].join(', ')}`)
    const at = await read(desktop)
    assert.ok(at.bottom <= at.innerHeight + 0.5, `aside ${aside}px: the table ends inside the window (${at.bottom})`)
  }
})

// A wrapper that only stops sideways overflow (`overflow-x: hidden`, its
// overflow-y computed to `auto`) never scrolls up and down: the table in
// it still fits the page, also while a menu placed absolutely inside it
// hangs below its foot, and after that menu is gone.
test('a table in a wrapper that only clips sideways still ends inside the window', { skip }, async () => {
  for (const shell of [false, true]) {
    const where = shell ? 'app' : 'page'
    await show(desktop, shell)
    await desktop.evaluate(() => { window.state.wrap = { overflowX: 'hidden' } })
    await settle(desktop)
    assert.equal(await desktop.evaluate(() => getComputedStyle(document.querySelector('#wrap')).overflowY), 'auto')
    fits(await read(desktop), `${where}, clipped sideways`)
    // A menu hangs below the wrapper's foot, and the page above changes meanwhile.
    await desktop.evaluate(() => { window.state.hang = 300 })
    await settle(desktop)
    await desktop.evaluate(() => { window.state.above += 10 })
    await settle(desktop)
    fits(await read(desktop), `${where}, a menu hanging below`)
    await desktop.evaluate(() => { window.state.hang = 0 })
    await settle(desktop)
    await desktop.evaluate(() => { window.state.above += 10 })
    await settle(desktop)
    fits(await read(desktop), `${where}, the menu gone`)
  }
})

// A box with a height of its own (a fixed height, a max-height, held by a
// flex column) scrolls up and down: the table in it keeps the screen-tall
// box (100dvh - 96px), it is not fitted to the page. The same box reached
// by either history (the table mounted in it, or the height set after the
// table fitted) ends at the same height.
test('a table in a box that scrolls up and down keeps the screen-tall box, whatever came first', { skip }, async () => {
  for (const wrap of [{ overflowY: 'auto', maxHeight: '500px' }, { overflowY: 'auto', height: '500px' }, { overflowY: 'scroll', height: '500px' }, { overflowY: 'auto', height: '668px' }]) {
    await show(desktop, false, { wrap })
    const mounted = await read(desktop)
    assert.ok(Math.abs(mounted.height - (mounted.innerHeight - 96)) <= 1, `${JSON.stringify(wrap)} from mount: ${mounted.height}px, not the screen's ${mounted.innerHeight - 96}`)
    await show(desktop, false)
    await desktop.evaluate(wrap => { window.state.wrap = wrap }, wrap)
    await settle(desktop)
    const later = await read(desktop)
    assert.equal(Math.round(later.height), Math.round(mounted.height), `${JSON.stringify(wrap)} set after the fit`)
  }
})

// Near the top of a page the room is more than the screen cap: a box whose
// height lies between the capped and the fitted table must not flip the
// table between the two every frame.
test('near the top of the page a box between the two heights settles on one', { skip }, async () => {
  for (const wrap of [{ overflowY: 'auto', maxHeight: '840px' }, { overflowY: 'auto', height: '840px' }]) {
    await show(desktop, false, { wrap, above: 0 })
    await settle(desktop)
    const seen = await heights(desktop, 30)
    assert.equal(new Set(seen).size, 1, `${JSON.stringify(wrap)}: one height, not ${[...new Set(seen)].join(', ')}`)
  }
})

// A class that gives the wrapper a height, with no size change (its
// content was 668px tall already), makes it a box of its own just as a
// style does.
test('a class giving the wrapper a height of its own is seen as a style is', { skip }, async () => {
  await show(desktop, false, { wrap: { overflowY: 'auto', height: '668px' } })
  const mounted = await read(desktop)
  await show(desktop, false)
  const fitted = await read(desktop)
  assert.equal(Math.round(fitted.height + 2), 668, `the card is 668px tall fitted (${fitted.height})`)
  await desktop.evaluate(() => { window.state.wrapClass = 'wrap-668' })
  await settle(desktop)
  assert.equal(Math.round((await read(desktop)).height), Math.round(mounted.height), 'as when mounted in that box')
})

// Settled, the table does not measure itself over and over: nothing
// rewrites its frame's style while nothing around it changes.
test('a settled table stops measuring', { skip }, async () => {
  for (const wrap of [{ overflowX: 'hidden' }, { overflowY: 'auto', height: '500px' }]) {
    await show(desktop, false, { wrap })
    await settle(desktop)
    const writes = await desktop.evaluate(() => new Promise((resolve) => {
      let count = 0
      const frame = document.querySelector('#table').parentElement
      const watch = new MutationObserver(records => { count += records.length })
      watch.observe(frame, { attributes: true, attributeFilter: ['style'] })
      setTimeout(() => { watch.disconnect(); resolve(count) }, 1000)
    }))
    assert.equal(writes, 0, `${JSON.stringify(wrap)}: ${writes} style writes in a second`)
  }
})

// A box that lets its height go grows with the page again: the table is
// fitted, with no window resize.
test('a box that stops scrolling up and down fits the table again', { skip }, async () => {
  await show(desktop, false, { wrap: { overflowY: 'auto', height: '500px' } })
  await desktop.evaluate(() => { window.state.wrap = { overflowY: 'auto' } })
  await settle(desktop)
  fits(await read(desktop), 'its height let go')
})

// Measuring whether a wrapper grows with the page stretches the table for
// a moment: a page scrolled past it stays where it was.
test('a page scrolled past the table does not move when the table measures again', { skip }, async () => {
  for (const wrap of [{ overflowX: 'hidden' }, { overflowY: 'auto', height: '500px' }]) {
    await show(desktop, false, { wrap })
    await desktop.evaluate(() => { window.state.below = 3000 })
    await settle(desktop)
    await desktop.evaluate(() => window.scrollTo(0, 1500))
    await settle(desktop)
    const before = await desktop.evaluate(() => window.scrollY)
    await desktop.evaluate(() => window.dispatchEvent(new Event('resize')))
    await settle(desktop)
    assert.equal(await desktop.evaluate(() => window.scrollY), before, `${JSON.stringify(wrap)}: the page stayed put`)
    await desktop.evaluate(() => window.scrollTo(0, 0))
  }
})

// A dialog's body is a box of its own: the table in it is not fitted to
// the page under the dialog. On a phone the dialog is a sheet from the
// window's foot, which grows with its rows: fitted to the window, the
// table kept the height it opened with.
test('a table in a dialog is not cut to the page under it, as its rows grow', { skip }, async () => {
  for (const page of [desktop, phone]) {
    await show(page, false)
    await page.evaluate(() => { window.state.modalRows = 3; window.state.modal = true })
    await settle(page)
    await page.evaluate(() => { window.state.modalRows = 10 })
    await settle(page)
    const at = await page.evaluate(() => {
      const table = document.querySelector('#modal-table')
      return { rows: table.querySelectorAll('tbody tr').length, hidden: table.scrollHeight - table.clientHeight, height: table.getBoundingClientRect().height }
    })
    assert.equal(at.rows, 10)
    assert.ok(at.hidden <= 1, `${page === phone ? 'phone' : 'desktop'}: all 10 rows show, none scrolled away (${at.hidden}px hidden, ${at.height}px tall)`)
    await page.evaluate(() => { window.state.modal = false })
    await settle(page)
  }
})

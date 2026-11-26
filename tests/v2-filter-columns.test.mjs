import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A Filters panel with its fields in two FilterColumns (a long panel:
// thinginator's Things has thirteen filters): on a desktop the popover is
// 640px wide with the columns side by side, each its fields 12px apart, and
// the keyboard goes down the first column, then down the second; in a
// window too short for it the panel scrolls inside and stays on screen; on
// a phone the sheet is one column, the second's fields under the first's,
// 12px apart as any two. A lone FilterColumn (the other behind a `v-if`)
// is a one-column panel, 320px as any. Needs layout and the top layer, so
// Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-filter-columns-page.mjs')
})
after(closeBrowser)

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const rect = selector => page.evaluate(s => document.querySelector(s)?.getBoundingClientRect().toJSON() ?? null, selector)
const rects = selector => page.$$eval(selector, nodes => nodes.map(n => n.getBoundingClientRect().toJSON()))
const settle = () => page.waitForTimeout(300)
const PANEL = '#toolbar .ik-filter-toolbar__panel'

async function open(viewport, columns = 2) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (n) => { window.fixture.showFilters = false; window.fixture.columns = n; await window.settle() }, columns)
  await page.keyboard.press('Escape')
  await settle()
  await page.click('#toolbar .ik-filter-toolbar__button')
  await settle()
}

beforeEach(async () => {
  if (skip) return
  await page.evaluate(() => document.activeElement?.blur())
})

test('on a desktop a panel of two FilterColumns is 640px wide under the button\'s right end, the columns side by side, top-aligned, each holding its fields 12px apart, nothing cut off', { skip }, async () => {
  await open({ width: 1280, height: 900 })
  assert.ok(await page.$eval(PANEL, el => el.matches(':popover-open')), 'the popover is open')
  const panel = await rect(PANEL)
  const button = await rect('#toolbar .ik-filter-toolbar__button')
  near(panel.width, 640, '640px wide')
  near(panel.right, button.right, 'its right edge on the button\'s')
  const a = await rect('#column-a')
  const b = await rect('#column-b')
  near(a.top, b.top, 'the columns start on one line')
  assert.ok(a.right <= b.left - 16, `the second column right of the first, a gap between: ${a.right} → ${b.left}`)
  near(a.width, b.width, 'the columns share the width')
  assert.ok(a.left >= panel.left && b.right <= panel.right, 'both inside the panel')
  for (const id of ['column-a', 'column-b']) {
    const fields = await rects(`#${id} > .ik-filter-field`)
    assert.ok(fields.length >= 5, `${id} holds its fields`)
    fields.forEach((field, index) => {
      near(field.left, fields[0].left, `${id}: field ${index} on the column's left edge`)
      if (index) near(field.top - fields[index - 1].bottom, 12, `${id}: field ${index} 12px under the one before`)
    })
  }
  const fit = await page.$eval(PANEL, el => ({ scroll: el.scrollWidth, client: el.clientWidth, height: el.scrollHeight - el.clientHeight }))
  assert.ok(fit.scroll <= fit.client, `no sideways scroll: ${fit.scroll} > ${fit.client}`)
  assert.ok(fit.height <= 0, 'a 900px window holds it whole: no scroll')
  const dates = await rects('#bought-from, #bought-to')
  assert.ok(dates[0].right <= dates[1].left && dates[1].right <= b.right + 0.5, 'a From/To pair side by side within its column')
})

test('the keyboard goes down the first column, then down the second', { skip }, async () => {
  await open({ width: 1280, height: 900 })
  const order = []
  for (let step = 0; step < 16; step += 1) {
    await page.keyboard.press('Tab')
    order.push(await page.evaluate(() => document.activeElement?.id ?? ''))
  }
  assert.deepEqual(order, [
    'class', 'status', 'place', 'tag', 'incomplete', 'photo',
    'price-from', 'price-to', 'bought-from', 'bought-to', 'warranty-from', 'warranty-to', 'added-from', 'added-to', 'changed-from', 'changed-to',
  ])
})

test('in a window too short for it the two-column panel stays on screen and scrolls inside; a field Tab reaches comes into view', { skip }, async () => {
  await open({ width: 1280, height: 380 })
  const panel = await rect(PANEL)
  near(panel.width, 640, 'still two columns')
  assert.ok(panel.top >= 0 && panel.bottom <= 380, `on screen: ${panel.top}..${panel.bottom}`)
  const room = await page.$eval(PANEL, el => el.scrollHeight - el.clientHeight)
  assert.ok(room > 0, 'it scrolls inside')
  await page.focus('#tag')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'price-from')
  await page.focus('#changed-to')
  await settle()
  const field = await rect('#changed-to')
  const now = await rect(PANEL)
  assert.ok(field.top >= now.top && field.bottom <= now.bottom, `the focused field is in the panel's view: ${field.top}..${field.bottom} in ${now.top}..${now.bottom}`)
})

test('in a desktop window narrower than two columns need with room to spare, the panel keeps inside the window', { skip }, async () => {
  await open({ width: 800, height: 900 })
  const panel = await rect(PANEL)
  assert.ok(panel.left >= 0 && panel.right <= 800, `inside the window: ${panel.left}..${panel.right}`)
  const fit = await page.$eval(PANEL, el => el.scrollWidth <= el.clientWidth)
  assert.ok(fit, 'no sideways scroll')
})

test('on a phone the sheet is one column: the second column\'s fields under the first\'s, on one left edge, 12px apart as any two', { skip }, async () => {
  await open({ width: 390, height: 800 })
  assert.ok(await page.$('dialog[open] .ik-filter-toolbar__fields'), 'the sheet is open')
  const a = await rect('dialog[open] #column-a')
  const b = await rect('dialog[open] #column-b')
  near(a.left, b.left, 'one left edge')
  near(a.width, b.width, 'one width')
  near(b.top - a.bottom, 12, 'the second column 12px under the first')
  const fit = await page.$eval('dialog[open] .ik-filter-toolbar__fields', el => el.scrollWidth <= el.clientWidth)
  assert.ok(fit, 'no sideways scroll')
})

test('a lone FilterColumn (the other one left out) is a one-column panel: 320px, the column across it', { skip }, async () => {
  await open({ width: 1280, height: 900 }, 1)
  const panel = await rect(PANEL)
  near(panel.width, 320, '320px wide')
  const a = await rect('#column-a')
  const fields = await rect('#toolbar .ik-filter-toolbar__fields')
  near(a.left, fields.left, 'the column starts where the fields do')
  near(a.width, fields.width, 'and takes their whole width')
  assert.equal(await page.$('#column-b'), null)
})

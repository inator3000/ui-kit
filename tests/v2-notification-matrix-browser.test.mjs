import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The events table of Settings → Notifications in a real browser: on a
// 360px phone and on a desktop the three columns (App, Push, ntfy) fit
// beside the events' names with nothing scrolling sideways, every row's
// boxes stand under their column's head and All box, and no name or
// description runs under a box. On a touch screen a box is hit anywhere in
// its column's cell, 44px tall, and an ⓘ a little outside its glyph.
after(closeBrowser)

const entry = '../fixtures/v2-notification-matrix-page.mjs'

const layout = page => page.evaluate(() => {
  const box = one => { const r = one.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
  const named = name => document.querySelector(`input[type="checkbox"][aria-label="${name}"]`)
  const shown = input => box(input.closest('label').querySelector('.ik-check__box'))
  const rows = [...document.querySelectorAll('[role="group"][aria-label]')]
    .filter(group => group.querySelector('input[type="checkbox"]'))
    .map(group => ({
      name: group.getAttribute('aria-label'),
      copy: box(group.closest('.ik-row').querySelector('.ik-row__content')),
      copyText: [...group.closest('.ik-row').querySelectorAll('.ik-row__content *')].filter(one => one.children.length === 0 && one.textContent.trim()).map(box),
      boxes: [...group.querySelectorAll('input[type="checkbox"]')].map(shown),
      hits: [...group.querySelectorAll('input[type="checkbox"]')].map(input => box(input.closest('label'))),
    }))
  const heads = ['App', 'Push', 'ntfy'].map(name => box(document.querySelector(`button[aria-label="About ${name}"]`)))
  const all = ['App', 'Push', 'ntfy'].map(name => shown(named(`All events via ${name}`)))
  return { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, rows, heads, all }
})

async function check(viewport) {
  const page = await openPage(entry, viewport)
  await page.waitForSelector('input[aria-label="All events via ntfy"]')
  await page.evaluate(() => document.fonts.ready)
  const at = await layout(page)
  assert.ok(at.scrollWidth <= at.width, `nothing scrolls sideways at ${at.width}px: ${at.scrollWidth}`)
  const centre = one => (one.left + one.right) / 2
  for (const [index, head] of at.heads.entries()) {
    assert.ok(head.right <= at.width, `column ${index}'s ⓘ on screen`)
    assert.ok(Math.abs(centre(at.all[index]) - centre(at.heads[index])) <= 24, `column ${index}'s All under its head`)
  }
  const eventRows = at.rows.filter(row => !row.name.startsWith('All'))
  assert.equal(eventRows.length, 3)
  for (const row of eventRows) {
    assert.equal(row.boxes.length, 3, row.name)
    for (const [index, shown] of row.boxes.entries()) {
      assert.ok(Math.abs(centre(shown) - centre(at.all[index])) <= 1, `${row.name}: box ${index} under its column (${centre(shown)} vs ${centre(at.all[index])})`)
      assert.ok(shown.right <= at.width, `${row.name}: box ${index} on screen`)
      assert.ok(row.hits[index].bottom - row.hits[index].top >= 24, `${row.name}: box ${index} is hit 24px tall at the least`)
    }
    for (const text of row.copyText) assert.ok(text.right <= row.boxes[0].left, `${row.name}: its words end before the first box`)
  }
  await page.close()
}

test('on a 360px phone the three columns fit beside the names, nothing scrolls sideways, each box under its head', { skip }, async () => {
  await check({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
})

test('on a desktop the boxes stand under their heads too', { skip }, async () => {
  await check({ viewport: { width: 900, height: 720 } })
})

const phone = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }

// Where to tap: a point inside the cell of the box named `name`, off the box.
const cellEdge = (page, name) => page.evaluate((name) => {
  const input = document.querySelector(`input[type="checkbox"][aria-label="${name}"]`)
  const cell = input.closest('.ik-notification-prefs__column').getBoundingClientRect()
  const box = input.closest('label').querySelector('.ik-check__box').getBoundingClientRect()
  return { x: cell.left + 3, y: box.top + box.height / 2 - 16, cellWidth: cell.width }
}, name)
const state = (page, name) => page.evaluate((name) => {
  const input = document.querySelector(`input[type="checkbox"][aria-label="${name}"]`)
  return input.indeterminate ? 'mixed' : input.checked ? 'on' : 'off'
}, name)

test('on a touch screen a tap anywhere in a box\'s cell ticks it, 16px above its box too', { skip }, async () => {
  const page = await openPage(entry, phone)
  await page.waitForSelector('input[aria-label="All events via ntfy"]')
  const row = await cellEdge(page, 'Maintenance overdue via ntfy')
  await page.touchscreen.tap(row.x, row.y)
  await page.waitForFunction(() => document.querySelector('input[aria-label="Maintenance overdue via ntfy"]').checked)
  await page.waitForFunction(() => document.querySelector('input[aria-label="All events via ntfy"]').indeterminate)
  const all = await cellEdge(page, 'All events via ntfy')
  await page.touchscreen.tap(all.x, all.y)
  await page.waitForFunction(() => document.querySelector('input[aria-label="All events via ntfy"]').checked)
  assert.equal(await state(page, 'All events via ntfy'), 'on')
  assert.equal(await state(page, 'Daily maintenance digest via ntfy'), 'on')
  await page.close()
})

test('on a touch screen the ⓘ is hit a little outside its glyph', { skip }, async () => {
  const page = await openPage(entry, phone)
  await page.waitForSelector('button[aria-label="About Push"]')
  // What a tap 6px above the glyph and 6px past its right edge lands on
  // (the hit test itself; Chromium's touch adjustment would hide a miss).
  const hits = await page.evaluate(() => {
    const trigger = document.querySelector('button[aria-label="About Push"]')
    const one = trigger.getBoundingClientRect()
    const hitsTrigger = [[one.left + one.width / 2, one.top - 6], [one.right + 6, one.top + one.height / 2]]
      .map(([x, y]) => document.elementFromPoint(x, y)?.closest('button') === trigger)
    // The ⓘ stops short of the All box's cell under it.
    const all = document.querySelector('input[aria-label="All events via Push"]').closest('label')
    const top = all.getBoundingClientRect()
    return [...hitsTrigger, document.elementFromPoint(one.left + one.width / 2, top.top + 1)?.closest('label') === all]
  })
  assert.deepEqual(hits, [true, true, true])
  await page.close()
})

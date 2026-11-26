import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// thinginator3000's Things table, twelve columns wide (Misaka 2026-11-26,
// variant A with pins from Columns): the edge after the held columns shows
// only once the table is scrolled sideways; a fade on the right says more
// columns are out of sight; the header stays in sight as the rows scroll
// up under it; Name and up to two pinned columns stay at the left, pinned
// from the Columns panel, listed first there; on a 390px phone only Name
// stays when the pinned ones do not fit, and a pin toggle is a 44px target.
let phone
let desktop
before(async () => {
  if (skip) return
  desktop = await openPage('../fixtures/v2-data-table-pin-page.mjs', { viewport: { width: 1280, height: 720 } })
  phone = await openPage('../fixtures/v2-data-table-pin-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
})
after(closeBrowser)

const region = page => page.locator('#table')
const cell = (page, column, row = 0) => page.locator('#table tbody tr').nth(row).locator('td').nth(column)
const head = (page, column) => page.locator('#table thead th').nth(column)
const scrollTo = async (page, left, top = 0) => {
  await region(page).evaluate((el, [x, y]) => { el.scrollLeft = x; el.scrollTop = y }, [left, top])
  await page.waitForTimeout(250)
}
async function setPins(page, pinned) {
  await page.evaluate(next => { window.state.pinned = next }, pinned)
  await page.waitForTimeout(150)
  await scrollTo(page, 0)
}
// Each test starts from the page as it opened (all twelve columns, none
// pinned, the long-name rows, scrolled to the start, Columns closed), so a
// regression fails its own test, not the ones after it.
const allKeys = ['name', 'class', 'place', 'status', 'maker', 'model', 'part', 'power', 'link', 'price', 'bought', 'warranty']
beforeEach(async () => {
  if (skip) return
  for (const page of [desktop, phone]) {
    await page.keyboard.press('Escape')
    await page.evaluate(keys => { window.setRows('Thing with a long name'); window.state.keys = keys; window.state.pinned = [] }, allKeys)
    await page.waitForTimeout(150)
    await scrollTo(page, 0)
  }
})
// A visible shadow (an offset and a dark colour), not a transparent line.
const shadowOf = locator => locator.evaluate(el => getComputedStyle(el).boxShadow)
const casts = shadow => /rgba\(0, 0, 0, 0\.[1-9]/.test(shadow)
const fadeOpacity = page => region(page).evaluate(el => Number(getComputedStyle(el.parentElement, '::after').opacity))

test('the edge after the held name shows only once the table is scrolled sideways', { skip }, async () => {
  await setPins(desktop, [])
  const at = await shadowOf(cell(desktop, 0))
  assert.equal(casts(at), false, `no shadow at rest: ${at}`)
  await scrollTo(desktop, 240)
  const scrolled = await shadowOf(cell(desktop, 0))
  assert.equal(casts(scrolled), true, `a shadow once scrolled: ${scrolled}`)
  assert.equal(casts(await shadowOf(cell(desktop, 1))), false, 'on the held edge only')
  await scrollTo(desktop, 0)
  assert.equal(casts(await shadowOf(cell(desktop, 0))), false, 'gone again at the start')
})

test('a fade on the right edge says more columns are there, until the end is reached', { skip }, async () => {
  await setPins(desktop, [])
  assert.equal(await fadeOpacity(desktop), 1, 'shown at the start')
  await region(desktop).evaluate(el => { el.scrollLeft = el.scrollWidth })
  await desktop.waitForTimeout(250)
  assert.equal(await fadeOpacity(desktop), 0, 'gone at the end')
})

test('the header stays at the top of the table as its rows scroll up under it, the table no taller than the screen', { skip }, async () => {
  await setPins(desktop, [])
  const box = await region(desktop).boundingBox()
  assert.ok(box.height <= 720, `at most a screen tall: ${box.height}`)
  const top = (await head(desktop, 3).boundingBox()).y
  await scrollTo(desktop, 0, 600)
  assert.ok(await region(desktop).evaluate(el => el.scrollTop > 500), 'the rows scrolled')
  const held = await head(desktop, 3).boundingBox()
  assert.equal(Math.round(held.y), Math.round(top), 'the header did not move')
  const hit = await desktop.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('th, td')?.tagName, { x: held.x + 10, y: held.y + held.height / 2 })
  assert.equal(hit, 'TH', 'the header is on top of the rows under it')
  await scrollTo(desktop, 0, 0)
})

// A list's keys (useListKeys) bring the row they move to into view with
// scrollIntoView({ block: 'nearest' }): moving up to a row the rows have
// scrolled under the held header must leave it below the header, not
// behind it (WCAG 2.2 SC 2.4.11 Focus Not Obscured).
test('a row brought into view while the rows are scrolled up lands below the held header, not under it', { skip }, async () => {
  await setPins(desktop, [])
  await scrollTo(desktop, 0, 600)
  const out = await region(desktop).evaluate(el => {
    // The header cells hold (sticky), not the thead box itself.
    const bottom = () => el.querySelector('thead th').getBoundingClientRect().bottom
    const rows = [...el.querySelectorAll('tbody tr')]
    // The last row whose top is hidden by the header: the one ↑ goes to next.
    const under = rows.filter(row => row.getBoundingClientRect().top < bottom() - 1).at(-1)
    under.scrollIntoView({ block: 'nearest' })
    return { top: under.getBoundingClientRect().top, head: bottom(), scrolled: el.scrollTop }
  })
  await desktop.waitForTimeout(100)
  assert.ok(out.scrolled > 0, `still scrolled down: ${out.scrolled}`)
  assert.ok(out.top >= out.head - 0.5, `the row's top ${out.top} is not under the header's bottom ${out.head}`)
  await scrollTo(desktop, 0, 0)
})

// A Tab brings the focused control itself into view (the browser's focus
// scroll), not its row: the control and its ring (the kit's 2px outline, 2px
// outside) stop below the held header.
test('a control in a row under the held header, reached with Shift+Tab, shows with its ring below the header', { skip }, async () => {
  await setPins(desktop, [])
  await scrollTo(desktop, 0, 600)
  await region(desktop).evaluate(el => {
    const bottom = el.querySelector('thead th').getBoundingClientRect().bottom
    const rows = [...el.querySelectorAll('tbody tr')]
    const under = rows.filter(row => row.getBoundingClientRect().top < bottom - 1).at(-1)
    const below = rows[rows.indexOf(under) + 3]
    for (const [row, id] of [[under, 'probe-under'], [below, 'probe-below']]) {
      const link = document.createElement('a')
      link.href = `#${id}`
      link.id = id
      link.textContent = 'Open'
      row.querySelector('td').append(link)
    }
    document.getElementById('probe-below').focus({ preventScroll: true })
  })
  await desktop.keyboard.press('Shift+Tab')
  await desktop.waitForTimeout(100)
  const at = await region(desktop).evaluate(el => {
    const link = document.activeElement
    const out = { id: link.id, ring: link.getBoundingClientRect().top - 4, head: el.querySelector('thead th').getBoundingClientRect().bottom, scrolled: el.scrollTop }
    for (const id of ['probe-under', 'probe-below']) document.getElementById(id)?.remove()
    return out
  })
  assert.equal(at.id, 'probe-under', 'Shift+Tab went to the control in the row under the header')
  assert.ok(at.scrolled > 0, `still scrolled down: ${at.scrolled}`)
  assert.ok(at.ring >= at.head - 0.5, `the ring's top ${at.ring} is not under the header's bottom ${at.head}`)
  await scrollTo(desktop, 0, 0)
})

// The control the table draws itself: a row's selection checkbox. The
// browser's focus scroll targets the element that takes the focus, so that
// element must cover the box that is drawn and ringed.
test('a row\'s selection checkbox under the held header, reached with Shift+Tab, shows with its ring below the header', { skip }, async () => {
  await desktop.evaluate(() => { window.state.selecting = true })
  await desktop.waitForTimeout(250)
  await scrollTo(desktop, 0, 600)
  await region(desktop).evaluate(el => {
    const bottom = el.querySelector('thead th').getBoundingClientRect().bottom
    const rows = [...el.querySelectorAll('tbody tr')]
    const under = rows.filter(row => row.getBoundingClientRect().top < bottom - 1).at(-1)
    under.dataset.probe = 'under'
    rows[rows.indexOf(under) + 1].querySelector('input[type="checkbox"]').focus({ preventScroll: true })
  })
  await desktop.keyboard.press('Shift+Tab')
  await desktop.waitForTimeout(100)
  const at = await region(desktop).evaluate(el => {
    const input = document.activeElement
    const box = input.closest('label').querySelector('.ik-check__box').getBoundingClientRect()
    const row = input.closest('tr')
    const own = input.getBoundingClientRect()
    // What the focus scroll targets covers the drawn box on every edge.
    const covers = own.top <= box.top && own.bottom >= box.bottom && own.left <= box.left && own.right >= box.right
    const out = { probe: row?.dataset.probe ?? null, ring: box.top - 4, head: el.querySelector('thead th').getBoundingClientRect().bottom, scrolled: el.scrollTop, covers, own: [own.top, own.bottom, own.left, own.right].map(Math.round).join(), box: [box.top, box.bottom, box.left, box.right].map(Math.round).join() }
    delete row?.dataset.probe
    return out
  })
  await desktop.evaluate(() => { window.state.selecting = false })
  await desktop.waitForTimeout(150)
  assert.equal(at.probe, 'under', 'Shift+Tab went to the checkbox in the row under the header')
  assert.ok(at.scrolled > 0, `still scrolled down: ${at.scrolled}`)
  assert.ok(at.ring >= at.head - 0.5, `the checkbox ring's top ${at.ring} is not under the header's bottom ${at.head}`)
  assert.ok(at.covers, `the focused input ${at.own} covers the box ${at.box}`)
  await scrollTo(desktop, 0, 0)
})

test('a header cell taking the focus while the rows are scrolled leaves them where they are', { skip }, async () => {
  await setPins(desktop, [])
  await scrollTo(desktop, 0, 600)
  const moved = await region(desktop).evaluate(el => {
    const before = el.scrollTop
    const th = el.querySelectorAll('thead th')[3]
    th.tabIndex = 0
    th.focus()
    const after = el.scrollTop
    th.blur()
    th.removeAttribute('tabindex')
    return { before, after }
  })
  assert.equal(moved.after, moved.before, 'the rows did not jump')
  await scrollTo(desktop, 0, 0)
})

test('pinned columns stay at the left after the name as the table scrolls, the edge after the last of them', { skip }, async () => {
  await setPins(desktop, ['status', 'price'])
  const labels = await desktop.locator('#table thead th').evaluateAll(cells => cells.slice(0, 4).map(th => th.textContent.trim()))
  assert.deepEqual(labels, ['Name', 'Status', 'Price', 'Class'], 'the pinned ones follow the name')
  const before = await Promise.all([0, 1, 2, 3].map(at => cell(desktop, at).boundingBox()))
  await scrollTo(desktop, 300)
  const moved = await region(desktop).evaluate(el => el.scrollLeft)
  assert.ok(moved > 100, `the table scrolled: ${moved}`)
  const after = await Promise.all([0, 1, 2, 3].map(at => cell(desktop, at).boundingBox()))
  for (const at of [0, 1, 2]) assert.equal(Math.round(after[at].x), Math.round(before[at].x), `column ${at} held`)
  assert.ok(Math.abs(after[3].x - (before[3].x - moved)) < 1.5, 'the next column scrolled with the table')
  assert.ok(Math.abs(after[1].x - (before[0].x + before[0].width)) < 1.5, 'Status right after Name')
  assert.equal(casts(await shadowOf(cell(desktop, 2))), true, 'the edge after Price')
  assert.equal(casts(await shadowOf(cell(desktop, 0))), false, 'none after Name')
  const hit = await desktop.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('td')?.cellIndex, { x: after[2].x + after[2].width - 4, y: after[2].y + after[2].height / 2 })
  assert.equal(hit, 2, 'a held cell is on top of what scrolls under it')
  await setPins(desktop, [])
})

test('on a 390px phone pinned columns that do not fit scroll with the rest; the name alone stays', { skip }, async () => {
  await setPins(phone, ['status', 'price'])
  const before = await Promise.all([0, 1].map(at => cell(phone, at).boundingBox()))
  await scrollTo(phone, 300)
  const moved = await region(phone).evaluate(el => el.scrollLeft)
  assert.ok(moved > 100, `the table scrolled: ${moved}`)
  const after = await Promise.all([0, 1].map(at => cell(phone, at).boundingBox()))
  assert.equal(Math.round(after[0].x), Math.round(before[0].x), 'the name held')
  assert.ok(Math.abs(after[1].x - (before[1].x - moved)) < 1.5, 'Status scrolled with the table')
  assert.equal(casts(await shadowOf(cell(phone, 0))), true, 'the edge after the name')
  const page = await phone.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }))
  assert.ok(page.scroll <= page.view, `the page does not scroll sideways: ${page.scroll} <= ${page.view}`)
  await setPins(phone, [])
})

const pinToggle = (page, key) => page.locator(`.ik-column-picker__row[data-key="${key}"] [data-tool="pin"]`)
const shownKeys = page => page.locator('.ik-column-picker__row').evaluateAll(rows => rows.map(row => row.dataset.key))

test('on a touch screen the pin toggles in Columns are 44px targets; a tap pins and lists the column first, a second unpins', { skip }, async () => {
  await setPins(phone, [])
  await phone.locator('.ik-column-picker__button').tap()
  await phone.waitForTimeout(250)
  assert.equal(await phone.locator('.ik-column-picker__row[data-key="name"] [data-tool="pin"]').count(), 0, 'Name is held: no toggle')
  const box = await pinToggle(phone, 'maker').boundingBox()
  assert.ok(box.width >= 44 && box.height >= 44, `44px square: ${box.width}×${box.height}`)
  await pinToggle(phone, 'maker').tap()
  await phone.waitForTimeout(150)
  assert.deepEqual(await phone.evaluate(() => [...window.state.pinned]), ['maker'])
  assert.deepEqual((await shownKeys(phone)).slice(0, 2), ['name', 'maker'], 'listed right after Name')
  assert.equal(await pinToggle(phone, 'maker').getAttribute('aria-pressed'), 'true')
  assert.equal(await head(phone, 1).textContent(), 'Maker', 'the table shows it after Name')
  await pinToggle(phone, 'maker').tap()
  await phone.waitForTimeout(150)
  assert.deepEqual(await phone.evaluate(() => [...window.state.pinned]), [])
  assert.equal(await pinToggle(phone, 'maker').getAttribute('aria-pressed'), 'false')
  await phone.keyboard.press('Escape')
  await phone.waitForTimeout(200)
})

test('a column dragged above the pinned ones lands first among the rest, unpinned; a pinned one dragged below them stays last of them', { skip }, async () => {
  await setPins(desktop, ['status'])
  await desktop.evaluate(() => { window.state.keys = ['name', 'class', 'place', 'status', 'maker', 'model', 'part', 'power', 'link', 'price', 'bought', 'warranty'] })
  await desktop.locator('.ik-column-picker__button').click()
  await desktop.waitForTimeout(250)
  const grip = key => desktop.locator(`.ik-column-picker__row[data-key="${key}"] .ik-column-picker__grip`)
  const rowOf = key => desktop.locator(`.ik-column-picker__row[data-key="${key}"]`)
  const centre = box => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
  async function drag(key, onto, dy) {
    const from = centre(await grip(key).boundingBox())
    const to = centre(await rowOf(onto).boundingBox())
    await desktop.mouse.move(from.x, from.y)
    await desktop.mouse.down()
    await desktop.mouse.move(to.x, to.y + dy, { steps: 14 })
    await desktop.waitForTimeout(200)
    await desktop.mouse.up()
    await desktop.waitForTimeout(200)
  }
  await drag('maker', 'status', -6)
  assert.deepEqual((await shownKeys(desktop)).slice(0, 4), ['name', 'status', 'maker', 'class'], 'first among the rest')
  assert.deepEqual(await desktop.evaluate(() => [...window.state.pinned]), ['status'], 'not pinned by the drag')
  await drag('status', 'model', 6)
  assert.deepEqual((await shownKeys(desktop)).slice(0, 2), ['name', 'status'], 'the pinned one stays with the pinned')
  await desktop.keyboard.press('Escape')
  await desktop.waitForTimeout(200)
  await setPins(desktop, [])
})

// Rei ui-kit#354 r1: a table that fits its box keeps its width when new
// rows come; its columns still widen or narrow, and the held ones must
// follow them, the `columns` array given to it staying the same.
test('new rows in a table that fits its box move the held columns with the columns they follow', { skip }, async () => {
  await desktop.evaluate(() => { window.state.keys = ['name', 'status', 'price', 'class'] })
  await setPins(desktop, ['status'])
  const sides = async () => {
    const [name, status, price] = await Promise.all([0, 1, 2].map(at => cell(desktop, at).boundingBox()))
    return { nameEnd: name.x + name.width, status: status.x, statusEnd: status.x + status.width, price: price.x }
  }
  assert.ok(await region(desktop).evaluate(el => el.scrollWidth <= el.clientWidth), 'the table fits its box')
  const held = () => head(desktop, 1).evaluate(th => th.classList.contains('ik-data-table__held'))
  // Medium names first: Name and Status within 0.62 of the box, Status held after Name.
  for (const [name, fits] of [['Medium thing name', true], ['Pi', true], ['A thing with a much, much longer name than the others', false], ['Medium thing name', true]]) {
    await desktop.evaluate(next => window.setRows(next), name)
    await desktop.waitForTimeout(250)
    const at = await sides()
    assert.ok(Math.abs(at.status - at.nameEnd) < 1.5, `${name}: Status right after Name (${at.status} vs ${at.nameEnd})`)
    assert.ok(Math.abs(at.price - at.statusEnd) < 1.5, `${name}: Price right after Status, not under it (${at.price} vs ${at.statusEnd})`)
    assert.equal(await held(), fits, `${name}: Status held only while Name and it fit the share`)
  }
  await desktop.evaluate(() => window.setRows('Thing with a long name'))
  await desktop.evaluate(() => { window.state.keys = ['name', 'class', 'place', 'status', 'maker', 'model', 'part', 'power', 'link', 'price', 'bought', 'warranty'] })
  await setPins(desktop, [])
})

// Columns swapped for an all-new set replace every header cell the table
// watched; rows that come after still move the held columns.
test('after the columns are swapped for all-new ones, new rows still move the held columns with the columns they follow', { skip }, async () => {
  await desktop.evaluate(() => { window.state.keys = ['name', 'status', 'price', 'class'] })
  await setPins(desktop, ['status'])
  await desktop.evaluate(() => { window.state.keys = ['model', 'part', 'power', 'bought']; window.state.pinned = ['model'] })
  await desktop.waitForTimeout(250)
  assert.ok(await region(desktop).evaluate(el => el.scrollWidth <= el.clientWidth), 'the table fits its box')
  for (const model of ['Pi', 'X13SAE-F rev', 'Pi']) {
    await desktop.evaluate(next => window.setRows('Thing with a long name', next), model)
    await desktop.waitForTimeout(250)
    const [lead, part, power] = await Promise.all([0, 1, 2].map(at => cell(desktop, at).boundingBox()))
    assert.ok(Math.abs(part.x - (lead.x + lead.width)) < 1.5, `${model}: Part right after Model (${part.x} vs ${lead.x + lead.width})`)
    assert.ok(Math.abs(power.x - (part.x + part.width)) < 1.5, `${model}: Power right after Part, not under it (${power.x} vs ${part.x + part.width})`)
  }
  await desktop.evaluate(() => window.setRows('Thing with a long name'))
  await desktop.evaluate(() => { window.state.keys = ['name', 'class', 'place', 'status', 'maker', 'model', 'part', 'power', 'link', 'price', 'bought', 'warranty'] })
  await setPins(desktop, [])
})

test('a pinned column is capped at min(11rem, 26vw): a long value is cut short in it', { skip }, async () => {
  await setPins(desktop, ['link'])
  const width = await head(desktop, 1).evaluate(th => th.getBoundingClientRect().width)
  // 11rem of content and the cell's 12px padding on each side.
  assert.ok(width <= 176 + 24 + 1, `capped: ${width}`)
  const cut = await cell(desktop, 1).evaluate(td => { const fit = td.firstElementChild; return fit.scrollWidth > fit.clientWidth })
  assert.equal(cut, true, 'the value runs on past the cap, cut short')
  await setPins(desktop, [])
})

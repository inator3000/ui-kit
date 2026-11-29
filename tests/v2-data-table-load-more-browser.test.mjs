import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// thinginator3000's Things table (Misaka 2026-11-29): with the table its
// own scroll box, fitted to the page, the list's load-more row sat under
// the table's card, always on screen, so opening the page walked every
// page in a row with "Loading more…" under the card. A DataTable given the
// pager loads the next page only as its own rows' end nears the foot of
// its box, and says so in a last row inside the table, held in view while
// the table scrolls sideways.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-data-table-load-more-page.mjs', { viewport: { width: 1200, height: 910 } })
})
after(closeBrowser)

const show = (options = {}) => page.evaluate(options => window.show(options), options)
const settle = () => page.evaluate(() => new Promise(resolve => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(resolve)), 300)))
const requests = () => page.evaluate(() => window.pager.requests)
const scrollTable = (top, left = 0) => page.evaluate(([top, left]) => {
  const table = document.querySelector('#table')
  table.scrollTop = top === 'end' ? table.scrollHeight : top
  table.scrollLeft = left === 'end' ? table.scrollWidth : left
}, [top, left])
// Where the shown load-more row is, against the table's box and its card.
const shownMore = () => page.evaluate(() => {
  const more = [...document.querySelectorAll('.ik-auto-load--shown')]
  const table = document.querySelector('#table')
  const box = table.getBoundingClientRect()
  return more.map(element => {
    const at = element.getBoundingClientRect()
    return {
      inside: table.contains(element),
      text: element.textContent.replace(/\s+/g, ' ').trim(),
      within: at.left >= box.left - 0.5 && at.right <= box.right + 0.5 && at.top >= box.top - 0.5 && at.bottom <= box.bottom + 0.5,
      tall: at.height,
    }
  })
})

test('a fitted table with more pages asks for none on opening, and nothing shows under its card', { skip }, async () => {
  await show()
  await settle()
  assert.equal(await requests(), 0, 'no page asked for before the rows are scrolled')
  const fit = await page.evaluate(() => document.querySelector('#table').classList.contains('ik-data-table--fitted'))
  assert.equal(fit, true, 'the table is fitted to the page')
  const outside = (await shownMore()).filter(one => !one.inside)
  assert.deepEqual(outside, [], 'no load-more row outside the table')
})

test('scrolling the table near its end asks for the next page once, "Loading more…" in a last row inside the box', { skip }, async () => {
  await show()
  await settle()
  await scrollTable(400)
  await settle()
  assert.equal(await requests(), 0, 'a scroll far from the end asks for nothing')
  await scrollTable('end')
  await settle()
  assert.equal(await requests(), 1, 'the end in view asks for the next page')
  const more = await shownMore()
  assert.equal(more.length, 1, `one load-more row: ${JSON.stringify(more)}`)
  assert.equal(more[0].inside, true, 'inside the table')
  assert.match(more[0].text, /Loading more…/)
  assert.equal(more[0].within, true, 'within the table\'s box, on screen')
  // Scrolled sideways to the far end, the words stay in the box.
  await scrollTable('end', 'end')
  await settle()
  assert.equal((await shownMore())[0].within, true, 'held in view while the table scrolls sideways')
  // The page in: its rows push the end away again; nothing more is asked for.
  await page.evaluate(() => window.finish())
  await settle()
  assert.equal(await requests(), 1, 'a page that fills the box asks for no other')
  const idle = await shownMore()
  assert.ok(idle.every(one => one.inside && !/Loading/.test(one.text) && !one.within), `idle, nothing in sight: ${JSON.stringify(idle)}`)
  await scrollTable('end')
  await settle()
  assert.equal(await requests(), 2, 'the next end asks for the last page')
  await page.evaluate(() => window.finish())
  await scrollTable('end')
  await settle()
  assert.equal(await requests(), 2, 'past the last page nothing is asked for')
  const tall = await page.evaluate(() => document.querySelector('.ik-data-table__more').getBoundingClientRect().height)
  assert.ok(tall <= 1, `past the last page the row takes no room: ${tall}`)
})

test('a failed page says so in the same last row, with Try again that asks again', { skip }, async () => {
  await show()
  await settle()
  await scrollTable('end')
  await settle()
  await page.evaluate(() => window.fail())
  await settle()
  assert.equal(await requests(), 1, 'a failed page is not asked for again by itself')
  const more = await shownMore()
  assert.equal(more.length, 1)
  assert.equal(more[0].inside, true, 'inside the table')
  assert.match(more[0].text, /Could not be loaded/)
  assert.match(more[0].text, /Try again/)
  await page.click('#table .ik-auto-load__button')
  await settle()
  assert.equal(await requests(), 2, 'Try again asks again')
})

test('a short table with more pages loads the next at once, to fill its box', { skip }, async () => {
  await show({ rows: 5 })
  await settle()
  assert.equal(await requests(), 1, 'five rows leave room: the next page is asked for')
})

test('a table in the page\'s scroll asks as the page nears its end, not before', { skip }, async () => {
  await show({ sticky: false })
  await settle()
  assert.equal(await requests(), 0, 'fifty rows past the window: nothing asked for')
  await page.evaluate(() => {
    const pane = document.querySelector('.ik-app__scroll')
    pane.scrollTop = pane.scrollHeight
  })
  await settle()
  assert.equal(await requests(), 1, 'the page scrolled to its end asks for the next page')
})

test('a table mounted hidden, then shown, asks for the next page as its end nears, not only at the very end', { skip }, async () => {
  await show({ hidden: true })
  await page.evaluate(() => { window.state.hidden = false })
  await settle()
  assert.equal(await requests(), 0, 'shown: nothing asked for yet')
  // 300px before the end: within the 600px look-ahead of the box's foot.
  await page.evaluate(() => {
    const table = document.querySelector('#table')
    table.scrollTop = table.scrollHeight - table.clientHeight - 300
  })
  await settle()
  assert.equal(await requests(), 1, 'the end within reach asks for the next page')
})

test('loadMore words the row and sets its look-ahead', { skip }, async () => {
  await show({ loadMore: { loadingLabel: 'Laden…', aheadPx: 0 } })
  await page.evaluate(() => {
    const table = document.querySelector('#table')
    table.scrollTop = table.scrollHeight - table.clientHeight - 300
  })
  await settle()
  assert.equal(await requests(), 0, 'no look-ahead: 300px before the end asks for nothing')
  await scrollTable('end')
  await settle()
  assert.equal(await requests(), 1)
  assert.match((await shownMore())[0].text, /Laden…/)
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// ui-kit#444 (2.74.0): steaminator's Live results opened an account's row
// onto the items its run sold, listed and skipped (naive `type: 'expand'`).
// A v2 DataTable with an `expand` slot draws a disclosure column: a button
// per row that opens (`expandable`), named "Details for <row>", with
// `aria-expanded` and, while open, `aria-controls` naming the detail row
// drawn right under it. The open rows are the table's own or the page's
// (`v-model:expanded`). The detail is held at the box's left, as wide as
// the box, so it stays in view on a phone while the row scrolls sideways;
// with a check column too, the record's first column holds beside both.
after(closeBrowser)

const settle = page => page.waitForTimeout(200)
const read = page => page.evaluate(() => {
  const rows = [...document.querySelectorAll('.ik-data-table tbody tr')]
  return rows.map((tr) => {
    const button = tr.querySelector('.ik-data-table__disclose')
    return tr.classList.contains('ik-data-table__detail')
      ? { detail: tr.id, items: [...tr.querySelectorAll('li')].map(li => li.textContent) }
      : { name: tr.querySelector('.ik-data-table__lead')?.textContent.trim(), button: button ? { label: button.getAttribute('aria-label'), expanded: button.getAttribute('aria-expanded'), controls: button.getAttribute('aria-controls') } : null }
  })
})

test('a disclosure per row that opens: closed at first; a press opens its detail right under it, named and controlled; again closes it', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs')
  await settle(page)
  assert.deepEqual(await read(page), [
    { name: 'trader_01', button: { label: 'Details for trader_01', expanded: 'false', controls: null } },
    { name: 'trader_02', button: null },
    { name: 'trader_03', button: { label: 'Details for trader_03', expanded: 'false', controls: null } },
  ])
  await page.getByRole('button', { name: 'Details for trader_01' }).click()
  await settle(page)
  const open = await read(page)
  assert.equal(open.length, 4)
  assert.equal(open[0].button.expanded, 'true')
  assert.deepEqual(open[1], { detail: open[0].button.controls, items: ['AK-47 | Redline', 'Glock-18 | Fade', 'AWP | Asiimov'] })
  assert.ok(open[1].detail, 'the detail row has the id the button controls')
  assert.deepEqual((await page.evaluate(() => JSON.parse(JSON.stringify(window.state.told)))), [['a']], 'the page is told')
  // From the keyboard: Enter on the third row's button opens it too.
  await page.getByRole('button', { name: 'Details for trader_03' }).focus()
  await page.keyboard.press('Enter')
  await settle(page)
  assert.deepEqual((await read(page)).map(row => row.detail ? row.items.length : row.name), ['trader_01', 3, 'trader_02', 'trader_03', 1])
  await page.getByRole('button', { name: 'Details for trader_01' }).click()
  await settle(page)
  assert.deepEqual((await read(page)).map(row => row.detail ? row.items.length : row.name), ['trader_01', 'trader_02', 'trader_03', 1])
  await page.close()
})

test('v-model:expanded: the page\'s keys open the rows; a press asks the page', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs')
  await page.evaluate(() => { Object.assign(window.state, { controlled: true, open: ['c'] }) })
  await settle(page)
  let rows = await read(page)
  assert.deepEqual(rows.map(row => row.detail ? 'detail' : row.name), ['trader_01', 'trader_02', 'trader_03', 'detail'])
  assert.equal(rows[2].button.expanded, 'true')
  await page.getByRole('button', { name: 'Details for trader_01' }).click()
  await settle(page)
  assert.deepEqual(await page.evaluate(() => [...window.state.open]), ['c', 'a'])
  rows = await read(page)
  assert.deepEqual(rows.map(row => row.detail ? 'detail' : row.name), ['trader_01', 'detail', 'trader_02', 'trader_03', 'detail'])
  await page.evaluate(() => { window.state.open = [] })
  await settle(page)
  assert.equal((await read(page)).length, 3, 'the page closes them')
  await page.close()
})

test('on a phone the open detail stays in view, as wide as the box, while the row scrolls sideways; the first column holds beside the check and disclosure columns', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs', { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })
  await page.evaluate(() => { Object.assign(window.state, { width: 358, wide: true, select: true }) })
  await settle(page)
  await page.getByRole('button', { name: 'Details for trader_01' }).click()
  await settle(page)
  const at = () => page.evaluate(() => {
    const region = document.querySelector('.ik-data-table')
    const box = region.getBoundingClientRect()
    const detail = document.querySelector('.ik-data-table__detail-box').getBoundingClientRect()
    const lead = document.querySelector('tbody .ik-data-table__lead').getBoundingClientRect()
    const leading = [...document.querySelectorAll('tbody tr:first-child .ik-data-table__check')].map(cell => cell.getBoundingClientRect())
    return {
      scrolls: region.scrollWidth > region.clientWidth + 1,
      inner: region.clientWidth, regionLeft: box.left + region.clientLeft,
      detailLeft: detail.left, detailWidth: detail.width,
      leadLeft: lead.left, leadingRight: leading.length === 2 ? leading[1].right : null, leadingLefts: leading.map(cell => cell.left),
    }
  })
  let now = await at()
  assert.equal(now.scrolls, true, 'the wide row scrolls sideways')
  assert.ok(Math.abs(now.detailWidth - now.inner) <= 1, `the detail as wide as the box: ${JSON.stringify(now)}`)
  await page.evaluate(() => { document.querySelector('.ik-data-table').scrollLeft = 200 })
  await settle(page)
  now = await at()
  assert.ok(Math.abs(now.detailLeft - now.regionLeft) <= 1, `the detail held at the box's left: ${JSON.stringify(now)}`)
  assert.ok(Math.abs(now.leadingLefts[0] - now.regionLeft) <= 1, 'the check column held at the left')
  assert.ok(Math.abs(now.leadingLefts[1] - (now.leadingLefts[0] + 36)) <= 1, 'the disclosure column beside it')
  assert.ok(now.leadLeft >= now.leadingRight - 1, `the first column beside both, not under them: ${JSON.stringify(now)}`)
  await page.close()
})

// Rei r1 on #447: the detail's content starts under the record's first
// column's text, however many leading columns there are.
test('the detail starts under the first column\'s text, with the disclosure column alone or beside a check column', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs')
  await page.getByRole('button', { name: 'Details for trader_01' }).click()
  for (const select of [false, true]) {
    await page.evaluate(s => { window.state.select = s }, select)
    await settle(page)
    const at = await page.evaluate(() => {
      const box = document.querySelector('.ik-data-table__detail-box')
      const lead = document.querySelector('tbody .ik-data-table__lead')
      const left = (element) => element.getBoundingClientRect().left + parseFloat(getComputedStyle(element).paddingLeft)
      return { detail: left(box), lead: left(lead) }
    })
    assert.ok(Math.abs(at.detail - at.lead) <= 1, `select ${select}: ${JSON.stringify(at)}`)
  }
  await page.close()
})

test('the disclosure column\'s header is named for a screen reader; the names can be the page\'s', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs')
  await settle(page)
  const header = () => page.evaluate(() => document.querySelector('th.ik-data-table__expand').textContent.trim())
  assert.equal(await header(), 'Details')
  await page.evaluate(() => { window.state.custom = true })
  await settle(page)
  assert.equal(await header(), 'Items')
  assert.equal(await page.getByRole('button', { name: 'Items of trader_01' }).count(), 1)
  await page.close()
})

test('reduced motion: the chevron turns without a transition', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs', { reducedMotion: 'reduce' })
  await settle(page)
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.ik-data-table__disclose svg')).transitionDuration), '0s')
  await page.close()
})

test('without a rowKey the table\'s own open rows close when the rows change (a re-sort)', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs')
  await page.evaluate(() => { window.state.keyless = true })
  await settle(page)
  await page.getByRole('button', { name: 'Details for trader_01' }).click()
  await settle(page)
  assert.equal((await read(page)).length, 4)
  await page.evaluate(() => { window.state.order = 'desc' })
  await settle(page)
  const rows = await read(page)
  assert.deepEqual(rows.map(row => row.detail ? 'detail' : row.name), ['trader_03', 'trader_02', 'trader_01'], 'nothing opened that the user did not open')
  await page.close()
})

test('without a rowKey an open row stays open while the next page is appended', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-expand-page.mjs')
  await page.evaluate(() => { window.state.keyless = true })
  await settle(page)
  await page.getByRole('button', { name: 'Details for trader_01' }).click()
  await settle(page)
  await page.evaluate(() => { window.state.more = true })
  await settle(page)
  assert.deepEqual((await read(page)).map(row => row.detail ? 'detail' : row.name), ['trader_01', 'detail', 'trader_02', 'trader_03', 'trader_04'])
  await page.close()
})

test('without an expand slot the table draws no disclosure column', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-fill-page.mjs')
  await settle(page)
  assert.equal(await page.evaluate(() => document.querySelectorAll('.ik-data-table__expand, .ik-data-table__disclose').length), 0)
  await page.close()
})

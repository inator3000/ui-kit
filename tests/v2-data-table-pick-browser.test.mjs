import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// A DataTable can be a reorderable list and a selectable one. Its rows take
// `rowAttrs` (useReorder's item), so a move in a Table view is told as
// "position N of M", not "position N" alone (thinginator's Lists Table view).
// `selection` puts a checkbox column first: each named for its row, a
// Shift-click the run since the last, the header's picking all that can be
// picked (indeterminate while some are); the checks and the name column
// stay at the left edge while the table scrolls sideways.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-data-table-pick-page.mjs')
})
after(closeBrowser)

test('a move in a reorderable table is told with the count of its rows', { skip }, async () => {
  await page.evaluate(() => window.state.reorder.move(0, 2))
  const told = await until(page, () => document.querySelector('.ik-reorder-status')?.textContent ?? '', 'Lamp moved to position 3 of 4')
  assert.equal(told, 'Lamp moved to position 3 of 4')
  const names = await page.$$eval('#table tbody tr td.ik-data-table__lead', tds => tds.map(td => td.textContent.trim()))
  assert.deepEqual(names, ['Desk', 'Chair', 'Lamp', 'Shelf'])
  await page.evaluate(() => window.state.reorder.move(2, 0))
})

test('the check column picks a row, a Shift-click the run, the header all that can be', { skip }, async () => {
  const boxes = page.locator('#table tbody .ik-data-table__check input')
  assert.equal(await boxes.count(), 4)
  assert.equal(await boxes.nth(0).getAttribute('aria-label'), 'Select Lamp')
  assert.equal(await boxes.nth(3).isDisabled(), true, 'a row that cannot be picked')
  const labels = page.locator('#table tbody .ik-data-table__check .ik-check')
  await labels.nth(0).click()
  await labels.nth(2).click({ modifiers: ['Shift'] })
  assert.deepEqual(await page.evaluate(() => window.state.picked.value), ['t0', 't1', 't2'])
  const head = page.locator('#table thead .ik-data-table__check input')
  const headBox = page.locator('#table thead .ik-data-table__check .ik-check')
  assert.equal(await head.getAttribute('aria-label'), 'Select all')
  assert.equal(await head.isChecked(), true, 'all that can be picked are')
  await labels.nth(1).click()
  assert.equal(await head.evaluate(el => el.indeterminate), true, 'some are')
  await headBox.click()
  assert.deepEqual(await page.evaluate(() => window.state.picked.value), ['t0', 't1', 't2'])
  await headBox.click()
  assert.deepEqual(await page.evaluate(() => window.state.picked.value), [])
})

test('the checks and the name stay at the left edge while the table scrolls', { skip }, async () => {
  const row = page.locator('#table tbody tr').first()
  const check = await row.locator('td').nth(0).boundingBox()
  const name = await row.locator('td').nth(1).boundingBox()
  assert.ok(name.x >= check.x + check.width - 1, 'the name beside the check, not under it')
  await page.locator('#table').evaluate(el => { el.scrollLeft = 300 })
  await page.waitForTimeout(50)
  const checkAfter = await row.locator('td').nth(0).boundingBox()
  const nameAfter = await row.locator('td').nth(1).boundingBox()
  assert.equal(Math.round(checkAfter.x), Math.round(check.x))
  assert.equal(Math.round(nameAfter.x), Math.round(name.x))
  const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('td')?.cellIndex, { x: nameAfter.x + nameAfter.width - 4, y: nameAfter.y + nameAfter.height / 2 })
  assert.equal(hit, 1, 'the name cell is on top of what scrolled under it')
})

test('a wider check column (--ik-data-table-check-width) keeps the name beside it while the table scrolls', { skip }, async () => {
  await page.locator('#table').evaluate(el => { el.style.setProperty('--ik-data-table-check-width', '56px'); el.scrollLeft = 300 })
  await page.waitForTimeout(50)
  const row = page.locator('#table tbody tr').first()
  const check = await row.locator('td').nth(0).boundingBox()
  const name = await row.locator('td').nth(1).boundingBox()
  await page.locator('#table').evaluate(el => { el.style.removeProperty('--ik-data-table-check-width'); el.scrollLeft = 0 })
  assert.ok(Math.round(check.width) >= 55, `the check column took the width: ${check.width}`)
  assert.ok(name.x >= check.x + check.width - 1, `the name beside the check, not under it: ${name.x} < ${check.x + check.width}`)
})

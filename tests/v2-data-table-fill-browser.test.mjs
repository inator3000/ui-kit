import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// ui-kit#434: a phone's list of a name, a chip and a row menu (mailinator's
// Domains, Providers, Services, Proxies) must fit its card. A DataTable wider
// than its box scrolls sideways, so a long name pushed the row menu past
// the card's edge. A `fill` column gives way: it takes what the others
// leave, its cell ends in "…" on one line, whole in its tooltip, and the
// table no longer scrolls sideways.
after(closeBrowser)

const read = page => page.evaluate(() => {
  const card = document.querySelector('#card').getBoundingClientRect()
  const region = document.querySelector('.ik-data-table')
  // The row menus' triggers: the buttons drawn in the rows (a menu's items are in a closed popover).
  const menus = [...document.querySelectorAll('.ik-data-table tbody button')].filter(button => button.getBoundingClientRect().width > 0)
  const name = document.querySelector('.ik-data-table tbody tr .ik-data-table__fill')
  return {
    menuRights: menus.map(button => button.getBoundingClientRect().right),
    cardRight: card.right,
    scrolls: region.scrollWidth > region.clientWidth + 1,
    cut: name ? name.scrollWidth > name.clientWidth : null,
    nameText: name?.textContent.trim() ?? null,
  }
})

test('fill: the long name ends in "…", the row menus stay inside the card, nothing scrolls sideways', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-fill-page.mjs', { viewport: { width: 390, height: 800 } })
  await page.waitForTimeout(200)
  const r = await read(page)
  assert.equal(r.nameText, 'Rambler with a very long provider name')
  assert.equal(r.cut, true, 'cut with an ellipsis')
  assert.equal(r.scrolls, false, 'no sideways scroll')
  assert.ok(r.menuRights.length === 2 && r.menuRights.every(right => right <= r.cardRight + 0.5), `menus end at ${r.menuRights} in a card ending at ${r.cardRight}`)
  // The whole name is its tooltip once the pointer is on it.
  await page.hover('.ik-data-table tbody tr .ik-data-table__fill')
  assert.equal(await page.getAttribute('.ik-data-table tbody tr .ik-data-table__fill', 'title'), 'Rambler with a very long provider name')
  // A short name is not cut and has no tooltip of its own.
  const short = page.locator('.ik-data-table tbody tr:nth-child(2) .ik-data-table__fill')
  await short.hover()
  assert.equal(await short.getAttribute('title'), null)
  await page.close()
})

test('wide enough, a fill column shows the whole name; the other columns keep their content width', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-fill-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => { window.state.width = 900 })
  await page.waitForTimeout(200)
  const r = await read(page)
  assert.equal(r.cut, false)
  assert.equal(r.scrolls, false)
  await page.close()
})

test('without fill the same table scrolls sideways (the table keeps its width)', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-fill-page.mjs', { viewport: { width: 390, height: 800 } })
  await page.evaluate(() => { window.state.fill = false })
  await page.waitForTimeout(200)
  const r = await read(page)
  assert.equal(r.scrolls, true)
  await page.close()
})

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
    nameWidth: name ? name.getBoundingClientRect().width : null,
    // The Type column: its cell's content box and the chip in it.
    typeSpare: (() => {
      const chip = document.querySelector('.ik-data-table tbody tr .ik-chip')
      const cell = chip?.closest('td')
      if (!cell) return null
      const style = getComputedStyle(cell)
      const inner = cell.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return inner - chip.getBoundingClientRect().width
    })(),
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
  // The spare width went to the fill column: the Type cell is as wide as its chip.
  assert.ok(r.typeSpare !== null && Math.abs(r.typeSpare) <= 1, `Type cell has ${r.typeSpare}px beside its chip`)
  await page.close()
})

// Rei r1 on #438: with the other columns alone wider than the box the table
// must scroll anyway, and the fill column collapsed to its padding, so the
// row lost its name. It keeps a floor: its `minWidth`, else min(8rem, 40vw).
test('other columns wider than the box: the table scrolls and the fill column keeps its floor', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-fill-page.mjs', { viewport: { width: 390, height: 800 } })
  await page.evaluate(() => { window.state.note = true })
  await page.waitForTimeout(200)
  let r = await read(page)
  assert.equal(r.scrolls, true, 'a wider row than the box still scrolls')
  assert.ok(r.nameWidth >= 127, `the name keeps the default floor (8rem at 390px), got ${r.nameWidth}px`)
  assert.equal(r.cut, true)
  await page.evaluate(() => { window.state.minWidth = '10rem' })
  await page.waitForTimeout(200)
  r = await read(page)
  assert.ok(r.nameWidth >= 159, `the name keeps its minWidth (10rem), got ${r.nameWidth}px`)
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

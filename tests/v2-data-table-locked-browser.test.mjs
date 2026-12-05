import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// ui-kit#431: while a bulk action over the picked rows runs, the check
// column is locked (the root's `selectionColumn` `disabled: () => busy`):
// every box drawn disabled and deaf, the rows still picked and counted, and
// the header box and the bar still say "all picked" (Clear, not Select all).
// `canPick` could not do it: it empties `pickable`, so the header read
// "some" and the bar offered Select all with every row picked.
after(closeBrowser)

const read = page => page.evaluate(() => {
  const boxes = [...document.querySelectorAll('.ik-data-table input[type="checkbox"]')]
  const bar = document.querySelector('.ik-selection-bar')
  return {
    header: { checked: boxes[0].checked, some: boxes[0].indeterminate, disabled: boxes[0].disabled },
    rows: boxes.slice(1).map(box => ({ checked: box.checked, disabled: box.disabled })),
    count: window.state.sel.count.value,
    allPicked: window.state.sel.allPicked.value,
    bar: !!bar,
  }
})

test('locked: every box disabled and deaf, the picks kept, the header still all, the bar still Clear', { skip }, async () => {
  const page = await openPage('../fixtures/v2-data-table-locked-page.mjs')
  const click = selector => page.evaluate(sel => document.querySelector(sel).click(), selector)
  await click('.ik-data-table thead input[type="checkbox"]')
  await page.waitForTimeout(100)
  const before = await read(page)
  assert.equal(before.count, 3)
  assert.equal(before.header.checked, true)
  await page.evaluate(() => { window.state.busy.value = true })
  await page.waitForTimeout(100)
  const locked = await read(page)
  assert.deepEqual(locked.header, { checked: true, some: false, disabled: true }, 'the header still says all, drawn disabled')
  assert.deepEqual(locked.rows, [{ checked: true, disabled: true }, { checked: true, disabled: true }, { checked: true, disabled: true }])
  assert.equal(locked.count, 3, 'still counted')
  assert.equal(locked.allPicked, true, 'the bar is told all are picked: it offers Clear, not Select all')
  assert.equal(locked.bar, true, 'the bar stays')
  // Nothing picks or lets go while it runs, from the page or a script.
  await click('.ik-data-table tbody input[type="checkbox"]')
  await page.evaluate(() => { window.state.sel.pickAll(false); window.state.sel.pick({ id: 't1' }, false) })
  await page.waitForTimeout(100)
  assert.equal((await read(page)).count, 3, 'nothing let go')
  // Unlocked, the boxes answer again.
  await page.evaluate(() => { window.state.busy.value = false })
  await page.waitForTimeout(100)
  await click('.ik-data-table tbody input[type="checkbox"]')
  await page.waitForTimeout(100)
  const after = await read(page)
  assert.equal(after.count, 2)
  assert.deepEqual(after.header, { checked: false, some: true, disabled: false })
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A row's ⋮ in a table (a list that is not made of `Row`s) is there but
// quiet, as a Row's actions are: `ik-row-action` keeps it muted at rest and
// at full strength while the pointer is on its row, while a keyboard is in
// the row, while its menu is open and while the row is expanded; with no
// pointer to hover with (a touch screen), stronger than at rest so it is
// found, without taking a tap to show. Its box never moves.
after(closeBrowser)

const look = (page, id) => page.evaluate((id) => {
  const action = document.querySelector(`#${id} .ik-row-action`)
  const r = action.getBoundingClientRect()
  return { opacity: Number(getComputedStyle(action).opacity), box: [r.left, r.top, r.width, r.height].map(Math.round).join() }
}, id)

test('a table row\'s ⋮ is muted at rest and at full strength under the pointer, with the keyboard in the row and while its menu is open', { skip }, async () => {
  const page = await openPage('../fixtures/v2-row-action-page.mjs')
  await page.mouse.move(1000, 600)
  await page.waitForTimeout(250)
  const rest = await look(page, 'one')
  assert.ok(rest.opacity > 0.3 && rest.opacity < 0.6, `muted at rest, not hidden: ${rest.opacity}`)
  await page.hover('#one td')
  await page.waitForTimeout(250)
  const hovered = await look(page, 'one')
  assert.equal(hovered.opacity, 1, 'full under the pointer on its row')
  assert.equal(hovered.box, rest.box, 'nothing moves')
  await page.mouse.move(1000, 600)
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press('Tab')
  await page.waitForTimeout(250)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'one', 'the keyboard on the row')
  assert.equal((await look(page, 'one')).opacity, 1, 'full with the keyboard in the row')
  await page.click('#elsewhere')
  await page.click('#one .ik-row-action button')
  await page.mouse.move(1000, 600)
  await page.waitForTimeout(250)
  assert.equal(await page.locator('[role="menu"]').count() > 0, true, 'the menu is open')
  assert.equal((await look(page, 'one')).opacity, 1, 'full while its menu is open')
  await page.keyboard.press('Escape')
  await page.click('#elsewhere')
  await page.waitForTimeout(250)
  assert.ok((await look(page, 'one')).opacity < 0.6, 'muted again')
  await page.close()
})

test('the ⋮ of an expanded row is at full strength', { skip }, async () => {
  const page = await openPage('../fixtures/v2-row-action-page.mjs')
  await page.mouse.move(1000, 600)
  await page.waitForTimeout(250)
  assert.equal((await look(page, 'two')).opacity, 1)
  await page.close()
})

test('with no pointer to hover with, a row\'s ⋮ is stronger than at rest, short of full', { skip }, async () => {
  const page = await openPage('../fixtures/v2-row-action-page.mjs', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } })
  assert.equal(await page.evaluate(() => matchMedia('(hover: none)').matches), true)
  const seen = await look(page, 'one')
  assert.ok(seen.opacity >= 0.6 && seen.opacity < 1, `findable on a touch screen: ${seen.opacity}`)
  await page.close()
})

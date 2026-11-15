import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The multiselect bar is a surface of its own, not part of the page
// (Misaka 17/19): raised, framed, shadowed, inset from its column and
// narrower than the card under it; fixed 16px above the window's bottom
// however short the list (it does not ride up to the last row) or long
// (it stays there while the page scrolls, and leaves room for the last
// rows); on a phone 8px from the screen's edges. It says the count and
// "N loaded of M", and Select all / Clear and Done answer.
after(closeBrowser)

const boxes = page => page.evaluate(() => {
  const r = el => el.getBoundingClientRect().toJSON()
  const bar = document.querySelector('.ik-selection-bar')
  const s = getComputedStyle(bar)
  return { bar: r(bar), card: r(document.querySelector('#card')), column: r(document.querySelector('#column')), view: { w: document.documentElement.clientWidth, h: window.innerHeight }, shadow: s.boxShadow, radius: s.borderTopLeftRadius, position: s.position, background: s.backgroundColor, page: getComputedStyle(document.body).backgroundColor }
})

test('on a desktop the bar is its own surface at the window bottom, inset in its column, with a short list', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForTimeout(300)
  const b = await boxes(page)
  assert.equal(b.position, 'fixed')
  assert.ok(Math.abs(b.view.h - (b.bar.y + b.bar.height) - 16) <= 1, `16px above the bottom, not under the 2 rows: ${b.bar.y + b.bar.height}`)
  assert.ok(b.bar.y > b.card.y + b.card.height + 200, 'far below the short list')
  assert.notEqual(b.shadow, 'none', 'a shadow sets it apart')
  assert.equal(b.radius, '14px')
  assert.ok(b.bar.x >= b.column.x + 24 - 1 && b.bar.x + b.bar.width <= b.column.x + b.column.width - 24 + 1, 'inset from the column, the sidebar left alone')
  assert.ok(b.bar.width < b.card.width - 40, `narrower than the card: ${b.bar.width} vs ${b.card.width}`)
  assert.ok(Math.abs((b.bar.x + b.bar.width / 2) - (b.column.x + b.column.width / 2)) <= 1, 'centred in the column')
  // A column narrower than the bar's 760px plus its insets: 24px in from each
  // edge of the column's content (the card spans it).
  await page.setViewportSize({ width: 1000, height: 800 })
  await page.waitForTimeout(200)
  const n = await boxes(page)
  assert.ok(Math.abs(n.bar.x - (n.card.x + 24)) <= 1 && Math.abs(n.card.x + n.card.width - 24 - (n.bar.x + n.bar.width)) <= 1, `24px in from a narrow column: ${n.bar.x - n.card.x}`)
  await page.close()
})

test('a long list scrolls under it; it stays at the bottom and the last row can scroll out from under it', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => { window.state.rows = 60 })
  await page.waitForTimeout(200)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(200)
  const b = await boxes(page)
  assert.ok(Math.abs(b.view.h - (b.bar.y + b.bar.height) - 16) <= 1, 'still 16px above the bottom')
  const last = await page.evaluate(() => [...document.querySelectorAll('.row')].at(-1).getBoundingClientRect().bottom)
  assert.ok(last <= b.bar.y, `the last row clears the bar: ${last} <= ${b.bar.y}`)
  await page.close()
})

test('on a phone it keeps 8px from the screen edges and the window bottom', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.evaluate(() => { document.querySelector('#sidebar').style.display = 'none' })
  await page.waitForTimeout(300)
  const b = await boxes(page)
  assert.ok(Math.abs(b.bar.x - 8) <= 1 && Math.abs(b.view.w - (b.bar.x + b.bar.width) - 8) <= 1, `8px margins: ${b.bar.x}, ${b.bar.width}`)
  assert.ok(Math.abs(b.view.h - (b.bar.y + b.bar.height) - 16) <= 1)
  const actions = await page.$$eval('.ik-selection-bar__actions > .ik-button', els => els.map(el => el.getBoundingClientRect().width))
  assert.equal(Math.round(actions[0]), Math.round(actions[1]), 'the actions in equal columns')
  await page.close()
})

test('on a phone the floating PageAction steps aside while the bar stands, and comes back after', { skip }, async () => {
  // Both are fixed to the bottom edge; the bar would cover the button and
  // leave its lower edge tappable under it (Rei #253).
  const page = await openPage('../fixtures/v2-selection-bar-shell-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  const fab = () => page.locator('.ik-page-action--floating').count()
  // The shell's 96px of room for the button goes with it; the bar keeps its own.
  const fabRoom = () => page.locator('main.ik-page.ik-page--floating-action').count()
  await page.waitForSelector('.ik-page-action--floating')
  assert.equal(await fabRoom(), 1, 'the shell keeps room for the floating button')
  await page.evaluate(() => { window.state.selecting = true })
  await page.waitForSelector('.ik-selection-bar')
  assert.equal(await fab(), 0, 'the floating button is gone while selecting')
  assert.equal(await fabRoom(), 0, 'no room is kept for a button that is gone')
  await page.evaluate(() => { window.state.selecting = false })
  await page.waitForSelector('.ik-page-action--floating')
  assert.equal(await page.locator('.ik-selection-bar').count(), 0)
  assert.equal(await fabRoom(), 1, 'the room comes back with the button')
  await page.close()
})

test('on a desktop the PageAction stays in its header while the bar stands', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-shell-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => { window.state.selecting = true })
  await page.waitForSelector('.ik-selection-bar')
  assert.equal(await page.locator('.ik-page-action:not(.ik-page-action--floating)').count(), 1)
  await page.close()
})

test('it says the count and what all reaches, and its buttons answer', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs')
  await page.evaluate(() => { Object.assign(window.state, { count: 8, loadedOf: '8 loaded of 214' }) })
  await page.waitForTimeout(100)
  const bar = page.locator('[role="toolbar"][aria-label="Selected things"]')
  assert.equal(await bar.locator('.ik-selection-bar__count strong').textContent(), '8 selected')
  assert.equal(await bar.locator('.ik-selection-bar__scope').textContent(), '8 loaded of 214')
  await bar.getByRole('button', { name: 'Select all loaded' }).click()
  await page.evaluate(() => { window.state.all = true })
  await bar.getByRole('button', { name: 'Clear' }).click()
  await bar.getByRole('button', { name: 'Done' }).click()
  assert.deepEqual(await page.evaluate(() => [window.state.picks, window.state.done]), [[true, false], 1])
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// ui-kit#223: a page whose rows scroll in a pane of their own (netruninator's
// Live CT stream) never scrolls the page, so a phone's PageAction never
// folds and its labelled pill covers the rows. `compact` folds it to its
// icon from the start (the root's `floatingCompact`), named by its label;
// the desktop's button keeps the label.
after(closeBrowser)

const PHONE = { viewport: { width: 390, height: 800 }, hasTouch: true }

const read = page => page.evaluate(() => {
  const button = document.querySelector('.ik-page-action')
  const box = button.getBoundingClientRect()
  const label = button.querySelector('.ik-button__label')
  return {
    floating: button.classList.contains('ik-page-action--floating'),
    width: box.width,
    height: box.height,
    labelWidth: label ? label.getBoundingClientRect().width : 0,
    name: button.getAttribute('aria-label'),
    title: button.getAttribute('title'),
  }
})

test('compact on a phone: a 42px icon square from the start, named and titled by its label, clicks reach the page', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-action-compact-page.mjs', PHONE)
  await page.waitForTimeout(300)
  const first = await read(page)
  assert.equal(first.floating, true)
  assert.ok(Math.abs(first.width - 42) <= 1 && Math.abs(first.height - 42) <= 1, `a 42px square: ${first.width}x${first.height}`)
  assert.equal(first.labelWidth, 0, 'no label drawn')
  assert.equal(first.name, 'Start a new stream')
  assert.equal(first.title, 'Start a new stream')
  // Scrolling the pane, not the page, changes nothing.
  await page.evaluate(() => { document.querySelector('#pane').scrollTop = 2000 })
  await page.waitForTimeout(300)
  assert.ok(Math.abs((await read(page)).width - 42) <= 1, 'still folded')
  await page.click('.ik-page-action')
  assert.equal(await page.evaluate(() => window.state.clicks), 1)
  await page.close()
})

test('without compact the phone button keeps its label while only the pane scrolls; compact without an icon keeps it too', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-action-compact-page.mjs', PHONE)
  await page.evaluate(() => { window.state.compact = false })
  await page.evaluate(() => { document.querySelector('#pane').scrollTop = 2000 })
  await page.waitForTimeout(300)
  const pill = await read(page)
  assert.ok(pill.width > 100 && pill.labelWidth > 50, `labelled: ${pill.width}`)
  await page.evaluate(() => { window.state.compact = true; window.state.icon = false })
  await page.waitForTimeout(300)
  const bare = await read(page)
  assert.ok(bare.labelWidth > 50, 'an icon-less action cannot fold: its label stays')
  await page.close()
})

test('compact on a desktop: the labelled primary button in the header row', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-action-compact-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForTimeout(200)
  const desk = await read(page)
  assert.equal(desk.floating, false)
  assert.ok(desk.labelWidth > 50, 'the label is drawn')
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// A browser erases a search field on Escape and leaves the dialog around it
// open: the next Escape then closed a form that had nothing left to lose,
// without a question, and what was typed was gone.
after(closeBrowser)

const entry = '../fixtures/form-access-page.mjs'
const question = page => page.evaluate(() => [...document.querySelectorAll('dialog.ik-confirm')].some(one => one.open))
const state = page => page.evaluate(() => ({ open: window.state.open, search: window.state.search }))

async function openForm(t, guarded = true) {
  const page = await openPage(entry)
  t.after(() => page.close())
  await page.evaluate((value) => { window.state.guarded = value }, guarded)
  await page.click('#open')
  await settled(page, 300)
  await page.click('#dialog-search')
  return page
}

test('Escape in a search field of an edited form asks, and what was typed stays', { skip }, async (t) => {
  const page = await openForm(t)
  await page.keyboard.type('tag:lab price>100')
  await page.keyboard.press('Escape')
  await settled(page, 300)
  assert.deepEqual(await state(page), { open: true, search: 'tag:lab price>100' })
  assert.equal(await question(page), true, 'asks')

  // Another Escape is for the question: the form stays, its search in hand.
  await page.keyboard.press('Escape')
  await settled(page, 300)
  assert.deepEqual(await state(page), { open: true, search: 'tag:lab price>100' })
  assert.equal(await question(page), false)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'dialog-search')
})

test('with nothing unsaved one Escape closes the dialog', { skip }, async (t) => {
  const page = await openForm(t, false)
  await page.keyboard.type('cab')
  await page.keyboard.press('Escape')
  await settled(page, 300)
  assert.equal((await state(page)).open, false)
})

test('outside a dialog Escape still clears a search field', { skip }, async (t) => {
  const page = await openPage(entry)
  t.after(() => page.close())
  await page.click('#page-search')
  await page.keyboard.type('cable')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(() => window.state.page), '')
  assert.equal(await page.inputValue('#page-search'), '')
})

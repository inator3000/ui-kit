import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// ui-kit#442 (2.75.0): moneyinator's Merchant is free text with suggestions
// (naive NAutoComplete): whatever is typed is the value; the owner searches
// as it changes and its suggestions list under the field; picking one puts
// it in the field and says `select`. A v2 ComboBox only picks or creates,
// so the transaction dialog could not become a v2 Modal while it stayed.
after(closeBrowser)

const settle = (page, ms = 150) => page.waitForTimeout(ms)
const state = page => page.evaluate(() => JSON.parse(JSON.stringify(window.state)))
const listed = page => page.evaluate(() => {
  const input = document.querySelector('.ik-autocomplete input')
  const list = document.getElementById(input.getAttribute('aria-controls'))
  return {
    open: list.matches(':popover-open'),
    expanded: input.getAttribute('aria-expanded'),
    options: [...list.querySelectorAll('[role="option"]')].map(option => option.textContent.trim()),
    active: input.getAttribute('aria-activedescendant') ? document.getElementById(input.getAttribute('aria-activedescendant'))?.textContent.trim() : null,
  }
})

test('named by its Field; typing is the value and asks for suggestions; they list under it', { skip }, async () => {
  const page = await openPage('../fixtures/v2-autocomplete-page.mjs')
  const input = page.getByRole('combobox', { name: 'Merchant' })
  await input.click()
  await page.keyboard.type('si')
  await settle(page)
  const now = await state(page)
  assert.equal(now.text, 'si', 'the typed text is the value')
  assert.deepEqual(now.searches, ['s', 'si'])
  assert.deepEqual(await listed(page), { open: true, expanded: 'true', options: ['Silpo', 'Sil Market'], active: null })
  await page.close()
})

test('the arrows light a suggestion, Enter picks it (no form submit): its value in the field, select said, the list shut', { skip }, async () => {
  const page = await openPage('../fixtures/v2-autocomplete-page.mjs')
  await page.getByRole('combobox', { name: 'Merchant' }).click()
  await page.keyboard.type('si')
  await settle(page)
  await page.keyboard.press('ArrowDown')
  assert.equal((await listed(page)).active, 'Silpo')
  await page.keyboard.press('ArrowDown')
  assert.equal((await listed(page)).active, 'Sil Market')
  await page.keyboard.press('Enter')
  await settle(page)
  const now = await state(page)
  assert.equal(now.text, 'Sil Market')
  assert.deepEqual(now.selects, [['Sil Market', 'Sil Market']])
  assert.equal(now.submits, 0, 'Enter on a suggestion is the pick, not the form')
  assert.equal((await listed(page)).open, false)
  // With nothing lit Enter is the form's again.
  await page.keyboard.press('Enter')
  assert.equal((await state(page)).submits, 1)
  await page.close()
})

test('text with no suggestion stays as typed; leaving the field shuts the list and keeps it; a press outside shuts it', { skip }, async () => {
  const page = await openPage('../fixtures/v2-autocomplete-page.mjs')
  await page.getByRole('combobox', { name: 'Merchant' }).click()
  await page.keyboard.type('Corner shop')
  await settle(page)
  assert.equal((await listed(page)).open, false, 'nothing to suggest: no list')
  await page.click('#outside')
  assert.equal((await state(page)).text, 'Corner shop')
  await page.getByRole('combobox', { name: 'Merchant' }).fill('')
  await page.getByRole('combobox', { name: 'Merchant' }).click()
  await page.keyboard.type('a')
  await settle(page)
  assert.equal((await listed(page)).open, true)
  await page.mouse.click(300, 400)
  await settle(page, 50)
  assert.equal((await listed(page)).open, false, 'a press outside')
  await page.close()
})

test('in a v2 Modal: the list opens over it and takes a press; Escape shuts the list, not the dialog', { skip }, async () => {
  const page = await openPage('../fixtures/v2-autocomplete-page.mjs')
  await page.evaluate(() => { window.state.modal = true })
  await settle(page, 400)
  const input = page.getByRole('dialog', { name: 'New transaction' }).getByRole('combobox', { name: 'Merchant' })
  await input.click()
  await page.keyboard.type('au')
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page, 50)
  assert.equal((await state(page)).modal, true, 'the dialog stays')
  assert.equal(await page.evaluate(() => document.querySelector('dialog[open] .ik-autocomplete__list').matches(':popover-open')), false)
  await page.keyboard.press('ArrowDown')
  await settle(page, 50)
  await page.getByRole('option', { name: 'Auchan' }).click()
  await settle(page)
  const now = await state(page)
  assert.equal(now.text, 'Auchan')
  assert.deepEqual(now.selects, [['Auchan', 'Auchan']])
  assert.equal(now.modal, true)
  await page.keyboard.press('Escape')
  await settle(page, 400)
  assert.equal((await state(page)).modal, false, 'with the list shut, Escape is the dialog\'s')
  await page.close()
})

test('loading: aria-busy and a turning mark; clearable: an × back to empty', { skip }, async () => {
  const page = await openPage('../fixtures/v2-autocomplete-page.mjs')
  const input = page.getByRole('combobox', { name: 'Merchant' })
  // The search is out until the test answers it, however slow the machine.
  await page.evaluate(() => { window.state.held = true })
  await input.click()
  await page.keyboard.type('n')
  assert.equal(await input.getAttribute('aria-busy'), 'true')
  assert.equal(await page.locator('.ik-autocomplete__busy').count(), 1)
  await page.evaluate(() => window.answer())
  await settle(page)
  assert.equal(await input.getAttribute('aria-busy'), null)
  await page.getByRole('button', { name: 'Clear' }).click()
  await settle(page)
  assert.equal((await state(page)).text, '')
  assert.equal(await page.evaluate(() => document.activeElement?.closest('.ik-autocomplete') !== null), true, 'the focus back in the field')
  await page.close()
})

test('the field scrolled out of sight shuts the list (the focus stays in it)', { skip }, async () => {
  const page = await openPage('../fixtures/v2-autocomplete-page.mjs')
  await page.getByRole('combobox', { name: 'Merchant' }).click()
  await page.keyboard.type('a')
  await settle(page)
  assert.equal((await listed(page)).open, true)
  await page.evaluate(() => window.scrollTo(0, 1200))
  await settle(page, 100)
  assert.equal(await page.evaluate(() => document.activeElement?.closest('.ik-autocomplete') !== null), true, 'still focused')
  assert.equal((await listed(page)).open, false)
  await page.close()
})

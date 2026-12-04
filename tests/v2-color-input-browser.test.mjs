import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2's ColorInput (2.63.0): a colour as "#rrggbb" or null, a swatch that is
// the browser's own colour picker and the code typed beside it. It works
// inside a v2 Modal (cheatinator's marker editor: naive's picker rendered at
// the end of <body>, inert behind the native <dialog>).
after(closeBrowser)

const open = () => openPage('../fixtures/v2-color-input-page.mjs')
const values = page => page.evaluate(() => ({ ...window.values }))

test('the code is named by the Field, the swatch by pickerLabel, and both show the colour', { skip }, async () => {
  const page = await open()
  const code = page.getByRole('textbox', { name: 'Marker color', exact: true })
  assert.equal(await code.inputValue(), '#3fa9f5')
  assert.equal(await page.locator('dialog').getByLabel('Pick a colour', { exact: true }).inputValue(), '#3fa9f5')
  const swatch = await page.locator('#marker').evaluate(el => getComputedStyle(el.closest('.ik-color').querySelector('.ik-color__swatch')).backgroundColor)
  assert.equal(swatch, 'rgb(63, 169, 245)')
})

test('a typed code is taken once it is a whole colour, short or long, any case', { skip }, async () => {
  const page = await open()
  const code = page.getByRole('textbox', { name: 'Marker color', exact: true })
  await code.fill('')
  await code.pressSequentially('#3fA')
  assert.equal((await values(page)).marker, '#33ffaa')
  await code.fill('FF8800')
  assert.equal((await values(page)).marker, '#ff8800')
  await code.fill('#12')
  assert.equal((await values(page)).marker, '#ff8800', 'half a colour is not taken')
  await code.blur()
  assert.equal(await code.inputValue(), '#ff8800', 'and goes back to the colour when the focus leaves')
})

test('the swatch is the browser\'s picker, usable inside the Modal', { skip }, async () => {
  const page = await open()
  const picker = page.locator('dialog').getByLabel('Pick a colour', { exact: true })
  // What a press there hits: the picker itself, not a page behind the dialog.
  const hit = await picker.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el
  })
  assert.equal(hit, true, 'the press reaches the picker')
  await picker.fill('#00ff00')
  assert.equal((await values(page)).marker, '#00ff00')
  assert.equal(await page.getByRole('textbox', { name: 'Marker color', exact: true }).inputValue(), '#00ff00')
})

test('clearable: the × and an emptied code set null, and the swatch shows none', { skip }, async () => {
  const page = await open()
  const code = page.getByRole('textbox', { name: 'Marker color', exact: true })
  await page.getByRole('button', { name: 'Clear the colour' }).click()
  assert.equal((await values(page)).marker, null)
  assert.equal(await code.inputValue(), '')
  assert.ok(await page.locator('dialog .ik-color__swatch--empty').count(), 'the swatch shows no colour')
  await code.fill('#abc')
  await code.fill('')
  assert.equal((await values(page)).marker, null, 'an emptied code is none')
  const plain = page.getByRole('textbox', { name: 'Plain colour', exact: true })
  assert.equal(await page.locator('#plain').evaluate(el => el.closest('.ik-color').querySelector('button')), null, 'no × without clearable')
  await plain.fill('')
  await plain.blur()
  assert.equal((await values(page)).plain, '#112233', 'without clearable an emptied code goes back')
  assert.equal(await plain.inputValue(), '#112233')
})

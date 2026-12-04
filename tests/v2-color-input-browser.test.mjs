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
  const picker = page.locator('.ik-color:has(#marker) .ik-color__picker')
  assert.equal(await picker.inputValue(), '#3fa9f5')
  assert.equal(await picker.getAttribute('aria-label'), 'Pick a colour')
  const swatch = await page.locator('#marker').evaluate(el => getComputedStyle(el.closest('.ik-color').querySelector('.ik-color__swatch')).backgroundColor)
  assert.equal(swatch, 'rgb(63, 169, 245)')
  const order = await page.locator('#marker').evaluate(el => el.closest('.ik-color').querySelector('.ik-color__swatch').getBoundingClientRect().right <= el.getBoundingClientRect().left)
  assert.equal(order, true, 'the swatch is drawn before the code')
})

test('a typed code is taken once it is a whole colour, short or long, any case', { skip }, async () => {
  const page = await open()
  const code = page.getByRole('textbox', { name: 'Marker color', exact: true })
  await code.click()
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
  const picker = page.locator('.ik-color:has(#marker) .ik-color__picker')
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
  assert.ok(await page.locator('.ik-color:has(#marker) .ik-color__swatch--empty').count(), 'the swatch shows no colour')
  await code.fill('#abc')
  await code.fill('')
  assert.equal((await values(page)).marker, null, 'an emptied code is none')
  const plain = page.getByRole('textbox', { name: 'Plain colour', exact: true })
  assert.equal(await page.locator('#plain').evaluate(el => el.closest('.ik-color').querySelector('button')), null, 'no × without clearable')
  await plain.click()
  await plain.fill('')
  await page.getByText('Marker color', { exact: true }).click()
  assert.equal((await values(page)).plain, '#112233', 'without clearable an emptied code goes back')
  assert.equal(await plain.inputValue(), '#112233')
})

test('a click on the caption, or in the box beside the swatch, puts the caret in the code, not the picker', { skip }, async () => {
  const page = await open()
  const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.type)
  await page.getByText('Marker color', { exact: true }).click()
  assert.equal(await focused(), 'marker', 'the caption')
  await page.locator('dialog[open]').evaluate(d => d.focus())
  // The 8px between the swatch and the code, and the box's left inset.
  const box = await page.locator('#marker').evaluate((el) => {
    const swatch = el.closest('.ik-color').querySelector('.ik-color__swatch').getBoundingClientRect()
    const frame = el.closest('.ik-color').getBoundingClientRect()
    return { gap: swatch.right + 4, inset: frame.left + 3, y: swatch.top + swatch.height / 2 }
  })
  for (const x of [box.gap, box.inset]) {
    await page.mouse.click(x, box.y)
    assert.equal(await focused(), 'marker', `a click at ${x}`)
    await page.locator('dialog[open]').evaluate(d => d.focus())
  }
})

test('a disabled colour cannot be picked, typed or cleared', { skip }, async () => {
  const page = await open()
  const code = page.getByRole('textbox', { name: 'Locked colour', exact: true })
  assert.equal(await code.isDisabled(), true)
  const picker = page.locator('.ik-color:has(#off) .ik-color__picker')
  assert.equal(await picker.isDisabled(), true)
  assert.equal(await page.locator('#off').evaluate(el => el.closest('.ik-color').querySelector('button')), null, 'no ×')
})

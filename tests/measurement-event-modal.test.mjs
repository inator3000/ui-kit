import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// "Log measurement event" is a kit dialog like the others: a bottom sheet
// across the whole width on a phone, a centred card on a desktop, and in both
// announced by its title.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/measurement-event-page.mjs')
})
after(closeBrowser)

async function open(width, height, saving = false, groupId = null) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => window.setShown(false))
  await page.waitForTimeout(350)
  await page.evaluate(([busy, group]) => window.setShown(true, busy, group), [saving, groupId])
  const dialog = page.getByRole('dialog', { name: 'Log measurement event' })
  await dialog.waitFor({ state: 'visible', timeout: 5000 })
  await page.waitForTimeout(450)
  return dialog
}

async function actionHeights() {
  return page.evaluate(() => [...document.querySelectorAll('.ak-measurement-event-modal button')]
    .filter((button) => ['Cancel', 'Log'].includes(button.textContent.trim()))
    .map((button) => button.getBoundingClientRect().height))
}

test('on a 390 px phone it is a full-width bottom sheet named by its title', { skip }, async () => {
  const dialog = await open(390, 844)
  const box = await dialog.boundingBox()
  assert.equal(Math.round(box.x), 0, 'the sheet starts at the left edge')
  assert.equal(Math.round(box.width), 390, 'the sheet spans the screen')
  assert.equal(Math.round(box.y + box.height), 844, 'the sheet sits on the bottom edge')
  const heights = await actionHeights()
  assert.equal(heights.length, 2, 'Cancel and Log are shown')
  assert.ok(heights.every((height) => height >= 44), `thumb-sized actions: ${heights}`)
})

test('on a desktop it is a centred card named by its title', { skip }, async () => {
  const dialog = await open(1280, 800)
  const box = await dialog.boundingBox()
  assert.ok(box.width <= 560 && box.width > 400, `compact card width: ${box.width}`)
  assert.ok(Math.abs(box.x + box.width / 2 - 640) <= 2, 'centred horizontally')
  assert.ok(box.y > 0 && box.y + box.height < 800, 'clear of the top and bottom edges')
  assert.equal((await actionHeights()).length, 2)
})

// A save in flight cannot be walked away from: the application is about to
// close the dialog itself or show the error in it.
for (const [viewport, width, height] of [['phone', 390, 844], ['desktop', 1280, 800]]) {
  test(`on a ${viewport}, while saving, Esc, the mask and Cancel leave it open`, { skip }, async () => {
    const dialog = await open(width, height, true)
    assert.equal(await dialog.getAttribute('aria-busy'), 'true')
    await page.keyboard.press('Escape')
    await page.mouse.click(5, 5)
    await page.waitForTimeout(400)
    assert.equal(await page.evaluate(() => window.isShown()), true, 'still shown')
    assert.equal(await dialog.getByRole('button', { name: 'Cancel' }).isDisabled(), true)
  })
}

// Phone keypads and many locales type a decimal comma. A number field drops
// it, so "80,5" kg was logged as 805 kg; both separators are read now, and
// text that is not one number is refused instead of saved as another value.
async function typeWeight(text) {
  const dialog = await open(390, 844)
  await page.evaluate(() => { window.submitted = [] })
  const field = dialog.getByLabel(/Weight/)
  await field.click()
  await page.keyboard.type(text)
  return { dialog, field, log: dialog.getByRole('button', { name: 'Log' }) }
}

for (const [typed, value] of [['80,5', 80.5], ['78.5', 78.5]]) {
  test(`"${typed}" typed on a phone is logged as ${value}`, { skip }, async () => {
    const { field, log } = await typeWeight(typed)
    assert.equal(await field.inputValue(), typed, 'the field keeps what was typed')
    await log.click()
    const submitted = await page.evaluate(() => window.submitted)
    assert.equal(submitted.length, 1)
    assert.deepEqual(submitted[0].values, [{ definition_id: 'weight', value, provenance: 'manual' }])
  })
}

for (const typed of ['80,5,1', '1,000']) {
  test(`"${typed}" is refused with a field error and cannot be logged`, { skip }, async () => {
    const { dialog, field, log } = await typeWeight(typed)
    assert.equal(await field.getAttribute('aria-invalid'), 'true')
    await dialog.getByText('Enter one number, e.g. 80.5').waitFor({ state: 'visible', timeout: 2000 })
    assert.equal(await log.isDisabled(), true)
    await log.click({ force: true })
    assert.deepEqual(await page.evaluate(() => window.submitted), [])
  })
}

// One invalid field refuses the whole event: logging the valid ones would drop
// the pulse that was typed, without a word.
async function bloodPressure(width, height) {
  const dialog = await open(width, height, false, 'bp-group')
  await page.evaluate(() => { window.submitted = [] })
  for (const [name, text] of [['Systolic', '120'], ['Diastolic', '80']]) {
    await dialog.getByRole('textbox', { name: new RegExp(name) }).fill(text)
  }
  return dialog
}

test('an invalid optional field next to valid required ones keeps Log disabled', { skip }, async () => {
  const dialog = await bloodPressure(390, 844)
  await dialog.getByRole('button', { name: 'Add more parameters' }).click()
  const pulse = dialog.getByRole('textbox', { name: /Pulse/ })
  await pulse.fill('6,0,1')
  assert.equal(await pulse.getAttribute('aria-invalid'), 'true')
  const log = dialog.getByRole('button', { name: 'Log' })
  assert.equal(await log.isDisabled(), true)
  await log.click({ force: true })
  assert.deepEqual(await page.evaluate(() => window.submitted), [])

  // Collapsing the extra parameters keeps the field that holds text, and so
  // the reason Log is disabled, on screen.
  await dialog.getByRole('button', { name: 'Show default parameters' }).click()
  assert.equal(await pulse.isVisible(), true)
  assert.equal(await dialog.getByText('Enter one number, e.g. 80.5').isVisible(), true)
})

test('the error is the field description, not part of its name', { skip }, async () => {
  const dialog = await bloodPressure(390, 844)
  const systolic = dialog.getByRole('textbox', { name: /Systolic/ })
  await systolic.fill('1,000')
  const named = await systolic.evaluate((input) => [...input.labels].map((label) => label.textContent).join(' '))
  assert.ok(!named.includes('Enter one number'), `label: ${named}`)
  assert.equal(await systolic.getAttribute('aria-describedby') !== null, true)
  const description = await systolic.evaluate((input) => document.getElementById(input.getAttribute('aria-describedby'))?.textContent)
  assert.equal(description, 'Enter one number, e.g. 80.5')
})

test('on a desktop an error under one field leaves its neighbour in place', { skip }, async () => {
  const dialog = await bloodPressure(1280, 800)
  const systolic = dialog.getByRole('textbox', { name: /Systolic/ })
  const diastolic = dialog.getByRole('textbox', { name: /Diastolic/ })
  await systolic.fill('1,000')
  await dialog.getByText('Enter one number, e.g. 80.5').waitFor({ state: 'visible', timeout: 2000 })
  assert.equal(Math.round((await systolic.boundingBox()).y), Math.round((await diastolic.boundingBox()).y), 'one row')
  const offset = await diastolic.evaluate((input) => {
    const unit = input.parentElement.querySelector('small').getBoundingClientRect()
    const box = input.getBoundingClientRect()
    return Math.round((unit.top + unit.height / 2) - (box.top + box.height / 2))
  })
  assert.equal(offset, 0, 'the neighbour unit stays centred on its input')
})

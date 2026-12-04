import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2's TimeInput (2.64.0): the browser's own time field in a v2 control,
// v-model "HH:mm" or null, typed hour by minute, `step` in minutes,
// `min`/`max`, clearable, named by its Field. It works inside a v2 Modal
// (todoinator's task dialog: naive's time panel was inert behind it).
after(closeBrowser)

const open = () => openPage('../fixtures/v2-time-input-page.mjs', { launchLocale: 'en-GB', locale: 'en-GB' })
const values = page => page.evaluate(() => ({ ...window.values }))

test('the Field names the time, and the field shows the model', { skip }, async () => {
  const page = await open()
  const due = page.getByLabel('Due time', { exact: true })
  assert.equal(await due.getAttribute('type'), 'time')
  assert.equal(await due.inputValue(), '09:30')
  assert.deepEqual([await page.locator('#slot').getAttribute('min'), await page.locator('#slot').getAttribute('max'), await page.locator('#slot').getAttribute('step')], ['08:00', '18:00', '900'], 'min, max and a 15-minute step')
})

test('typed hour by minute inside the Modal, the time is "HH:mm"', { skip }, async () => {
  const page = await open()
  const due = page.getByLabel('Due time', { exact: true })
  await due.click()
  await page.keyboard.press('Home')
  await page.keyboard.type('1745')
  assert.equal((await values(page)).due, '17:45')
  await page.keyboard.press('ArrowUp')
  assert.equal((await values(page)).due, '17:46', 'the arrows step the minutes by one')
  const slot = page.getByLabel('Slot', { exact: true })
  await slot.focus()
  await page.keyboard.type('09')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  assert.equal((await values(page)).slot, '09:15', 'the minutes step by the quarter: 00, then 15')
})

test('a time typed past min or max, or off the step, becomes the nearest one allowed when the focus leaves', { skip }, async () => {
  const page = await open()
  const slot = page.getByLabel('Slot', { exact: true })
  for (const [typed, kept] of [['0700', '08:00'], ['1930', '18:00'], ['0907', '09:00'], ['1408', '14:15']]) {
    await slot.focus()
    await page.keyboard.press('Home')
    await page.keyboard.type(typed)
    await page.locator('dialog[open]').evaluate(d => d.focus())
    assert.equal((await values(page)).slot, kept, `${typed} → ${kept}`)
    assert.equal(await slot.inputValue(), kept)
  }
  // 17:59 is past 17:58, whose nearest quarter (18:00) is past it too: the
  // quarter before it.
  const last = page.getByLabel('Last call', { exact: true })
  await last.focus()
  await page.keyboard.type('1759')
  await page.locator('dialog[open]').evaluate(d => d.focus())
  assert.equal((await values(page)).last, '17:45')
})

test('a time with seconds is shown and kept as "HH:mm"; focus() puts the caret in it; the browser\'s parts are dark', { skip }, async () => {
  const page = await open()
  await page.evaluate(() => { window.values.due = '09:30:15' })
  const due = page.getByLabel('Due time', { exact: true })
  assert.equal(await due.inputValue(), '09:30')
  await page.evaluate(() => window.focusDue())
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'due', 'focus() as the other inputs')
  await page.locator('dialog[open]').evaluate(d => d.focus())
  assert.equal((await values(page)).due, '09:30', 'kept as HH:mm once the focus leaves')
  assert.equal(await due.evaluate(el => getComputedStyle(el).colorScheme), 'dark')
})

test('clearable: × sets null; an unfinished time is none; disabled takes nothing', { skip }, async () => {
  const page = await open()
  await page.getByRole('button', { name: 'Clear the time' }).click()
  assert.equal((await values(page)).due, null)
  assert.equal(await page.getByLabel('Due time', { exact: true }).inputValue(), '')
  const due = page.getByLabel('Due time', { exact: true })
  await due.focus()
  await page.keyboard.type('08')
  assert.equal((await values(page)).due, null, 'an hour without minutes is no time yet')
  await page.keyboard.type('15')
  assert.equal((await values(page)).due, '08:15')
  const locked = page.getByLabel('Locked', { exact: true })
  assert.equal(await locked.isDisabled(), true)
  assert.equal(await page.locator('.ik-time:has(#off) button').count(), 0, 'no × while disabled')
})

test('the Field\'s error describes the time and makes it invalid', { skip }, async () => {
  const page = await open()
  const due = page.getByLabel('Due time', { exact: true })
  assert.equal(await due.getAttribute('aria-invalid'), null)
  await page.evaluate(() => { window.values.due = '23:59' })
  const error = page.getByText('Pick an earlier time')
  assert.equal(await due.getAttribute('aria-invalid'), 'true')
  assert.equal(await due.getAttribute('aria-describedby'), await error.getAttribute('id'))
  assert.equal(await page.getByLabel('Due time', { exact: true }).count(), 1, 'the name is the caption alone')
})

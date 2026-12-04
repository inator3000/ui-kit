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
  const quarter = (await values(page)).slot
  assert.ok(quarter === null || /^\d\d:(00|15|30|45)$/.test(quarter), `a quarter-hour step: ${quarter}`)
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

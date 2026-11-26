import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Settings → Account → Preferences: every row has its name (and the hint
// under it) on the left and its control on the right of the same line, as
// the other settings rows: Date format's and Time zone's fields too, at the
// settings field width and lined up with each other. On a phone a field
// goes under its label, as in every settings row.
after(closeBrowser)

const measure = page => page.evaluate(() => [...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map((row) => {
  const label = row.querySelector('.ik-settings-row__label')
  const copy = row.querySelector('.ik-settings-row__copy').getBoundingClientRect()
  const control = row.querySelector('.ik-settings-row__control > *').getBoundingClientRect()
  return {
    name: label.textContent.trim(),
    labelLeft: Math.round(label.getBoundingClientRect().left),
    copy: { top: copy.top, bottom: copy.bottom, right: copy.right },
    control: { top: control.top, bottom: control.bottom, left: control.left, right: Math.round(control.right), width: Math.round(control.width) },
    row: Math.round(row.getBoundingClientRect().width),
  }
}))

test('at 1280px each Preferences row has its control on the right of its name, Date format and Time zone too', { skip }, async () => {
  const page = await openPage('../fixtures/datetime-preferences-page.mjs', { viewport: { width: 1280, height: 900 } })
  await page.waitForSelector('.ik-datetime-prefs .ik-combo')
  const rows = await measure(page)
  await page.close()
  assert.deepEqual(rows.map(row => row.name), ['Date format', 'Time', 'First day of the week', 'Time zone'])
  for (const row of rows) {
    assert.ok(row.control.left >= row.copy.right, `${row.name}: the control starts right of the copy ${JSON.stringify(row)}`)
    assert.ok(row.control.top < row.copy.bottom && row.control.bottom > row.copy.top, `${row.name}: the control is on the name's line ${JSON.stringify(row)}`)
  }
  const fields = rows.filter(row => row.name === 'Date format' || row.name === 'Time zone')
  assert.equal(new Set(fields.map(row => row.control.width)).size, 1, `one field width: ${fields.map(row => row.control.width)}`)
  assert.ok(fields[0].control.width < fields[0].row / 2, `a field is not as wide as the row: ${fields[0].control.width} of ${fields[0].row}`)
  assert.equal(new Set(rows.map(row => row.control.right)).size, 1, `controls end on one edge: ${rows.map(row => row.control.right)}`)
})

test('at 390px Date format\'s and Time zone\'s fields go under their names, as wide as the row', { skip }, async () => {
  const page = await openPage('../fixtures/datetime-preferences-page.mjs', { viewport: { width: 390, height: 844 } })
  await page.waitForSelector('.ik-datetime-prefs .ik-combo')
  const rows = await measure(page)
  await page.close()
  for (const row of rows.filter(row => row.name === 'Date format' || row.name === 'Time zone')) {
    assert.ok(row.control.top >= row.copy.bottom, `${row.name}: under the copy ${JSON.stringify(row)}`)
    assert.equal(Math.round(row.control.left), row.labelLeft, `${row.name}: starts under the name ${JSON.stringify(row)}`)
    assert.equal(row.control.right, Math.round(row.copy.right), `${row.name}: as wide as the row ${JSON.stringify(row)}`)
    assert.ok(row.control.width > 300, `${row.name}: wider than the desktop field ${JSON.stringify(row)}`)
  }
})

// Time, First day of the week and Time zone hint what Auto is only while
// on Auto, and the hint's line stays when a value is chosen: the card is
// one height whichever is picked, so switching Auto ↔ 24h does not move
// the rows under it. A chosen value still shows no hint.
const shape = page => page.evaluate(() => ({
  card: document.querySelector('.ik-datetime-prefs').getBoundingClientRect().height,
  rows: Object.fromEntries([...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map(row => [
    row.querySelector('.ik-settings-row__label').textContent.trim(),
    { height: row.getBoundingClientRect().height, hint: row.querySelector('.ik-settings-row__description')?.innerText.trim() ?? '' },
  ])),
}))

for (const width of [1280, 390]) {
  test(`at ${width}px choosing a value instead of Auto (or back) keeps the Preferences card's height; only Auto has a hint`, { skip }, async () => {
    const page = await openPage('../fixtures/datetime-preferences-page.mjs', {
      viewport: { width, height: 900 }, locale: 'en-US', timezoneId: 'America/Argentina/Buenos_Aires',
    })
    await page.waitForSelector('.ik-datetime-prefs .ik-combo')
    const auto = await shape(page)
    assert.match(auto.rows.Time.hint, /^Auto: 12h, from browser's language$/)
    assert.equal(auto.rows['First day of the week'].hint, 'Auto: Sunday, from browser\'s language')
    const zone = await page.evaluate(() => new Intl.DateTimeFormat().resolvedOptions().timeZone)
    assert.equal(auto.rows['Time zone'].hint, `Auto: ${zone}, from this device`)
    const steps = [
      ['Time', () => page.getByRole('radio', { name: '24h' }).click()],
      ['First day of the week', () => page.getByRole('radio', { name: 'Mon' }).click()],
      ['Time zone', async () => {
        await page.getByRole('combobox', { name: 'Time zone' }).fill('Kiritimati')
        await page.getByRole('option', { name: 'Pacific/Kiritimati' }).click()
      }],
    ]
    for (const [name, choose] of steps) {
      await choose()
      await page.evaluate(() => new Promise(requestAnimationFrame))
      const chosen = await shape(page)
      assert.equal(chosen.rows[name].hint, '', `${name}: a chosen value has no hint`)
      assert.equal(chosen.rows[name].height, auto.rows[name].height, `${name}: the row keeps its height ${JSON.stringify({ auto: auto.rows[name], chosen: chosen.rows[name] })}`)
      assert.equal(chosen.card, auto.card, `${name}: the card keeps its height`)
    }
    await page.getByRole('radio', { name: 'Auto' }).first().click()
    await page.evaluate(() => new Promise(requestAnimationFrame))
    const back = await shape(page)
    assert.equal(back.rows.Time.hint, auto.rows.Time.hint, 'back on Auto, the hint is back')
    assert.equal(back.card, auto.card, 'back on Auto, the card keeps its height')
    await page.close()
  })
}

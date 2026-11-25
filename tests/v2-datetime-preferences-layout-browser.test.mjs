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

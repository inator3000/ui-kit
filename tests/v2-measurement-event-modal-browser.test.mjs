import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// The v2 "Log measurement event" (2.69.0; owner decision 2026-12-05: the
// Measurement family moves into the kit's v2): the same dialog as the
// root's, on the v2 Modal. A phone's bottom sheet, a desktop's centred card,
// named by its title; a save in flight cannot be left; a decimal comma is
// read ("80,5" is 80.5) and text that is not one number is refused with an
// error under its field, which is the field's description, not its name;
// one invalid field keeps the whole event from being logged; the draft
// carries the group, the values, the date and time, the source and notes.
let page
before(async () => {
  if (skip) return
  // As an application loads it: the kit's sheet and the subpath's own.
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="core.css"><link rel="stylesheet" href="v2-measurements.css"><body style="margin:0"><div id="app"></div>', {
    entry: '../fixtures/v2-measurement-event-page.mjs',
  })
})
after(closeBrowser)

async function open(width, height, saving = false, groupId = null) {
  await page.evaluate(() => window.setShown(false))
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(350)
  await page.evaluate(([s, g]) => window.setShown(true, s, g), [saving, groupId])
  const dialog = page.getByRole('dialog', { name: 'Log measurement event' })
  await dialog.waitFor({ state: 'visible', timeout: 5000 })
  await page.waitForTimeout(450)
  return dialog
}

test('on a 390 px phone it is a full-width bottom sheet named by its title, with Cancel and Log', { skip }, async () => {
  const dialog = await open(390, 844)
  const box = await dialog.locator('.ik-modal__panel').boundingBox()
  assert.equal(Math.round(box.x), 0, 'from the left edge')
  assert.equal(Math.round(box.width), 390, 'across the screen')
  assert.equal(Math.round(box.y + box.height), 844, 'on the bottom edge')
  assert.equal(await dialog.getByRole('button', { name: 'Cancel' }).isVisible(), true)
  assert.equal(await dialog.getByRole('button', { name: 'Log' }).isVisible(), true)
})

test('on a desktop it is a centred card named by its title', { skip }, async () => {
  const dialog = await open(1280, 800)
  const box = await dialog.locator('.ik-modal__panel').boundingBox()
  assert.ok(box.width <= 560 && box.width > 380, `a compact card: ${box.width}`)
  assert.ok(Math.abs(box.x + box.width / 2 - 640) <= 2, 'centred')
  assert.ok(box.y > 0 && box.y + box.height < 800, 'clear of the edges')
})

for (const [viewport, width, height] of [['phone', 390, 844], ['desktop', 1280, 800]]) {
  test(`on a ${viewport}, while saving, Escape and Cancel leave it open`, { skip }, async () => {
    const dialog = await open(width, height, true)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    assert.equal(await page.evaluate(() => window.isShown()), true, 'still shown')
    assert.equal(await dialog.getByRole('button', { name: 'Cancel' }).isDisabled(), true)
  })
}

async function typeWeight(text) {
  const dialog = await open(390, 844)
  await page.evaluate(() => { window.submitted = [] })
  const field = dialog.getByRole('textbox', { name: /Weight/ })
  await field.click()
  await page.keyboard.type(text)
  return { dialog, field, log: dialog.getByRole('button', { name: 'Log' }) }
}

for (const [typed, value] of [['80,5', 80.5], ['78.5', 78.5]]) {
  test(`"${typed}" is logged as ${value}, with the date and time, source and notes`, { skip }, async () => {
    const { dialog, field, log } = await typeWeight(typed)
    assert.equal(await field.inputValue(), typed, 'the field keeps what was typed')
    const unit = await dialog.locator('.ik-control__affix--suffix').first().textContent()
    assert.equal(unit.trim(), 'kg', 'the unit inside the field')
    await dialog.getByRole('textbox', { name: 'Notes' }).fill('  after a run ')
    const date = await page.evaluate(() => document.querySelector('.ik-measurement-event input[type="date"]')?.value ?? document.querySelector('.ik-measurement-event .ik-date input')?.value)
    const time = await page.evaluate(() => document.querySelector('.ik-measurement-event input[type="time"]')?.value)
    await log.click()
    const submitted = await page.evaluate(() => window.submitted)
    assert.equal(submitted.length, 1)
    assert.equal(submitted[0].group_id, 'weight-group')
    assert.deepEqual(submitted[0].values, [{ definition_id: 'weight', value, provenance: 'manual' }])
    assert.equal(submitted[0].source, 'manual')
    assert.equal(submitted[0].notes, 'after a run')
    const local = await page.evaluate(iso => { const d = new Date(iso); const p = n => String(n).padStart(2, '0'); return [`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, `${p(d.getHours())}:${p(d.getMinutes())}`] }, submitted[0].measured_at)
    assert.deepEqual(local, [date, time], 'measured at the date and time shown')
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

async function bloodPressure(width, height) {
  const dialog = await open(width, height, false, 'bp-group')
  await page.evaluate(() => { window.submitted = [] })
  for (const [name, text] of [['Systolic', '120'], ['Diastolic', '80']]) {
    await dialog.getByRole('textbox', { name: new RegExp(name) }).fill(text)
  }
  return dialog
}

test('an invalid optional field next to valid required ones keeps Log disabled, and stays shown when collapsed', { skip }, async () => {
  const dialog = await bloodPressure(390, 844)
  assert.equal(await dialog.getByRole('tab', { name: 'BP' }).getAttribute('aria-selected'), 'true', 'the group asked for')
  assert.equal(await dialog.getByRole('textbox', { name: /Pulse/ }).count(), 0, 'the optional pulse waits behind "Add more parameters"')
  await dialog.getByRole('button', { name: /Add more parameters/ }).click()
  const pulse = dialog.getByRole('textbox', { name: /Pulse/ })
  await pulse.fill('6,0,1')
  assert.equal(await pulse.getAttribute('aria-invalid'), 'true')
  const log = dialog.getByRole('button', { name: 'Log' })
  assert.equal(await log.isDisabled(), true)
  await log.click({ force: true })
  assert.deepEqual(await page.evaluate(() => window.submitted), [])
  await dialog.getByRole('button', { name: /Show default parameters/ }).click()
  assert.equal(await pulse.isVisible(), true)
  assert.equal(await dialog.getByText('Enter one number, e.g. 80.5').isVisible(), true)
  // Valid again: logged with all three.
  await pulse.fill('61')
  await log.click()
  const submitted = await page.evaluate(() => window.submitted)
  assert.deepEqual(submitted[0].values.map(v => [v.definition_id, v.value]), [['systolic', 120], ['diastolic', 80], ['pulse', 61]])
})

test('the error is the field description, not part of its name', { skip }, async () => {
  const dialog = await bloodPressure(390, 844)
  const systolic = dialog.getByRole('textbox', { name: /Systolic/ })
  await systolic.fill('1,000')
  assert.equal(await dialog.getByRole('textbox', { name: 'Systolic', exact: true }).count(), 1, 'named "Systolic" alone')
  const description = await systolic.evaluate((input) => (input.getAttribute('aria-describedby') ?? '').split(/\s+/).map(id => document.getElementById(id)?.textContent ?? '').join(' '))
  assert.ok(description.includes('Enter one number, e.g. 80.5'), `description: ${description}`)
})

test('on a desktop an error under one field leaves its neighbour in place', { skip }, async () => {
  const dialog = await bloodPressure(1280, 800)
  const systolic = dialog.getByRole('textbox', { name: /Systolic/ })
  const diastolic = dialog.getByRole('textbox', { name: /Diastolic/ })
  const panel = dialog.locator('.ik-modal__panel')
  const inCard = async () => { const [a, b] = [await diastolic.boundingBox(), await panel.boundingBox()]; return [Math.round(a.x - b.x), Math.round(a.y - b.y)] }
  const before = await inCard()
  await systolic.fill('1,000')
  await dialog.getByText('Enter one number, e.g. 80.5').waitFor({ state: 'visible', timeout: 2000 })
  assert.equal(Math.round((await systolic.boundingBox()).y), Math.round((await diastolic.boundingBox()).y), 'one row')
  assert.deepEqual(await inCard(), before, 'the neighbour did not move in the card')
})

test('choosing another group clears what was typed; Cancel closes', { skip }, async () => {
  const dialog = await bloodPressure(1280, 800)
  await dialog.getByRole('tab', { name: 'Weight' }).click()
  await dialog.getByRole('tab', { name: 'BP' }).click()
  assert.equal(await dialog.getByRole('textbox', { name: /Systolic/ }).inputValue(), '')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.waitForTimeout(300)
  assert.equal(await page.evaluate(() => window.isShown()), false)
})

const isShown = () => page.evaluate(() => window.isShown())
// A question takes an answer once it is in, 220 ms after it opens: the page's own later timer.
const settled = () => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))

for (const [name, change] of [
  ['a typed value', dialog => dialog.getByRole('textbox', { name: /Weight/ }).fill('80,5')],
  ['a note', dialog => dialog.getByRole('textbox', { name: 'Notes' }).fill('after a run')],
  ['another source', dialog => dialog.getByRole('textbox', { name: 'Source' }).fill('clinic')],
  ['another date', dialog => dialog.locator('input[type="date"]').fill('2026-01-05')],
  ['another time', dialog => dialog.locator('input[type="time"]').fill('06:15')],
]) {
  test(`with ${name}, Escape and Cancel ask before it is thrown away`, { skip }, async () => {
    const dialog = await open(1280, 800)
    await change(dialog)
    const question = page.getByRole('dialog', { name: 'Discard changes?' })
    for (const leave of [
      () => page.keyboard.press('Escape'),
      () => dialog.getByRole('button', { name: 'Cancel' }).click(),
    ]) {
      await leave()
      await question.waitFor({ state: 'visible', timeout: 2000 })
      await settled()
      await question.getByRole('button', { name: 'Keep editing' }).click()
      await question.waitFor({ state: 'hidden', timeout: 2000 })
      await settled()
      assert.equal(await isShown(), true, 'still open with what was typed')
    }
    await page.keyboard.press('Escape')
    await question.waitFor({ state: 'visible', timeout: 2000 })
    await settled()
    await question.getByRole('button', { name: 'Discard' }).click()
    await page.waitForFunction(() => !window.isShown(), null, { timeout: 2000 })
  })
}

test('untouched, or with only another group chosen, Escape closes it at once', { skip }, async () => {
  for (const choose of [false, true]) {
    const dialog = await open(1280, 800)
    if (choose) await dialog.getByRole('tab', { name: 'BP' }).click()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    assert.equal(await isShown(), false)
  }
})

// The root scrolled the chosen group's chip into view as it
// opened; on a phone with more groups than fit, the port left the row at its
// start and the chosen group sat hidden under the fade.
test('on a phone with more groups than fit, it opens with the chosen group\'s chip in view', { skip }, async () => {
  await page.evaluate(() => window.addGroups(4))
  for (const groupId of ['extra-4', 'extra-2']) {
    await open(390, 844, false, groupId)
    const seen = await page.evaluate(() => {
      const element = document.querySelector('.ik-measurement-event__groups')
      const row = element.getBoundingClientRect()
      const chip = document.querySelector('.ik-measurement-event__group[aria-selected="true"]')
      const box = chip.getBoundingClientRect()
      return {
        name: chip.textContent.trim(), left: box.left - row.left, right: row.right - box.right,
        atStart: element.scrollLeft <= 0, atEnd: element.scrollLeft >= element.scrollWidth - element.clientWidth - 1,
      }
    })
    assert.match(seen.name, new RegExp(`Extra group ${groupId.slice(-1)}`))
    // Clear of the row's 24px fades, unless the row cannot scroll further that way.
    assert.ok((seen.left >= 23.5 || seen.atStart) && (seen.right >= 23.5 || seen.atEnd), `the chip clear of the fades: ${JSON.stringify(seen)}`)
  }
  await page.evaluate(() => window.setShown(false))
})

// The row's one item is the tablist, wider than the row; a
// chip reached with Tab must still come into view, clear of the fades.
test('on a phone, a group chip reached with Tab comes into view clear of the fades', { skip }, async () => {
  await page.evaluate(() => window.addGroups(4))
  await open(390, 844, false, null)
  await page.focus('.ik-measurement-event__group')
  for (const name of ['BP', 'Extra group 1', 'Extra group 2', 'Extra group 3', 'Extra group 4']) {
    await page.keyboard.press('Tab')
    await page.waitForTimeout(80)
    const seen = await page.evaluate(() => {
      const element = document.querySelector('.ik-measurement-event__groups')
      const row = element.getBoundingClientRect()
      const chip = document.activeElement
      const box = chip.getBoundingClientRect()
      return {
        name: chip.textContent.trim(), left: box.left - row.left, right: row.right - box.right,
        atStart: element.scrollLeft <= 0, atEnd: element.scrollLeft >= element.scrollWidth - element.clientWidth - 1,
      }
    })
    assert.match(seen.name, new RegExp(name))
    assert.ok((seen.left >= 23.5 || seen.atStart) && (seen.right >= 23.5 || seen.atEnd), `${name} clear of the fades: ${JSON.stringify(seen)}`)
  }
  await page.evaluate(() => window.setShown(false))
})

test('with another zone chosen in Preferences it opens on that zone’s day and time and logs them as such', { skip }, async () => {
  // Kiritimati is 14 hours ahead of UTC, further than any clock this runs on is likely to be.
  await page.evaluate(() => window.setTimeZone('Pacific/Kiritimati'))
  const before = Math.floor(Date.now() / 60_000) * 60_000
  const { dialog, log } = await typeWeight('80')
  const there = at => new Date(at + 14 * 3_600_000).toISOString().slice(0, 16)
  const date = dialog.locator('input[type="date"]')
  const time = dialog.locator('input[type="time"]')
  const shown = `${await date.inputValue()}T${(await time.inputValue()).slice(0, 5)}`
  assert.ok(shown >= there(before) && shown <= there(Date.now()), `opened on ${shown}`)
  await date.fill('2026-12-25')
  await time.fill('09:30')
  await log.click()
  const [submitted] = await page.evaluate(() => window.submitted)
  assert.equal(submitted.measured_at, '2026-12-24T19:30:00.000Z')
  await page.evaluate(() => window.setTimeZone(null))
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// A v2 dialog (`Modal`, `ConfirmDialog`) is a <dialog> in the DOM of the
// button that opens it. What a settings row does to its own field (280px
// wide at the row's end; under the label on a phone) is not done to a field
// in a dialog its button opens: 1.64.0's Change password, in Account's row,
// drew each password as a 280px-tall box. A dialog lays out the same from
// inside any host as from outside all of them.
after(closeBrowser)

const fixture = '../fixtures/nested-dialog-page.mjs'

// Every element of the open dialog's panel, in order, with its box from
// the panel's corner.
const layout = (page, selector) => page.evaluate((selector) => {
  const panel = document.querySelector(selector).querySelector('.ik-modal__panel, .ik-confirm__panel')
  const origin = panel.getBoundingClientRect()
  return [panel, ...panel.querySelectorAll('*')].map((element) => {
    const box = element.getBoundingClientRect()
    return `${element.tagName.toLowerCase()}.${[...element.classList].join('.')} ${[box.x - origin.x, box.y - origin.y, box.width, box.height].map(Math.round)}`
  })
}, selector)

async function open(page, how, host) {
  await page.evaluate(([how, host]) => window[how](host), [how, host])
  await settled(page, 50)
}

async function close(page) {
  await page.evaluate(() => window.closeAll())
  await settled(page, 50)
}

const passwords = (page, row) => page.evaluate((row) => {
  const dialog = document.querySelector(`${row} dialog.ik-modal`)
  const column = dialog.querySelector('.ik-form-stack').getBoundingClientRect()
  return {
    open: dialog.open,
    column: Math.round(column.width),
    fields: [...dialog.querySelectorAll('.ik-input')].map((field) => {
      const box = field.getBoundingClientRect()
      return [Math.round(box.width), Math.round(box.height)]
    }),
  }
}, row)

for (const [width, height] of [[1280, 800], [390, 844]]) {
  test(`at ${width}px Change password from a settings row draws each password one control tall, across the dialog; the row's own field stays 280px`, { skip }, async () => {
    const page = await openPage(fixture, { viewport: { width, height } })
    const rowField = () => page.evaluate(() => {
      const box = document.querySelector('#account-name .ik-control').getBoundingClientRect()
      return [Math.round(box.width), Math.round(box.height)]
    })
    const before = await rowField()

    await page.click('#password-button')
    await settled(page, 50)
    const inRow = await passwords(page, '#account-password')
    await page.keyboard.press('Escape')
    await settled(page, 50)
    await page.click('#password-ref-button')
    await settled(page, 50)
    const outside = await passwords(page, '#password-ref')
    await page.keyboard.press('Escape')
    await settled(page, 50)
    const control = await page.evaluate(() => Math.round(document.querySelector('#account-name .ik-control').getBoundingClientRect().height))
    const after = await rowField()
    await page.close()

    assert.equal(inRow.open, true)
    assert.equal(inRow.fields.length, 3)
    for (const [fieldWidth, fieldHeight] of inRow.fields) {
      assert.equal(fieldHeight, control, `a password is ${fieldHeight}px tall, a field ${control}px: ${JSON.stringify(inRow)}`)
      assert.equal(fieldWidth, inRow.column, `a password is ${fieldWidth}px wide in a ${inRow.column}px column`)
    }
    assert.deepEqual(inRow, outside, 'the same as the dialog opened outside any row')
    if (width === 1280) assert.deepEqual(before, [280, control], 'the row\'s own field')
    assert.deepEqual(after, before, 'the row\'s own field is as it was')
  })
}

test('at 390px the row with Change password keeps its button beside the label: the dialog\'s fields are not the row\'s', { skip }, async () => {
  const page = await openPage(fixture, { viewport: { width: 390, height: 844 } })
  const m = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    return {
      label: box('#account-password .ik-settings-row__label'),
      button: box('#password-button'),
      field: box('#account-name .ik-control'),
      name: box('#account-name .ik-settings-row__label'),
    }
  })
  await page.close()
  assert.ok(m.button.left > m.label.right, `the button is at the row's end: ${JSON.stringify(m)}`)
  assert.ok(m.button.top < m.label.bottom, 'on the label\'s line')
  assert.ok(m.field.top >= m.name.bottom, 'a row with its own field still puts it under the label')
})

test('a settings row\'s field in a Field is one control tall: 280px at the row\'s end inline, the row\'s width stacked; so is each field of a stacked row\'s small form', { skip }, async () => {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const page = await openPage(fixture, { viewport: { width, height } })
    const m = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect()
      const size = selector => [...document.querySelectorAll(selector)].map((element) => {
        const { width, height } = element.getBoundingClientRect()
        return [Math.round(width), Math.round(height)]
      })
      return {
        control: Math.round(box('#row-field .ik-control').height),
        own: size('#row-field .ik-control')[0],
        inline: size('#row-in-field .ik-control')[0],
        inlineRight: Math.round(box('#row-in-field .ik-control').right) === Math.round(box('#row-field .ik-control').right),
        stacked: size('#stacked-in-field .ik-control')[0],
        form: size('#stacked-form .ik-control'),
        row: Math.round(box('#stacked-in-field .ik-settings-row__control').width),
      }
    })
    await page.close()
    const at = `${width}px: ${JSON.stringify(m)}`
    assert.deepEqual(m.inline, m.own, `inline, as wide and tall as the row's own TextInput, ${at}`)
    assert.ok(m.inlineRight, `at the row's end, ${at}`)
    assert.deepEqual(m.stacked, [m.row, m.control], `stacked, the row's width, ${at}`)
    assert.deepEqual(m.form, [[m.row, m.control], [m.row, m.control]], `a stacked row's form, ${at}`)
  }
})

test('a Field of radios or of a switch in a settings row keeps its own size, at the row\'s end: only a Field of a field is the row\'s field', { skip }, async () => {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const page = await openPage(fixture, { viewport: { width, height } })
    const m = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect()
      const size = selector => [box(selector).width, box(selector).height].map(Math.round)
      return {
        end: Math.round(box('#row-field .ik-settings-row__control').right),
        radios: size('#row-radios .ik-field'),
        freeRadios: size('#free-radios .ik-field'),
        radiosRight: Math.round(box('#row-radios .ik-field').right),
        switch: size('#row-switch .ik-field'),
        freeSwitch: size('#free-switch .ik-field'),
        switchRight: Math.round(box('#row-switch .ik-field').right),
      }
    })
    await page.close()
    const at = `${width}px: ${JSON.stringify(m)}`
    assert.deepEqual(m.radios, m.freeRadios, `the radios' Field as outside a row, ${at}`)
    assert.deepEqual(m.switch, m.freeSwitch, `the switch's Field as outside a row, ${at}`)
    assert.equal(m.radiosRight, m.end, `at the row's end, ${at}`)
    assert.equal(m.switchRight, m.end, `at the row's end, ${at}`)
  }
})

test('a ConfirmDialog opened from a settings row\'s button lays out as one opened outside any row', { skip }, async () => {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const page = await openPage(fixture, { viewport: { width, height } })
    await open(page, 'openConfirm', 'ref')
    const outside = await layout(page, '#confirm-ref')
    await close(page)
    for (const host of ['settings-row', 'settings-row-stacked', 'danger-zone']) {
      await open(page, 'openConfirm', host)
      assert.deepEqual(await layout(page, `#confirm-${host}`), outside, `${width}px, from ${host}`)
      await close(page)
    }
    await page.close()
  }
})

test('a dialog of fields opened from inside any kit host lays out as one opened outside all of them', { skip }, async () => {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const page = await openPage(fixture, { viewport: { width, height } })
    const hosts = await page.evaluate(() => window.hosts)
    await open(page, 'openProbe', 'ref')
    const outside = await layout(page, '#probe-ref')
    await close(page)
    for (const host of hosts) {
      await open(page, 'openProbe', host)
      assert.deepEqual(await layout(page, `#probe-${host}`), outside, `${width}px, from ${host}`)
      await close(page)
    }
    await page.close()
  }
})

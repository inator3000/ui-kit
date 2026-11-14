import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A settings row's field controls (a text input, a Select, a ComboBox) are
// one width (--ik-settings-control-width), at the row's end, so a page's
// fields line up and the longest currency reads whole; a button keeps its
// own width. On a phone a field goes under its label, as wide as the row.
after(closeBrowser)

const measure = page => page.evaluate(() => {
  const box = selector => document.querySelector(selector).getBoundingClientRect()
  const control = id => box(`#${id} .ik-control`)
  const combo = document.querySelector('#row-currency .ik-combo__input')
  return {
    input: control('row-name').width,
    combo: control('row-currency').width,
    select: control('row-select').width,
    rights: ['row-name', 'row-currency', 'row-select'].map(id => Math.round(control(id).right)),
    lefts: ['row-name', 'row-currency'].map(id => Math.round(control(id).left)),
    label: Math.round(box('#row-name .ik-settings-row__label').left),
    rowContent: box('#row-name').width,
    comboCut: combo.scrollWidth > combo.clientWidth + 1,
    button: box('#row-button .ik-button').width,
    free: box('#free').width,
  }
})

test('at 1280px a settings row\'s text input, Select and ComboBox are one width at the row\'s end; a button keeps its own', { skip }, async () => {
  const page = await openPage('../fixtures/settings-row-controls-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForSelector('#row-currency .ik-combo')
  const m = await measure(page)
  await page.close()
  assert.equal(m.input, m.combo, `input ${m.input} vs ComboBox ${m.combo}`)
  assert.equal(m.select, m.combo, `Select ${m.select} vs ComboBox ${m.combo}`)
  assert.equal(new Set(m.rights).size, 1, `right edges ${m.rights}`)
  assert.equal(m.comboCut, false, 'the longest currency reads whole')
  assert.equal(m.button, m.free, 'the button keeps its natural width')
})

test('at 390px a settings row\'s field goes under its label, as wide as the row', { skip }, async () => {
  const page = await openPage('../fixtures/settings-row-controls-page.mjs', { viewport: { width: 390, height: 844 } })
  await page.waitForSelector('#row-currency .ik-combo')
  const m = await measure(page)
  await page.close()
  assert.equal(m.input, m.combo)
  assert.deepEqual(m.lefts, [m.label, m.label], `fields start under the label: ${JSON.stringify(m)}`)
  assert.equal(m.button, m.free, 'the button keeps its natural width')
})

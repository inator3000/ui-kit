import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// `iconOnly` draws a segment that has an icon as the icon alone: a 36px
// square a finger can hit, the picker as tall as a control beside it, the
// segment still named by its label for a screen reader and titled by it for
// a pointer. `'phone'` does that only up to 767px; a desktop keeps the words.
// thinginator's Things toolbar at 390 needs the Rows / Cards / Table switch
// beside Sort and Select on one line.
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', { entry: '../fixtures/v2-segment-icon-only-page.mjs' })
  await page.waitForSelector('#mixed')
})
after(closeBrowser)

const seen = id => page.evaluate((id) => {
  const root = document.getElementById(id)
  const rect = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(v => Math.round(v * 10) / 10) }
  const thumb = root.querySelector('.ik-segments__thumb')
  return {
    picker: rect(root),
    thumb: thumb && rect(thumb),
    radios: [...root.querySelectorAll('[role="radio"]')].map((radio) => {
      const label = radio.querySelector('.ik-segments__label')
      return {
        rect: rect(radio),
        title: radio.getAttribute('title'),
        checked: radio.getAttribute('aria-checked') === 'true',
        labelWidth: label.getBoundingClientRect().width,
        icon: !!radio.querySelector('svg'),
      }
    }),
  }
}, id)

async function at(width) {
  await page.setViewportSize({ width, height: 720 })
  await page.waitForTimeout(120)
}

function assertIconsAlone(one, id) {
  for (const radio of one.radios) {
    assert.ok(radio.icon, `${id}: the icon is drawn`)
    assert.ok(radio.rect[2] >= 36 && radio.rect[2] <= 36.5 && radio.rect[3] >= 36 && radio.rect[3] <= 36.5, `${id}: a 36px square, ${radio.rect}`)
    assert.ok(radio.labelWidth <= 1, `${id}: the label is not shown (${radio.labelWidth}px)`)
  }
  assert.ok(Math.abs(one.picker[3] - 36) <= 0.5, `${id}: the picker is a control's 36px, ${one.picker[3]}`)
  const chosen = one.radios.find(radio => radio.checked).rect
  assert.ok(chosen.every((v, i) => Math.abs(v - one.thumb[i]) <= 1), `${id}: the thumb ${one.thumb} is the chosen segment ${chosen}`)
}

test('iconOnly: each segment is its icon on a 36px square, named and titled by its label', { skip }, async () => {
  for (const width of [1280, 390]) {
    await at(width)
    const one = await seen('always')
    assertIconsAlone(one, `always at ${width}`)
    assert.deepEqual(one.radios.map(radio => radio.title), ['Rows', 'Cards', 'Table'])
    for (const name of ['Rows', 'Cards', 'Table']) assert.equal(await page.locator('#always').getByRole('radio', { name, exact: true }).count(), 1, `the radio named ${name}`)
  }
})

test('iconOnly="phone": icons alone up to 767px, the labels again on a wider screen', { skip }, async () => {
  for (const width of [390, 767]) {
    await at(width)
    const one = await seen('phone')
    assertIconsAlone(one, `phone at ${width}`)
    assert.deepEqual(one.radios.map(radio => radio.title), ['Rows', 'Cards', 'Table'])
  }
  for (const width of [768, 1280]) {
    await at(width)
    const one = await seen('phone')
    for (const radio of one.radios) {
      assert.ok(radio.labelWidth > 20, `phone at ${width}: the label is shown (${radio.labelWidth}px)`)
      assert.equal(radio.title, null, `phone at ${width}: no title over a visible label`)
    }
  }
  for (const name of ['Rows', 'Cards', 'Table']) assert.equal(await page.locator('#phone').getByRole('radio', { name, exact: true }).count(), 1, `the radio named ${name} at 1280`)
  await at(390)
  for (const name of ['Rows', 'Cards', 'Table']) assert.equal(await page.locator('#phone').getByRole('radio', { name, exact: true }).count(), 1, `the radio named ${name} at 390`)
})

test('iconOnly: a press and the arrows still choose; the thumb follows to the chosen square', { skip }, async () => {
  await at(390)
  await page.locator('#phone').getByRole('radio', { name: 'Table' }).click()
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(300)
  const one = await seen('phone')
  assert.deepEqual(one.radios.map(radio => radio.checked), [false, true, false])
  assertIconsAlone(one, 'phone after choosing Cards')
})

test('iconOnly: a small picker\'s icons are 36px too; a segment without an icon keeps its label, a count stays in the name and the title', { skip }, async () => {
  await at(390)
  const one = await seen('mixed')
  const [icon, word] = one.radios
  assert.ok(icon.rect[2] >= 36 && icon.rect[3] >= 36, `the icon segment is 36px square: ${icon.rect}`)
  assert.ok(word.rect[3] >= 36, `the word segment as tall: ${word.rect}`)
  assert.ok(word.labelWidth > 20 && word.title === null, 'the segment without an icon shows its word, untitled')
  assert.equal(await page.locator('#mixed').getByRole('radio', { name: 'Tokens, 4', exact: true }).count(), 1)
  assert.equal(icon.title, 'Tokens, 4', 'a count hidden with the label is in the title too')
  assert.equal(await page.locator('#mixed').getByRole('radio', { name: 'Invites', exact: true }).count(), 1)
})

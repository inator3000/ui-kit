import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A FormSection's geometry: a 45px band with the title on the 20px inset and
// the × glyph on it at the other side, the body 14px under the band and
// 20px from the edges; folded, a strip as tall as the band. A ListSection's
// frame has a 12px radius and its rows' text 14px in; the check at the end.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-form-section-page.mjs')
})
after(closeBrowser)

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const rect = selector => page.evaluate(s => document.querySelector(s).getBoundingClientRect().toJSON(), selector)

test('the band is 45px with the title on the inset and the × on it; the body 14px under, 20px in', { skip }, async () => {
  const section = await rect('#open')
  const inner = { left: section.left + 1, right: section.right - 1, top: section.top + 1 }
  const band = await rect('#open .ik-form-section__band')
  near(band.height, 45 + 1, 'the band is 45px plus its line')
  near(band.top, inner.top, 'at the top')
  const title = await rect('#open .ik-form-section__title')
  near(title.left - inner.left, 20, 'the title on the 20px inset')
  const glyph = await rect('#open .ik-form-section__remove svg')
  near(inner.right - glyph.right, 20, 'the × glyph on the inset at the other side')
  const field = await rect('#f1')
  near(field.top - band.bottom, 14, 'the body 14px under the band')
  near(field.left - inner.left, 20, 'the fields 20px in')
  near(section.bottom - 1 - (await rect('#open .ik-form-section__body')).bottom, 0)
  const bodyPaddingBottom = await page.evaluate(() => getComputedStyle(document.querySelector('#open .ik-form-section__body')).paddingBottom)
  assert.equal(bodyPaddingBottom, '20px')
})

test('folded, the strip is as tall as the band and says what goes', { skip }, async () => {
  const strip = await rect('#folded .ik-form-section__strip')
  const folded = await rect('#folded')
  near(strip.height, 45, 'the strip is the band\'s height')
  near(folded.height, 45 + 2, 'the folded section is the strip plus its border')
  assert.deepEqual(await page.evaluate(() => {
    const strip = document.querySelector('#folded .ik-form-section__strip')
    return [strip.querySelector('.ik-form-section__strip-text').textContent.replace(/\s+/g, ' ').trim(), strip.querySelector('button').textContent.trim()]
  }), ['Purchase will be removed · 4 values cleared', 'Undo'])
  await page.click('#open .ik-form-section__remove')
  await page.waitForTimeout(100)
  near((await rect('#open')).height, 45 + 2, 'the open one folds to the same')
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Undo', 'focus on Undo')
  await page.click('#open .ik-form-section__undo')
  await page.waitForTimeout(100)
  assert.ok((await rect('#open')).height > 100, 'unfolded again')
})

test('a ListSection\'s frame: 12px radius, rows 14px in, the check at the end; activating a row moves the check', { skip }, async () => {
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#list .ik-list-section__frame')).borderTopLeftRadius), '12px')
  const frame = await rect('#list .ik-list-section__frame')
  const tile = await rect('#row-a .ik-row__tile')
  near(tile.left - frame.left - 1, 14, 'the tile 14px in')
  const check = await rect('#row-b .ik-row__check')
  near(frame.right - 1 - check.right, 14, 'the check 14px from the other edge')
  near(check.width, 20, 'a 20px mark')
  assert.equal(await page.evaluate(() => document.querySelector('#row-b .ik-row__check').classList.contains('ik-row__check--on')), true)
  await page.click('#row-a-text')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => document.querySelector('#row-a .ik-row__check').classList.contains('ik-row__check--on')), true, 'the check moved')
  assert.equal(await page.evaluate(() => document.querySelector('#row-b .ik-row__check').classList.contains('ik-row__check--on')), false)
  const empty = await rect('#empty .ik-list-section__empty')
  const emptyFrame = await rect('#empty .ik-list-section__frame')
  near(empty.left - emptyFrame.left - 1, 0, 'the empty line is the frame\'s width')
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#empty .ik-list-section__empty')).paddingLeft), '14px')
  const search = await rect('#search')
  near(search.height, 36, 'a SearchInput is a control')
})

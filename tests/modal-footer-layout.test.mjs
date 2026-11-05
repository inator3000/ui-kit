import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A long form in a ModalCard keeps its actions in view (#112): the body
// scrolls, the footer stays under it, on the centred card as on the phone
// sheet. The body's side padding is public as --inator-modal-body-inset, so a
// row can run edge to edge without restating the kit's numbers.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/modal-footer-page.mjs')
})
after(closeBrowser)

async function open(width, height, options = {}) {
  await page.setViewportSize({ width, height })
  await page.evaluate((value) => window.show(value), options)
  await page.locator('.inator-modal-card').waitFor({ state: 'visible' })
  await page.waitForTimeout(450)
}

/** Scrolls the body to `to` ('top' or 'bottom') and measures Save. */
function measure(to) {
  return page.evaluate((where) => {
    const card = document.querySelector('.inator-modal-card')
    const body = card.querySelector('.n-card-content')
    body.scrollTop = where === 'top' ? 0 : body.scrollHeight
    const save = document.querySelector('#save')
    const box = save.getBoundingClientRect()
    const edge = card.getBoundingClientRect()
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    return {
      scrolls: body.scrollHeight > body.clientHeight + 1,
      scrollTop: body.scrollTop,
      inCard: box.top >= edge.top && box.bottom <= edge.bottom,
      inViewport: box.top >= 0 && box.bottom <= window.innerHeight,
      reachable: save.contains(hit),
      footerTop: save.closest('.inator-modal-footer').getBoundingClientRect().top,
    }
  }, to)
}

function assertInView(seen, where) {
  assert.ok(seen.scrolls, 'the form is taller than the card')
  assert.ok(seen.inCard, `Save is inside the card, body at the ${where}`)
  assert.ok(seen.inViewport, `Save is on screen, body at the ${where}`)
  assert.ok(seen.reachable, `nothing covers Save, body at the ${where}`)
}

test('at 1280 px a long form keeps Save in the card, scrolled to the top and to the bottom', { skip }, async () => {
  await open(1280, 800)
  assertInView(await measure('top'), 'top')
  assertInView(await measure('bottom'), 'bottom')
})

test('at 1280 px the body scrolls and the footer does not', { skip }, async () => {
  await open(1280, 800)
  const top = await measure('top')
  const bottom = await measure('bottom')
  assert.ok(bottom.scrollTop > 0, 'the body scrolled')
  assert.equal(bottom.footerTop, top.footerTop)
})

// A short form looks as it did when the footer ended the body: one divider
// 22px under the last field, the actions 16px under it, and 20px (16px at
// 640px and below) under the actions.
for (const [width, under] of [[1280, 20], [600, 16]]) {
  test(`at ${width} px a short form keeps one divider and the footer's spacing`, { skip }, async () => {
    await open(width, 740, { fields: 3, mobileSheet: false })
    const seen = await page.evaluate(() => {
      const card = document.querySelector('.inator-modal-card')
      const fields = card.querySelectorAll('.inator-form-field')
      const field = fields[fields.length - 1].getBoundingClientRect()
      const save = document.querySelector('#save').getBoundingClientRect()
      const dividers = [...card.querySelectorAll('*')]
        .filter((node) => parseFloat(getComputedStyle(node).borderTopWidth) > 0 && getComputedStyle(node).borderTopStyle !== 'none')
        .map((node) => node.getBoundingClientRect().top)
        .filter((top) => top >= field.bottom && top < save.top - 1)
      return {
        dividers: dividers.length,
        above: Math.round(dividers[0] - field.bottom),
        below: Math.round(save.top - dividers[0] - 1),
        under: Math.round(card.getBoundingClientRect().bottom - parseFloat(getComputedStyle(card).borderBottomWidth) - save.bottom),
      }
    })
    assert.deepEqual(seen, { dividers: 1, above: 22, below: 16, under })
  })
}

test('a footer the application fills by Teleport is pinned too', { skip }, async () => {
  await open(1280, 800, { footer: 'teleport' })
  assert.equal(await page.locator('#footer-target #save').count(), 1)
  assertInView(await measure('top'), 'top')
})

test('#footer content that renders nothing leaves no footer bar', { skip }, async () => {
  for (const footer of ['empty', 'none']) {
    await open(1280, 800, { footer })
    const seen = await page.evaluate(() => {
      const card = document.querySelector('.inator-modal-card')
      return { bar: card.querySelectorAll('.n-card__footer').length, bottom: getComputedStyle(card.querySelector('.n-card-content')).paddingBottom }
    })
    assert.deepEqual(seen, { bar: 0, bottom: '20px' }, footer)
  }
})

// [viewport width, mobileSheet, expected inset]: the card, the sheet, and
// both at 640px and below.
const insets = [
  [1280, true, '22px'],
  [700, false, '22px'],
  [700, true, '18px'],
  [600, false, '16px'],
  [390, true, '16px'],
]
for (const [width, mobileSheet, inset] of insets) {
  test(`at ${width} px ${mobileSheet && width <= 767 ? 'the sheet' : 'the card'} has a body inset of ${inset}, and a row can run edge to edge`, { skip }, async () => {
    await open(width, 740, { mobileSheet })
    const seen = await page.evaluate(() => {
      const card = document.querySelector('.inator-modal-card')
      const body = card.querySelector('.n-card-content')
      const edge = body.getBoundingClientRect()
      const row = document.querySelector('#bleed').getBoundingClientRect()
      return {
        inset: getComputedStyle(card).getPropertyValue('--inator-modal-body-inset').trim(),
        padding: getComputedStyle(body).paddingLeft,
        left: row.left - edge.left,
        right: edge.left + body.clientWidth - row.right,
      }
    })
    assert.deepEqual(seen, { inset, padding: inset, left: 0, right: 0 })
  })
}

test('at 390 px the sheet keeps its footer under the body, as before', { skip }, async () => {
  await open(390, 740)
  const top = await measure('top')
  assertInView(top, 'top')
  const bottom = await measure('bottom')
  assertInView(bottom, 'bottom')
  assert.equal(bottom.footerTop, top.footerTop)
  const footer = await page.evaluate(() => {
    const bar = document.querySelector('.inator-modal-card--sheet .n-card__footer')
    const style = getComputedStyle(bar)
    return { holdsSave: !!bar.querySelector('#save'), padding: style.padding, divider: style.borderTopWidth }
  })
  assert.deepEqual(footer, { holdsSave: true, padding: '12px 18px', divider: '1px' })
})

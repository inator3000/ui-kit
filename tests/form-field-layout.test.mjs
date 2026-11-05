import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A FormField group puts its caption in a <legend>, which is not a flex
// item, so the field's gap never reached it: ui-kit 1.2.0 left 0px between
// "Others" and its role picker where every other caption has 6px, and apps
// added the padding themselves (familyinator3000, thinginator3000; #115).
// Distances are layout, so these run in Chromium against the built package.
let page
before(async () => {
  if (!skip) page = await openPage('../fixtures/form-field-group-page.mjs')
})
after(closeBrowser)

/** Vertical distances in the plain field and the group, in px. */
async function gaps(width) {
  await page.setViewportSize({ width, height: 800 })
  return page.evaluate(async () => {
    await document.fonts.ready
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    // Where the caption's own text ends: its box less any bottom padding, so
    // the gap is measured the same way whichever box carries the space.
    const captionBottom = (selector) => {
      const caption = document.querySelector(`${selector} > .inator-form-field__label`)
      return caption.getBoundingClientRect().bottom - parseFloat(getComputedStyle(caption).paddingBottom)
    }
    const round = value => Math.round(value * 10) / 10
    return {
      plainCaption: round(box('#plain-control').top - captionBottom('#plain')),
      plainError: round(box('#plain .inator-form-field__error').top - box('#plain-control').bottom),
      groupCaption: round(box('#group-picker').top - captionBottom('#group')),
      groupInner: [
        round(box('#group-search').top - box('#group-picker').bottom),
        round(box('#group-done').top - box('#group-search').bottom),
      ],
      groupError: round(box('#group .inator-form-field__error').top - box('#group-done').bottom),
    }
  })
}

for (const width of [1280, 390]) {
  test(`at ${width} px a group's caption is as far from its first control as a plain field's`, { skip }, async () => {
    const { plainCaption, groupCaption } = await gaps(width)
    assert.equal(plainCaption, 6)
    assert.equal(groupCaption, plainCaption)
  })

  test(`at ${width} px the controls of a group sit 10px apart and its error 6px under, as a plain field's`, { skip }, async () => {
    const { groupInner, groupError, plainError } = await gaps(width)
    assert.deepEqual(groupInner, [10, 10])
    assert.equal(plainError, 6)
    assert.equal(groupError, plainError)
  })
}

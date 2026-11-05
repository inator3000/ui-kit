import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// How far apart a header's phone actions sit is layout, so this runs in
// Chromium against the built package. The page opens at a phone's width, so the
// chip and the menu mount in their phone render rather than switching to it
// while the test measures.
let page
before(async () => {
  if (!skip) page = await openPage('../fixtures/page-header-page.mjs', { viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

// familyinator3000's People header put its sort chip and its ⋮ menu edge to
// edge on a phone (2026-10-21): the phone actions had no gap, the desktop
// actions have 8 px.
test('on a phone the header actions keep the desktop row’s 8 px apart', { skip }, async () => {
  const { chip, menu } = await page.evaluate(async () => {
    await window.show({ width: 334 })
    await document.fonts.ready
    // The buttons are the laid-out flex items: the menu's phone trigger wraps its
    // button in a `display: contents` span, which has no box of its own.
    const actions = document.querySelector('.ak-page-header__mobile-actions')
    const [chip, menu] = [...actions.querySelectorAll('button')].map((element) =>
      element.getBoundingClientRect().toJSON(),
    )
    return { chip, menu }
  })
  assert.ok(chip.width > 0 && menu.width > 0, 'both phone actions are shown')
  assert.ok(Math.abs(menu.left - chip.right - 8) < 0.5, `gap ${menu.left - chip.right}px`)
  assert.ok(Math.abs((chip.top + chip.bottom) / 2 - (menu.top + menu.bottom) / 2) < 1, 'one row')
})

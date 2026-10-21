import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// How far apart a header's phone actions sit is layout, so this runs in
// Chromium against the built package.
let page
before(async () => {
  if (!skip) page = await openPage('../fixtures/page-header-page.mjs')
})
after(closeBrowser)

// familyinator3000's People header put its sort chip and its ⋮ menu edge to
// edge on a phone (2026-10-21): the phone actions had no gap, the desktop
// actions have 8 px.
test('on a phone the header actions keep the desktop row’s 8 px apart', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 800 })
  const { chip, menu } = await page.evaluate(async () => {
    await window.show({ width: 334 })
    await document.fonts.ready
    const actions = document.querySelector('.ak-page-header__mobile-actions')
    const [chip, menu] = [...actions.children].map((element) => element.getBoundingClientRect().toJSON())
    return { chip, menu }
  })
  assert.ok(chip.width > 0 && menu.width > 0, 'both phone actions are shown')
  assert.ok(Math.abs(menu.left - chip.right - 8) < 0.5, `gap ${menu.left - chip.right}px`)
  assert.ok(Math.abs((chip.top + chip.bottom) / 2 - (menu.top + menu.bottom) / 2) < 1, 'one row')
})

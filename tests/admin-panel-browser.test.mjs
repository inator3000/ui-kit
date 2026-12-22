import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// Settings → Admin on a phone and a desktop: every account row keeps its
// chips and its ⋮ inside the card, a long name gives way (ellipsis) instead
// of pushing them out or the page sideways, and a hashed invite's masked
// code stands whole beside its note.
after(closeBrowser)

for (const width of [390, 1280]) {
  test(`at ${width}px the account rows keep their chips and menu inside the card`, { skip }, async () => {
    const page = await openPage('../fixtures/admin-panel-page.mjs', { viewport: { width, height: 900 } })
    await page.waitForSelector('[data-admin-user="sam"]')
    const layout = await page.evaluate(() => {
      const box = node => node.getBoundingClientRect()
      const rows = [...document.querySelectorAll('[data-admin-user]')].map((row) => {
        const card = box(row.closest('.ik-admin-users'))
        const parts = [...row.querySelectorAll('.ik-admin-user__chips > *, .ik-account-identity .ik-chip, .ik-action-menu__trigger')].map(box)
        const name = row.querySelector('.ik-account-identity__name')
        return {
          user: row.dataset.adminUser,
          inside: parts.every(part => part.left >= card.left - 0.5 && part.right <= card.right + 0.5),
          parts: parts.length,
          nameClipped: name.scrollWidth > name.clientWidth,
          nameFits: box(name).right <= Math.min(...parts.map(part => part.left)) + 0.5,
        }
      })
      const chip = document.querySelector('[data-invite-id="i1"] .ik-credential-row__main > *')
      return {
        rows,
        pageScrolls: document.documentElement.scrollWidth > window.innerWidth,
        masked: chip.textContent.trim(),
        maskedClipped: chip.scrollWidth > chip.clientWidth,
      }
    })
    await page.close()

    assert.equal(layout.pageScrolls, false, 'the page does not scroll sideways')
    for (const row of layout.rows) {
      assert.ok(row.inside, `${row.user}: chips and ⋮ inside the card: ${JSON.stringify(row)}`)
      assert.ok(row.nameFits, `${row.user}: the name stops before the chips: ${JSON.stringify(row)}`)
    }
    assert.equal(layout.rows.find(row => row.user === 'jordan').parts, 2, 'jordan: the admin chip and ⋮')
    if (width === 390) assert.ok(layout.rows.find(row => row.user.startsWith('a-rather')).nameClipped, 'the long name is cut, not wrapped out')
    assert.equal(layout.masked, 'THING-••••-••••-K7Q2')
    assert.equal(layout.maskedClipped, false, 'the masked code stands whole')
  })
}

// The row's ⋮ is off while its request is out, and the browser takes the focus off it.
async function openRowMenu(row, panel = {}) {
  const page = await openPage('../fixtures/admin-panel-page.mjs', { viewport: { width: 1280, height: 900 } })
  await page.evaluate(options => Object.assign(window.adminPanel, options), panel)
  const more = page.locator(`[data-admin-user="${row}"] .ik-action-menu__trigger`)
  await more.focus()
  await page.keyboard.press('Enter')
  return { page, more, choose: name => page.getByRole('menuitem', { name }).press('Enter') }
}
const LONG_NAME = 'a-rather-long-username-that-will-not-fit-a-phone'
const focused = more => more.evaluate(button => document.activeElement === button)
// Focused, with the ring the keyboard leaves on it.
const ringed = more => more.evaluate(button => document.activeElement === button && button.matches(':focus-visible'))

for (const askTokens of [false, true]) {
  test(`a reset code closed has the focus back on the ⋮ it was asked from${askTokens ? ', the API tokens asked about first' : ''}`, { skip }, async () => {
    const { page, more, choose } = await openRowMenu('sam', { askTokens })
    await choose('Reset password')
    if (askTokens) await page.getByRole('button', { name: 'Create' }).press('Enter')
    await page.waitForSelector('dialog[open] [data-reset-code]')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-reset-code]', { state: 'detached' })
    await settled(page, 60)
    const back = await ringed(more)
    await page.close()
    assert.equal(back, true)
  })
}

for (const [what, row, action, panel] of [
  ['an account made an admin', 'sam', 'Make admin', {}],
  ['an account enabled', LONG_NAME, /^Enable/, {}],
  ['a reset refused', 'sam', 'Reset password', { refuse: true }],
]) {
  test(`${what} has the focus back on the row's ⋮`, { skip }, async () => {
    const { page, more, choose } = await openRowMenu(row, { ...panel, hold: true })
    await choose(action)
    await page.waitForSelector(`[data-admin-user="${row}"] .ik-action-menu__trigger:disabled`)
    await page.evaluate(() => window.answerHeld())
    await page.waitForSelector(`[data-admin-user="${row}"] .ik-action-menu__trigger:enabled`)
    await settled(page, 60)
    const back = await ringed(more)
    await page.close()
    assert.equal(back, true)
  })
}

test('focus moved elsewhere while a row is busy, or as a reset code closes, stays there', { skip }, async () => {
  const { page, more, choose } = await openRowMenu('sam', { hold: true })
  const other = page.locator('[data-admin-user="jordan"] .ik-action-menu__trigger')
  await choose('Make admin')
  await page.waitForSelector('[data-admin-user="sam"] .ik-action-menu__trigger:disabled')
  await other.focus()
  await page.evaluate(() => { window.adminPanel.hold = false; window.answerHeld() })
  await page.waitForSelector('[data-admin-user="sam"] .ik-action-menu__trigger:enabled')
  await settled(page, 60)
  const whileBusy = await focused(other)

  await more.focus()
  await page.keyboard.press('Enter')
  await choose('Reset password')
  await page.waitForSelector('dialog[open] [data-reset-code]')
  // The application's own control takes the focus the moment the dialog is gone.
  await other.evaluate((button) => {
    new MutationObserver((_, observer) => {
      if (document.querySelector('[data-reset-code]')) return
      observer.disconnect()
      button.focus()
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-reset-code]', { state: 'detached' })
  await settled(page, 60)
  const afterCode = await focused(other)
  await page.close()
  assert.deepEqual({ whileBusy, afterCode }, { whileBusy: true, afterCode: true })
})

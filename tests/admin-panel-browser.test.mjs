import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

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

test('a reset code closed has the focus back on the ⋮ it was asked from', { skip }, async () => {
  const page = await openPage('../fixtures/admin-panel-page.mjs', { viewport: { width: 1280, height: 900 } })
  const more = page.locator('[data-admin-user="sam"] .ik-action-menu__trigger')
  await more.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: 'Reset password' }).press('Enter')
  await page.waitForSelector('dialog[open] [data-reset-code]')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-reset-code]', { state: 'detached' })
  const back = await more.evaluate(async (button) => {
    await new Promise(resolve => setTimeout(resolve, 60))
    return document.activeElement === button
  })
  await page.close()
  assert.equal(back, true)
})

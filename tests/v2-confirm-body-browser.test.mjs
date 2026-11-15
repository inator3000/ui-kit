import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A question asked from code can carry rich words (the multiselect's
// Delete names what goes as a list): `useConfirmAction`'s `body` renders in
// the dialog in place of `content`, which stays the plain text; the dialog
// is described by them, and Delete still answers true.
after(closeBrowser)

const shown = page => page.evaluate(() => {
  const dialog = document.querySelector('dialog.ik-confirm[open]')
  const content = dialog?.querySelector('.ik-confirm__content')
  return dialog && {
    items: [...content.querySelectorAll('li')].map(li => li.textContent),
    bold: content.querySelector('strong')?.textContent ?? null,
    text: content.textContent.trim(),
    describedBy: document.getElementById(dialog.getAttribute('aria-describedby'))?.isSameNode(content) ?? false,
  }
})

test('a body renders as elements in the dialog, and the answer still comes back', { skip }, async () => {
  const page = await openPage('../fixtures/v2-confirm-body-page.mjs')
  await page.evaluate(() => { void window.ask() })
  await page.waitForTimeout(300)
  assert.deepEqual(await shown(page), {
    items: ['Lamp', 'Desk', 'Chair'],
    bold: 'Lamp',
    text: 'These disappear from your things:LampDeskChair',
    describedBy: true,
  })
  await page.locator('dialog.ik-confirm[open]').getByRole('button', { name: 'Delete', exact: true }).click()
  await page.waitForTimeout(300)
  assert.deepEqual(await page.evaluate(() => window.answers), [true])
  await page.evaluate(() => { void window.askPlain() })
  await page.waitForTimeout(300)
  const plain = await shown(page)
  assert.equal(plain.text, 'Plain words.', 'content alone shows as before')
  assert.equal(plain.describedBy, true)
  await page.close()
})

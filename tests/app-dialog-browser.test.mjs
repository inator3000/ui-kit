import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// `useDialog` from `@inator3000/ui-kit/v2` (2.76.0): an application that draws
// its own dialog (healthinator's full-screen ECG viewer) gets what the kit's
// dialogs get. It opens on the top layer with the page inert and not
// overscrolling, Escape asks its owner (`dismiss`) instead of closing it,
// a kit `Modal` opened from it stands over it and an Escape there closes
// that one alone, and the focus goes back to the opener on close.
after(closeBrowser)

const fixture = '../fixtures/app-dialog-page.mjs'

const look = page => page.evaluate(() => {
  const own = document.querySelector('#own')
  const kit = document.querySelector('dialog.ik-modal')
  return {
    own: own.open && own.matches(':modal'),
    kit: Boolean(kit?.open),
    overscroll: document.documentElement.style.overscrollBehaviorY,
    dismissed: window.state.dismissed,
    focus: document.activeElement?.id ?? '',
  }
})

test('an application dialog on useDialog opens modally, holds the page, and Escape goes to its owner', { skip }, async () => {
  const page = await openPage(fixture, { viewport: { width: 412, height: 915 } })
  await page.click('#open')
  await settled(page, 300)
  assert.deepEqual(await look(page), { own: true, kit: false, overscroll: 'none', dismissed: 0, focus: 'own-kit' })

  await page.click('#own-kit')
  await settled(page, 300)
  assert.equal((await look(page)).kit, true)
  await page.keyboard.press('Escape')
  await settled(page, 300)
  assert.deepEqual(await look(page), { own: true, kit: false, overscroll: 'none', dismissed: 0, focus: 'own-kit' })

  await page.keyboard.press('Escape')
  await settled(page, 300)
  assert.deepEqual(await look(page), { own: false, kit: false, overscroll: '', dismissed: 1, focus: 'open' })
  await page.close()
})

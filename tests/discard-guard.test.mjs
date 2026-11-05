import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A form with unsaved changes must not vanish on a stray Escape, a click on
// the dim area, the close button or a swipe of the sheet: thinginator's
// Thing form lost everything typed that way (audit C2, Misaka 19969: «в усіх
// апках так»). With `dirty`, ModalCard and ResponsiveDrawer ask "Discard
// changes?" first. Real keys, clicks and the real focus trap: Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/discard-guard-page.mjs')
})
after(closeBrowser)

const settle = () => page.waitForTimeout(450)

async function open(surface, { width = 1280, dirty = true, prompt } = {}) {
  await page.setViewportSize({ width, height: 800 })
  await page.evaluate(() => Object.assign(window.state, { modal: false, drawer: false, bare: false }))
  await settle()
  await page.evaluate(([surface, dirty, prompt]) => {
    Object.assign(window.state, { dirty, prompt, [surface]: true })
  }, [surface, dirty, prompt])
  await settle()
}

const isOpen = surface => page.evaluate(surface => window.state[surface], surface)

/** The title of the confirmation asking about unsaved changes, if one is open. */
const question = () => page.evaluate(() => document.querySelector('.inator-confirm-dialog__title')?.textContent.trim() ?? null)

async function answer(label) {
  await page.locator('.inator-confirm-dialog').getByRole('button', { name: label, exact: true }).click()
  await settle()
}

async function clickMask() {
  // The top-left corner is outside the centred card and the right drawer.
  await page.mouse.click(5, 5)
  await settle()
}

async function swipeDown(handleSelector) {
  await page.evaluate((selector) => {
    const handle = document.querySelector(selector)
    const fire = (type, y) => handle.dispatchEvent(new PointerEvent(type, {
      bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 100, clientY: y,
    }))
    fire('pointerdown', 300)
    fire('pointermove', 360)
    fire('pointerup', 420)
  }, handleSelector)
  await settle()
}

const surfaces = [
  { surface: 'modal', field: '#modal-name', cancel: '#modal-cancel', save: '#modal-save', close: '.inator-modal-card .n-base-close' },
  { surface: 'drawer', field: '#drawer-name', cancel: '#drawer-cancel', save: '#drawer-save', close: '.inator-responsive-drawer .n-base-close' },
]

for (const { surface, field, cancel, save, close } of surfaces) {
  const ways = {
    Escape: async () => { await page.focus(field); await page.keyboard.press('Escape'); await settle() },
    'a click on the mask': clickMask,
    'the close button': async () => { await page.click(close); await settle() },
    Cancel: async () => { await page.click(cancel); await settle() },
  }

  for (const [way, dismiss] of Object.entries(ways)) {
    test(`${surface}: with unsaved changes, ${way} asks first; Keep editing keeps the form, Discard closes it`, { skip }, async () => {
      await open(surface)
      await dismiss()
      assert.equal(await question(), 'Discard changes?')
      assert.equal(await isOpen(surface), true, 'still open while the question is asked')

      await answer('Keep editing')
      assert.equal(await question(), null)
      assert.equal(await isOpen(surface), true, 'Keep editing keeps the form')

      await dismiss()
      await answer('Discard')
      assert.equal(await isOpen(surface), false, 'Discard closes it')
    })
  }

  test(`${surface}: without unsaved changes, Escape and Cancel close at once`, { skip }, async () => {
    await open(surface, { dirty: false })
    await ways.Escape()
    assert.equal(await question(), null)
    assert.equal(await isOpen(surface), false)

    await open(surface, { dirty: false })
    await ways.Cancel()
    assert.equal(await isOpen(surface), false)
  })

  test(`${surface}: Save closes a dirty form without asking`, { skip }, async () => {
    await open(surface)
    await page.click(save)
    await settle()
    assert.equal(await question(), null)
    assert.equal(await isOpen(surface), false)
  })

  test(`${surface}: Escape on the question answers it and leaves the form open`, { skip }, async () => {
    await open(surface)
    await ways.Escape()
    assert.equal(await question(), 'Discard changes?')
    await page.keyboard.press('Escape')
    await settle()
    assert.equal(await question(), null)
    assert.equal(await isOpen(surface), true)
  })
}

test('the phone sheet swiped down with unsaved changes asks, springs back, and closes on Discard', { skip }, async () => {
  await open('modal', { width: 390 })
  await swipeDown('.inator-modal-card__heading')
  assert.equal(await question(), 'Discard changes?')
  assert.equal(await isOpen('modal'), true)
  const drag = await page.evaluate(() => document.querySelector('.inator-modal-card').style.getPropertyValue('--inator-sheet-drag'))
  assert.equal(drag, '', 'the sheet sprang back')

  await answer('Discard')
  assert.equal(await isOpen('modal'), false)
})

test('the bottom drawer swiped down with unsaved changes asks first', { skip }, async () => {
  await open('drawer', { width: 390 })
  await swipeDown('.inator-responsive-drawer__header')
  assert.equal(await question(), 'Discard changes?')
  assert.equal(await isOpen('drawer'), true)
  await answer('Keep editing')
  assert.equal(await isOpen('drawer'), true)
})

test('the application words the question', { skip }, async () => {
  await open('modal', { prompt: { title: 'Discard this thing?', confirmLabel: 'Discard thing' } })
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await question(), 'Discard this thing?')
  await answer('Discard thing')
  assert.equal(await isOpen('modal'), false)
})

test('leaving the page while a dirty form is open asks the browser; a clean or closed one does not', { skip }, async () => {
  const cancelled = () => page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  })
  await open('modal')
  assert.equal(await cancelled(), true)
  await page.evaluate(() => { window.state.dirty = false })
  assert.equal(await cancelled(), false)
  await page.evaluate(() => { window.state.dirty = true; window.state.modal = false })
  await settle()
  assert.equal(await cancelled(), false)
})

test('without a dialog provider the browser\'s own confirm asks', { skip }, async () => {
  const asked = []
  const onDialog = async (dialog) => {
    asked.push(dialog.message())
    await (asked.length === 1 ? dialog.dismiss() : dialog.accept())
  }
  page.on('dialog', onDialog)
  try {
    await open('bare')
    await page.keyboard.press('Escape')
    await settle()
    assert.equal(await isOpen('bare'), true, 'dismissed: kept')
    await page.keyboard.press('Escape')
    await settle()
    assert.equal(await isOpen('bare'), false, 'accepted: closed')
    assert.match(asked[0], /^Discard changes\?/)
  } finally {
    page.off('dialog', onDialog)
  }
})

test('a routed editor with route: true asks before the router leaves it or moves it to another path, not for a query', { skip }, async () => {
  const routed = await openPage('../fixtures/discard-guard-route-page.mjs')
  const where = () => routed.evaluate(() => window.router.currentRoute.value.fullPath)
  const go = async (path) => {
    await routed.evaluate((path) => { void window.router.push(path) }, path)
    await routed.waitForTimeout(450)
  }
  const asked = () => routed.evaluate(() => document.querySelector('.inator-confirm-dialog__title')?.textContent.trim() ?? null)
  const reply = async (label) => {
    await routed.locator('.inator-confirm-dialog').getByRole('button', { name: label, exact: true }).click()
    await routed.waitForTimeout(450)
  }
  try {
    await go('/classes/a')
    await go('/things')
    assert.equal(await where(), '/things', 'clean: no question')

    await go('/classes/a')
    await routed.evaluate(() => { window.state.dirty = true })
    await go('/things')
    assert.equal(await asked(), 'Discard changes?')
    await reply('Keep editing')
    assert.equal(await where(), '/classes/a')

    await go('/classes/a?tab=slots')
    assert.equal(await asked(), null, 'a query change does not ask')
    assert.equal(await where(), '/classes/a?tab=slots')

    await go('/classes/b')
    assert.equal(await asked(), 'Discard changes?')
    await reply('Discard')
    assert.equal(await where(), '/classes/b')
  } finally {
    await routed.close()
  }
})

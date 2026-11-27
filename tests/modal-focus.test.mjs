import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Where focus is once a ModalCard has opened decides where Tab and a screen
// reader start. naive's focus trap looks for a control as the dialog starts
// to open; familyinator3000's family editor (its form arrives after the
// dialog) and its delete confirmation over the form were left with focus on
// the trap's sentinel, outside every card (ui-kit #115). Real focus and the
// real trap, so these run in Chromium.
let page
const warnings = []
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/modal-focus-page.mjs')
  page.on('console', (message) => { if (message.type() === 'warning') warnings.push(message.text()) })
})
after(closeBrowser)

/** The focused element: its id and its dialog's name, or the dialog itself. */
function focused() {
  return page.evaluate(() => {
    const active = document.activeElement
    const card = active?.closest('.inator-modal-card')
    const by = card?.getAttribute('aria-labelledby')
    const title = card?.getAttribute('aria-label') ?? (by && document.getElementById(by)?.textContent.trim())
    if (active === card) return `dialog: ${title}`
    return active?.id ? `#${active.id}${card ? ` in ${title}` : ''}` : `${active?.tagName} outside every dialog`
  })
}

// Until no dialog is entering or leaving and nothing moves, then two frames
// for the card's own move of focus. A fixed wait checked a loaded runner's
// dialogs mid-transition.
async function settle() {
  await page.waitForFunction(() => !document.querySelector('[class*="-enter-active"], [class*="-leave-active"]')
    && document.getAnimations().length === 0, null, { timeout: 10_000 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

/** Start from the page, both dialogs closed, focus on the page's button. */
async function reset(width, state) {
  await page.setViewportSize({ width, height: 800 })
  await page.evaluate(() => { Object.assign(window.state, { editing: false, confirming: false }) })
  await settle()
  await page.evaluate((state) => {
    Object.assign(window.state, { loaded: true, ownFocus: false, afterEnter: [] }, state)
    document.getElementById('page-button').focus()
  }, state)
}

async function set(state) {
  await page.evaluate((state) => { Object.assign(window.state, state) }, state)
  await settle()
}

for (const width of [1280, 390]) {
  test(`at ${width} px a dialog whose form arrives after it opened moves focus to the form's first field`, { skip }, async () => {
    await reset(width, { loaded: false })
    await set({ editing: true })
    // Nothing in the body to focus yet: the dialog itself has it, not its
    // footer's Delete and not the trap's sentinel.
    assert.equal(await focused(), 'dialog: Edit family')

    await set({ loaded: true })
    assert.equal(await focused(), '#place in Edit family')
  })

  test(`at ${width} px a confirmation opened over a form takes the focus, and gives it back when it closes`, { skip }, async () => {
    await reset(width)
    await set({ editing: true })
    assert.equal(await focused(), '#place in Edit family')

    await set({ confirming: true })
    assert.equal(await focused(), 'dialog: Delete this family?')

    await set({ confirming: false })
    assert.equal(await focused(), '#place in Edit family')
  })
}

test('a form arriving under a confirmation leaves the focus in the confirmation, then takes it when that closes', { skip }, async () => {
  await reset(1280, { loaded: false })
  await set({ editing: true })
  await set({ confirming: true })
  assert.equal(await focused(), 'dialog: Delete this family?')

  await set({ loaded: true })
  assert.equal(await focused(), 'dialog: Delete this family?')

  await set({ confirming: false })
  assert.equal(await focused(), '#place in Edit family')
})

// On a slow machine the confirmation can open before the form's dialog is in:
// focus was still on naive's sentinel then, and naive gives focus back twice
// as the confirmation goes, the second time from the form's first field to
// that sentinel, which its trap sent on to the form's last field.
test('a confirmation opened while the form is still opening gives the form its first field back', { skip }, async () => {
  for (const loaded of [true, false]) {
    await reset(1280, { loaded })
    await page.evaluate(() => { window.state.editing = true })
    await set({ confirming: true })
    assert.equal(await focused(), 'dialog: Delete this family?')
    await set({ loaded: true })
    await set({ confirming: false })
    assert.equal(await focused(), '#place in Edit family', `form ${loaded ? 'there' : 'loading'} as it opened`)
  }
})

// naive puts a dialog into the page once, on its first show, and stacks it
// by z-index: a confirmation first shown on its own sits before the form in
// the page, yet over it once opened from the form (Rei #116 r1).
test('a confirmation shown once on its own before still takes the focus over a form', { skip }, async () => {
  for (const loaded of [true, false]) {
    // A fresh page: the confirmation has not been shown yet.
    await page.close()
    page = await openPage('../fixtures/modal-focus-page.mjs')
    await page.evaluate(() => document.getElementById('page-button').focus())
    await set({ confirming: true })
    assert.equal(await focused(), 'dialog: Delete this family?')
    await set({ confirming: false })

    await set({ loaded, editing: true })
    await set({ confirming: true })
    assert.equal(await focused(), 'dialog: Delete this family?', `form ${loaded ? 'there' : 'loading'}`)
  }
})

test('a control the user moved to before the form arrived keeps the focus', { skip }, async () => {
  await reset(1280, { loaded: false })
  await set({ editing: true })
  await page.evaluate(() => document.getElementById('done').focus())

  await set({ loaded: true })
  assert.equal(await focused(), '#done in Edit family')
})

// The kit's own credential dialogs turn naive's auto-focus off and focus
// their first field themselves; the card leaves such a dialog alone.
test("a dialog with naive's auto-focus off keeps the focus where the application put it", { skip }, async () => {
  await reset(1280, { loaded: false, ownFocus: true })
  await set({ editing: true })
  await set({ loaded: true })
  assert.equal(await focused(), '#page-button')
})

// An application may still focus something of its own once the dialog is in:
// its listener runs after the kit's focus, and Vue does not warn about a
// listener that fell through next to the kit's.
test("an application's after-enter runs after the kit moved focus in, without a warning", { skip }, async () => {
  warnings.length = 0
  await reset(1280, { loaded: false })
  await set({ editing: true })
  assert.deepEqual(await page.evaluate(() => window.state.afterEnter), ['dialog'])
  await reset(1280)
  await set({ editing: true })
  assert.deepEqual(await page.evaluate(() => window.state.afterEnter), ['#place'])
  assert.deepEqual(warnings.filter(text => /after-?enter/i.test(text)), [])
})

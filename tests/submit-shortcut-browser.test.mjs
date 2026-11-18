import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Ctrl+Enter (⌘+Enter on a Mac) does what a form's or a dialog's main
// button does from anywhere in it: a text area too, where Shift+Enter stays
// a new line. A disabled or busy button and a dialog whose only action is
// a danger one (Delete) do nothing. The frames install it: the fixture is
// only the v2 AppScaffold with a form and a kit Modal.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/submit-shortcut-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

async function done() {
  return page.evaluate(() => window.done.splice(0))
}

async function openDialog(kind) {
  await page.evaluate((kind) => window.open(kind), kind)
  await page.locator('dialog[open]').waitFor()
}

async function closeDialog() {
  await page.evaluate(() => window.open(''))
  await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {})
  await page.waitForFunction(() => !document.querySelector('dialog[open]'))
}

test('Ctrl+Enter and ⌘+Enter in a page form submit it, from its text area too', { skip }, async () => {
  await page.locator('#page-note').click()
  await page.keyboard.type('first line')
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('second')
  assert.deepEqual(await done(), [], 'Shift+Enter is a new line')
  assert.equal(await page.locator('#page-note').inputValue(), 'first line\nsecond')
  await page.keyboard.press('Control+Enter')
  assert.deepEqual(await done(), ['page-form'])
  await page.keyboard.press('Meta+Enter')
  assert.deepEqual(await done(), ['page-form'])
  assert.equal(await page.locator('#page-note').inputValue(), 'first line\nsecond', 'no new line from the shortcut')
})

test("in a dialog's form whose Save is in the footer, takes that Save", { skip }, async () => {
  await openDialog('form')
  await page.locator('#dialog-notes').click()
  await page.keyboard.press('Control+Enter')
  await page.locator('#dialog-name').click()
  await page.keyboard.press('Control+Enter')
  assert.deepEqual(await done(), ['save:form', 'save:form'])
  await closeDialog()
})

test('in a dialog with no form, from a field or a footer button, takes its primary button', { skip }, async () => {
  await openDialog('plain')
  await page.locator('#dialog-name').click()
  await page.keyboard.press('Control+Enter')
  await page.locator('#dialog-cancel').focus()
  await page.keyboard.press('Meta+Enter')
  assert.deepEqual(await done(), ['save:plain', 'save:plain'])
  await closeDialog()
})

test('does nothing while Save is busy, nor for a dialog whose only action is Delete', { skip }, async () => {
  await openDialog('busy')
  await page.locator('#dialog-name').click()
  await page.keyboard.press('Control+Enter')
  assert.deepEqual(await done(), [])
  await closeDialog()
  await openDialog('danger')
  await page.locator('#dialog-name').click()
  await page.keyboard.press('Control+Enter')
  assert.deepEqual(await done(), [])
  await closeDialog()
})

test("a form's submit button in the footer through form= submits it; busy or a danger one, nothing", { skip }, async () => {
  await openDialog('linked')
  await page.locator('#dialog-notes').click()
  await page.keyboard.press('Control+Enter')
  assert.deepEqual(await done(), ['dialog-form-submit:dialog-linked'])
  await closeDialog()
  for (const kind of ['linked-busy', 'linked-danger']) {
    await openDialog(kind)
    await page.locator('#dialog-name').click()
    await page.keyboard.press('Control+Enter')
    assert.deepEqual(await done(), [], kind)
    await closeDialog()
  }
})

test('does nothing for a form whose Save a disabled fieldset disables, as Enter does not', { skip }, async () => {
  await page.locator('#fieldset-name').click()
  await page.keyboard.press('Control+Enter')
  await page.keyboard.press('Enter')
  assert.deepEqual(await done(), [])
})

test('outside any form or dialog, and with Alt held, does nothing', { skip }, async () => {
  await page.locator('#page-note').click()
  await page.keyboard.press('Control+Alt+Enter')
  await page.locator('body').click({ position: { x: 1200, y: 700 } })
  await page.keyboard.press('Control+Enter')
  assert.deepEqual(await done(), [])
})

// A dialog saved with Ctrl+Enter closes and gives the focus back to what
// opened it, as any close does, but unringed: a save is no navigation, and
// the field typed in before had made the opener `:focus-visible` (a ring
// that looked stuck on the opener). A Tab after it rings as ever; a Save
// reached with Tab and pressed with Enter keeps its ring.
const focusState = () => page.evaluate(() => {
  const active = document.activeElement
  const style = getComputedStyle(active)
  return {
    id: active.id,
    visible: active.matches(':focus-visible'),
    ring: style.outlineStyle !== 'none' && style.outlineWidth !== '0px',
  }
})

async function openFromOpener(how) {
  if (how === 'keyboard') {
    await page.locator('#opener').focus()
    await page.keyboard.press('Enter')
  } else await page.locator('#opener').click()
  await page.locator('dialog[open]').waitFor()
  await page.locator('#dialog-name').click()
  await page.keyboard.type('Disk')
}

const closed = () => page.waitForFunction(() => !document.querySelector('dialog[open]') && document.activeElement?.id === 'opener')

test('a dialog saved with Ctrl+Enter gives the focus back to its opener with no ring; a Tab after it rings', { skip }, async () => {
  for (const how of ['pointer', 'keyboard']) {
    await openFromOpener(how)
    await page.keyboard.press('Control+Enter')
    await closed()
    assert.deepEqual(await done(), ['save:closes'], how)
    assert.deepEqual(await focusState(), { id: 'opener', visible: false, ring: false }, how)
    await page.keyboard.press('Shift')
    assert.equal((await focusState()).ring, false, `${how}: Shift alone brings no ring`)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    assert.deepEqual(await focusState(), { id: 'opener', visible: true, ring: true }, `${how}: Tab and back`)
  }
})

test('a Ctrl+Enter held until the keys repeat still gives the focus back unringed', { skip }, async () => {
  await openFromOpener('pointer')
  await page.keyboard.down('Control')
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await page.keyboard.up('Control')
  await closed()
  assert.deepEqual(await done(), ['save:closes'])
  assert.deepEqual(await focusState(), { id: 'opener', visible: false, ring: false })
})

test('a Save reached with Tab and pressed with Enter keeps the ring; one clicked leaves none', { skip }, async () => {
  await openFromOpener('pointer')
  await page.locator('#dialog-cancel').focus()
  await page.keyboard.press('Tab')
  assert.equal((await focusState()).id, 'dialog-save')
  await page.keyboard.press('Enter')
  await closed()
  assert.deepEqual(await focusState(), { id: 'opener', visible: true, ring: true }, 'Tab, Enter')
  await openFromOpener('pointer')
  await page.locator('#dialog-save').click()
  await closed()
  assert.equal((await focusState()).ring, false, 'clicked')
  assert.deepEqual(await done(), ['save:closes', 'save:closes'])
})

test('a Ctrl+Enter the dialog stayed open for, then a Save reached with Tab and Enter: the ring stays', { skip }, async () => {
  await page.evaluate(() => { window.keepOpen = true })
  await openFromOpener('pointer')
  await page.keyboard.press('Control+Enter')
  await page.evaluate(() => { window.keepOpen = false })
  for (let i = 0; i < 6 && (await focusState()).id !== 'dialog-save'; i++) await page.keyboard.press('Tab')
  assert.equal((await focusState()).id, 'dialog-save')
  await page.keyboard.press('Enter')
  await closed()
  assert.deepEqual(await focusState(), { id: 'opener', visible: true, ring: true })
  assert.deepEqual(await done(), ['save:closes', 'save:closes'])
})

test('where focus() lights the ring all the same, the ring stays off until a Tab', { skip }, async () => {
  // A browser with no `focusVisible` option: the option is dropped.
  await page.evaluate(() => {
    const focus = HTMLElement.prototype.focus
    window.restoreFocusMethod = () => { HTMLElement.prototype.focus = focus }
    HTMLElement.prototype.focus = function (options) {
      const { focusVisible, ...rest } = options ?? {}
      return focus.call(this, rest)
    }
  })
  try {
    await openFromOpener('pointer')
    await page.keyboard.press('Control+Enter')
    await closed()
    assert.deepEqual(await focusState(), { id: 'opener', visible: true, ring: false })
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    assert.deepEqual(await focusState(), { id: 'opener', visible: true, ring: true })
  } finally {
    await page.evaluate(() => window.restoreFocusMethod())
    await done()
  }
})

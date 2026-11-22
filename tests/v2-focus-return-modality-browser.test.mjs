import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, openRoutedPage } from './support/browser.mjs'

// The focus a dialog or a menu gives back to what opened it follows how it
// was opened. Opened by a pointer, the trigger gets it back unringed, whatever
// keys were pressed inside since: thinginator's Settings, opened from the
// account block with the mouse, a search typed, Escape to clear it and
// Escape to close, put the ring on the block. Opened by the keyboard, the
// ring stays, as it does when the keyboard moved the focus inside (a Tab to
// a control, an arrow down a menu); a Tab after a pointer's close rings. And a menu's button with
// the focus a pointer left on it lets the arrows be the page's: ArrowDown
// opened the account menu again and again where the user meant to scroll;
// reached with Tab, ArrowDown opens it.
after(closeBrowser)

const FIXTURE = '../fixtures/v2-settings-dialog-page.mjs'
const BLOCK = '.ik-app--desktop button[aria-haspopup="menu"]'

async function open(path = '/things') {
  const page = await openRoutedPage(FIXTURE, path, { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => window.ready)
  // A ring that eases in would read as half there.
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
  // Whether the page's last keydown reached it unprevented (the browser's own: a scroll).
  await page.evaluate(() => window.addEventListener('keydown', (event) => { window.lastKeyPrevented = event.defaultPrevented }))
  return page
}

const settle = page => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 320)))

/** What has the focus, and whether a ring is drawn on it (an outline on it, its ::before or ::after, or a box-shadow). */
const focus = page => page.evaluate(() => {
  const element = document.activeElement
  if (!element || element === document.body) return { on: null, ring: false }
  const outlined = style => style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0 && !/^rgba\(.*,\s*0\)$|^transparent$/.test(style.outlineColor)
  const ring = outlined(getComputedStyle(element)) || outlined(getComputedStyle(element, '::before'))
    || outlined(getComputedStyle(element, '::after')) || getComputedStyle(element).boxShadow !== 'none'
  const on = element.matches('.ik-app-account__block') ? 'account'
    : element.getAttribute('aria-label') || element.id || element.textContent.trim()
  return { on, ring }
})

const dialogOpen = page => page.evaluate(() => Boolean(document.querySelector('dialog.ik-settings-dialog')?.open))
const accountMenuOpen = page => page.evaluate(() => Boolean(document.querySelector('.ik-app-account__menu:popover-open')))

/** The account menu opened with a click, Settings clicked in it. */
async function settingsByPointer(page) {
  await page.click(BLOCK)
  await page.waitForSelector('.ik-app-account__menu:popover-open')
  await page.locator('.ik-app-account__menu:popover-open [role^="menuitem"]', { hasText: 'Settings' }).click()
  await settle(page)
  await page.mouse.move(1000, 700)
  assert.equal(await dialogOpen(page), true)
}

/** Settings typed into, Escape to clear it, Escape to close. */
async function searchThenEscapeTwice(page) {
  await page.keyboard.type('tok')
  assert.equal(await page.inputValue('dialog.ik-settings-dialog .ik-settings-dialog__search input'), 'tok')
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await page.inputValue('dialog.ik-settings-dialog .ik-settings-dialog__search input'), '', 'the first Escape clears the search')
  assert.equal(await dialogOpen(page), true, 'and leaves Settings open')
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await dialogOpen(page), false, 'the second closes it')
}

test('Settings opened with the mouse, a search typed, Escape, Escape: focus on the account block without the ring; Tab rings', { skip }, async () => {
  const page = await open()
  await settingsByPointer(page)
  await searchThenEscapeTwice(page)
  assert.deepEqual(await focus(page), { on: 'account', ring: false }, 'focus back on the block, unringed')
  await page.keyboard.press('Tab')
  const next = await focus(page)
  assert.notEqual(next.on, 'account')
  assert.equal(next.ring, true, 'Tab: the next control ringed')
  await page.keyboard.press('Shift+Tab')
  assert.deepEqual(await focus(page), { on: 'account', ring: true }, 'Shift+Tab: the block ringed')
})

test('Settings opened with the keyboard (Enter on the block, Enter on Settings): Escape gives the block the focus back ringed', { skip }, async () => {
  const page = await open()
  await page.focus(BLOCK)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.ik-app-account__menu:popover-open')
  for (let step = 0; step < 10 && (await focus(page)).on !== 'Settings'; step += 1) await page.keyboard.press('ArrowDown')
  assert.equal((await focus(page)).on, 'Settings')
  await page.keyboard.press('Enter')
  await settle(page)
  assert.equal(await dialogOpen(page), true)
  await searchThenEscapeTwice(page)
  assert.deepEqual(await focus(page), { on: 'account', ring: true }, 'focus back on the block, ringed')
})

test('Settings opened with the mouse, a control inside reached with Tab, Escape: the ring stays on the block', { skip }, async () => {
  const page = await open()
  await settingsByPointer(page)
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.querySelector('dialog.ik-settings-dialog').contains(document.activeElement)), true)
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await dialogOpen(page), false)
  assert.deepEqual(await focus(page), { on: 'account', ring: true })
})

test('an IconPicker opened with a click, its search typed into, Escape: its button gets the focus back unringed; opened with Enter, ringed', { skip }, async () => {
  const page = await openPage('../fixtures/v2-focus-return-page.mjs')
  await page.evaluate(() => window.ready)
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
  const button = '.ik-icon-picker__button'
  const panelOpen = () => page.evaluate(() => Boolean(document.querySelector('.ik-icon-picker [popover]:popover-open')))
  const picker = async () => ({ ...(await focus(page)), onButton: await page.evaluate(() => document.activeElement?.matches('.ik-icon-picker__button') ?? false) })

  await page.click(button)
  await settle(page)
  assert.equal(await panelOpen(), true)
  await page.mouse.move(1000, 700)
  await page.keyboard.type('car')
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await panelOpen(), false)
  const quiet = await picker()
  assert.deepEqual([quiet.onButton, quiet.ring], [true, false], 'a click opened it: unringed')

  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await settle(page)
  assert.equal(await panelOpen(), true)
  await page.keyboard.type('car')
  await page.keyboard.press('Escape')
  await settle(page)
  const ringed = await picker()
  assert.deepEqual([ringed.onButton, ringed.ring], [true, true], 'Enter opened it: ringed')
})

/** The page of pickers, a SelectChip and a Control+K dialog. */
async function openPickers() {
  const page = await openPage('../fixtures/v2-focus-return-page.mjs')
  await page.evaluate(() => window.ready)
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
  await page.evaluate(() => window.addEventListener('keydown', (event) => { window.lastKeyPrevented = event.defaultPrevented }))
  return page
}

test('a ColumnPicker opened with a click, its search typed into, Escape: its button gets the focus back unringed; opened with Enter, ringed', { skip }, async () => {
  const page = await openPickers()
  const panelOpen = () => page.evaluate(() => Boolean(document.querySelector('.ik-column-picker__panel:popover-open')))
  const onButton = () => page.evaluate(() => document.activeElement?.matches('.ik-column-picker__button') ?? false)
  await page.click('.ik-column-picker__button')
  await settle(page)
  assert.equal(await panelOpen(), true)
  await page.mouse.move(1000, 700)
  await page.keyboard.type('pri')
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await panelOpen(), false)
  assert.deepEqual([await onButton(), (await focus(page)).ring], [true, false], 'a click opened it: unringed')

  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await settle(page)
  assert.equal(await panelOpen(), true)
  await page.keyboard.type('pri')
  await page.keyboard.press('Escape')
  await settle(page)
  assert.deepEqual([await onButton(), (await focus(page)).ring], [true, true], 'Enter opened it: ringed')
})

test('a dialog opened by a shortcut after a click, typed into, Escape: the ring stays on what had the focus', { skip }, async () => {
  const page = await openPickers()
  await page.click('#before')
  await page.mouse.move(1000, 700)
  await page.keyboard.press('Control+k')
  await page.locator('dialog[open]').waitFor()
  await settle(page)
  await page.keyboard.type('drill')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('dialog[open]'))
  await settle(page)
  assert.deepEqual(await focus(page), { on: 'before', ring: true })
})

test('the account block with the focus Settings gave back after the mouse: ArrowDown is the page\'s; reached with Tab, ArrowDown opens the menu', { skip }, async () => {
  const page = await open()
  await settingsByPointer(page)
  await searchThenEscapeTwice(page)
  assert.equal((await focus(page)).on, 'account')
  for (const key of ['ArrowDown', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(key)
    await settle(page)
    assert.equal(await accountMenuOpen(page), false, `${key}: the menu stays shut`)
    assert.equal(await page.evaluate(() => window.lastKeyPrevented), false, `${key}: left to the page`)
    assert.equal((await focus(page)).on, 'account')
  }
  // Enter still opens it.
  await page.keyboard.press('Enter')
  await settle(page)
  assert.equal(await accountMenuOpen(page), true, 'Enter opens it')
  await page.keyboard.press('Escape')
  await settle(page)

  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  assert.equal((await focus(page)).on, 'account')
  await page.keyboard.press('ArrowDown')
  await settle(page)
  assert.equal(await accountMenuOpen(page), true, 'reached with Tab: ArrowDown opens the menu')
  assert.equal(await page.evaluate(() => window.lastKeyPrevented), true)
})

test('a ⋮ with the focus a click on its menu left: ArrowDown does not open it; reached with Tab it does', { skip }, async () => {
  const page = await open('/settings/things')
  await settle(page)
  const button = 'dialog.ik-settings-dialog button[aria-label="Actions for Thing 2"]'
  const menuOpen = () => page.evaluate(() => Boolean(document.querySelector('.ik-action-menu__menu:popover-open')))
  await page.click(button)
  await page.waitForSelector('.ik-action-menu__menu:popover-open')
  await page.click(button)
  await settle(page)
  assert.equal(await menuOpen(), false, 'the second click shuts it')
  assert.equal((await focus(page)).on, 'Actions for Thing 2')
  await page.keyboard.press('ArrowDown')
  await settle(page)
  assert.equal(await menuOpen(), false, 'ArrowDown after the click: shut')

  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  assert.equal((await focus(page)).on, 'Actions for Thing 2')
  await page.keyboard.press('ArrowDown')
  await settle(page)
  assert.equal(await menuOpen(), true, 'reached with Tab: ArrowDown opens it')
})

test('a SelectChip with the focus a click on it left: ArrowDown is the page\'s; reached with Tab, ArrowDown opens its list', { skip }, async () => {
  const page = await openPickers()
  const listOpen = () => page.evaluate(() => Boolean(document.querySelector('.ik-select-chip [popover]:popover-open')))
  const pill = '.ik-select-chip__button'
  await page.click(pill)
  await settle(page)
  assert.equal(await listOpen(), true)
  await page.click(pill)
  await settle(page)
  assert.equal(await listOpen(), false, 'the second click shuts it')
  assert.equal(await page.evaluate(() => document.activeElement?.matches('.ik-select-chip__button') ?? false), true)
  await page.keyboard.press('ArrowDown')
  await settle(page)
  assert.equal(await listOpen(), false, 'ArrowDown after the click: shut')
  assert.equal(await page.evaluate(() => window.lastKeyPrevented), false, 'and left to the page')

  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowDown')
  await settle(page)
  assert.equal(await listOpen(), true, 'reached with Tab: ArrowDown opens it')
})

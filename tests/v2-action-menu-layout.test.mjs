import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'
import { contrast, dividerOnSurface } from './support/contrast.mjs'

// A v2 ActionMenu's popover is on the top layer, under its button's right
// end, 4px below, 160px wide at the least with 34px rows; it slides left
// to stay 8px inside the viewport, flips above a button near the bottom of
// the screen, and goes when its button scrolls out of sight. On a phone it
// is a sheet at the bottom of the screen with 48px rows and a Cancel row,
// and focus comes back to the button when it closes. Needs the top layer
// and a layout engine, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-action-menu-page.mjs')
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 800 }

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const rect = selector => page.evaluate(s => document.querySelector(s)?.getBoundingClientRect().toJSON() ?? null, selector)
const settle = () => settled(page, 250)
const menuOf = id => `#${id} .ik-action-menu__menu`
const sheetOf = id => `#${id} .ik-action-menu__sheet`
const isPopoverOpen = id => page.evaluate(s => document.querySelector(s)?.matches(':popover-open') ?? false, menuOf(id))
const active = () => page.evaluate(() => {
  const el = document.activeElement
  return el ? { tag: el.tagName, role: el.getAttribute('role'), text: el.textContent.trim(), id: el.id, label: el.getAttribute('aria-label') } : null
})

async function show(viewport, tall = false) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (tall) => {
    window.fixture.tall.value = tall
    window.fixture.log.value = []
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    window.scrollTo(0, 0)
  }, tall)
  await page.keyboard.press('Escape')
  await settle()
}

beforeEach(async () => {
  if (skip) return
  await show(DESKTOP)
})

// A row's actions show under the pointer: the row is hovered before its ⋮ is clicked.
const openRowMenu = async () => {
  await page.hover('#row')
  await page.click('#row-menu .ik-action-menu__trigger')
}

test('the popover opens on the top layer under the button\'s right end, 4px below, at least 160px wide with 34px rows', { skip }, async () => {
  await openRowMenu()
  await settle()
  assert.ok(await isPopoverOpen('row-menu'), 'a popover, open')
  const button = await rect('#row-menu .ik-action-menu__trigger')
  const menu = await rect(menuOf('row-menu'))
  near(menu.right, button.right, 'its right edge on the button\'s')
  near(menu.top - button.bottom, 4, '4px below the button')
  assert.ok(menu.width >= 160, `at least 160px wide: ${menu.width}`)
  const rows = await page.$$eval(`${menuOf('row-menu')} [role="menuitem"]`, items => items.map(i => i.getBoundingClientRect().height))
  for (const height of rows) near(height, 34, 'a 34px row')
  const heading = await rect(`${menuOf('row-menu')} .ik-action-menu__heading`)
  const divider = await rect(`${menuOf('row-menu')} .ik-action-menu__divider`)
  assert.ok(heading && heading.height > 0, 'the group\'s heading shows')
  near(divider.height, 1, 'a 1px line')
  const danger = await page.$eval(`${menuOf('row-menu')} .ik-action-menu__item--danger`, el => getComputedStyle(el).color)
  const plain = await page.$eval(`${menuOf('row-menu')} [role="menuitem"]:not(.ik-action-menu__item--danger)`, el => getComputedStyle(el).color)
  assert.notEqual(danger, plain, 'the danger row is in another colour')
})

test('at the right end of the page the popover stays inside the viewport', { skip }, async () => {
  await page.click('#header-menu .ik-action-menu__trigger')
  await settle()
  const menu = await rect(menuOf('header-menu'))
  const button = await rect('#header-menu .ik-action-menu__trigger')
  assert.ok(menu.right <= DESKTOP.width - 8 + 0.5, `8px inside the right edge: ${menu.right}`)
  assert.ok(menu.left >= 8, 'and the left')
  assert.ok(menu.right <= button.right + 0.5, 'no further right than the button')
})

test('a labelled trigger shows its words with the glyph before them', { skip }, async () => {
  const label = await page.$eval('#labelled .ik-action-menu__trigger', el => ({ text: el.textContent.trim(), hasIcon: !!el.querySelector('.ik-button__icon svg'), ariaLabel: el.getAttribute('aria-label'), iconOnly: el.classList.contains('ik-button--icon-only') }))
  assert.deepEqual(label, { text: 'Export', hasIcon: true, ariaLabel: null, iconOnly: false })
})

test('near the bottom of the screen the popover flips above its button', { skip }, async () => {
  await page.evaluate(() => document.querySelector('#bottom-menu').scrollIntoView({ block: 'end' }))
  await page.click('#bottom-menu .ik-action-menu__trigger')
  await settle()
  const button = await rect('#bottom-menu .ik-action-menu__trigger')
  const menu = await rect(menuOf('bottom-menu'))
  assert.ok(button.bottom > DESKTOP.height - 300, `the button is near the bottom: ${button.bottom}`)
  near(button.top - menu.bottom, 4, '4px above the button')
  assert.ok(menu.top >= 8, 'inside the top of the viewport')
  assert.equal(await page.$eval(menuOf('bottom-menu'), el => el.dataset.placement), 'top')
})

test('the menu closes when its button scrolls out of sight', { skip }, async () => {
  await show(DESKTOP, true)
  await page.click('#header-menu .ik-action-menu__trigger')
  await settle()
  assert.ok(await isPopoverOpen('header-menu'))
  await page.evaluate(() => window.scrollTo(0, 1200))
  await settle()
  assert.equal(await isPopoverOpen('header-menu'), false, 'gone with its button')
  assert.equal(await page.$eval('#header-menu .ik-action-menu__trigger', el => el.getAttribute('aria-expanded')), 'false')
})

test('the keyboard: ArrowDown opens with the first item focused, Escape closes and focus is back on the button, a choice does the same and is logged', { skip }, async () => {
  await page.focus('#row-menu .ik-action-menu__trigger')
  await page.keyboard.press('ArrowDown')
  await settle()
  assert.ok(await isPopoverOpen('row-menu'))
  assert.deepEqual((await active()).text, 'Edit', 'the first item holds focus')
  await page.keyboard.press('End')
  assert.deepEqual((await active()).text, 'Delete', 'End: the last')
  await page.keyboard.press('ArrowDown')
  assert.deepEqual((await active()).text, 'Edit', 'wraps to the first')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  assert.deepEqual((await active()).text, 'Open its class', 'back two; Delete, then the link')
  assert.equal((await active()).tag, 'A', 'an item with `to` is a link')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen('row-menu'), false)
  assert.equal((await active()).label, 'Nikon D750 actions', 'focus is back on the button')

  await page.keyboard.press('Enter')
  await settle()
  assert.deepEqual((await active()).text, 'Edit', 'Enter opens it too')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal(await isPopoverOpen('row-menu'), false, 'a choice closes it')
  assert.equal((await active()).label, 'Nikon D750 actions', 'and focus is on the button')
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['duplicate'])

  await page.keyboard.press('ArrowUp')
  await settle()
  assert.deepEqual((await active()).text, 'Delete', 'ArrowUp opens with the last item focused')
  await page.keyboard.press('Tab')
  await settle()
  assert.equal(await isPopoverOpen('row-menu'), false, 'Tab closes it')
  assert.equal((await active()).text, 'Export', 'and focus moved on past the button, to the next control on the page')
})

// Rei's r1: a ConfirmDialog opened in a choice's `onSelect` records the
// focused element as its opener and returns focus there when it closes.
// That must be the button, in the popover and in the sheet alike: the
// sheet's own `close()` came after its leave transition, after the
// application had reacted, so the confirm's opener was a row inside a
// closed dialog and focus fell to the body.
const confirmOpen = () => page.$eval('#confirm', el => el.open)
async function chooseDeleteThenCancelTheConfirm() {
  await page.waitForTimeout(400)
  assert.equal(await confirmOpen(), true, 'the confirm opened on the choice')
  assert.equal((await active()).text, 'Cancel', 'with Cancel focused')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  assert.equal(await confirmOpen(), false, 'answered')
  assert.equal((await active()).label, 'Nikon D750 actions', 'focus is back on the button that opened the menu')
}

test('a choice that opens a ConfirmDialog leaves focus on the button once the confirm closes: popover, by pointer and by keyboard', { skip }, async () => {
  await openRowMenu()
  await settle()
  await page.click(`${menuOf('row-menu')} .ik-action-menu__item--danger`)
  await chooseDeleteThenCancelTheConfirm()

  await page.focus('#row-menu .ik-action-menu__trigger')
  await page.keyboard.press('ArrowUp')
  await settle()
  assert.deepEqual((await active()).text, 'Delete')
  await page.keyboard.press('Enter')
  await chooseDeleteThenCancelTheConfirm()
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['delete', 'delete'])
})

test('the same from the sheet on a phone: the sheet closes at once on a choice, so the button is the confirm\'s opener', { skip }, async () => {
  await show(PHONE)
  await openRowMenu()
  await page.waitForTimeout(400)
  await page.click(`${sheetOf('row-menu')} .ik-action-menu__item--danger`)
  assert.equal(await page.$eval(sheetOf('row-menu'), el => el.open), false, 'the sheet is closed before the application hears of the choice')
  await chooseDeleteThenCancelTheConfirm()

  await page.focus('#row-menu .ik-action-menu__trigger')
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(400)
  assert.deepEqual((await active()).text, 'Delete')
  await page.keyboard.press('Enter')
  await chooseDeleteThenCancelTheConfirm()
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['delete', 'delete'])
})

test('on a phone the menu is a sheet at the bottom with 48px rows and a Cancel row; closing gives focus back to the button', { skip }, async () => {
  await show(PHONE)
  await openRowMenu()
  await page.waitForTimeout(400)
  const open = await page.$eval(sheetOf('row-menu'), el => el.open)
  assert.ok(open, 'a dialog, open')
  assert.equal(await page.$(menuOf('row-menu')), null, 'no popover on a phone')
  const panel = await rect(`${sheetOf('row-menu')} .ik-action-menu__panel`)
  near(panel.bottom, PHONE.height, 'at the bottom of the screen')
  near(panel.left, 0, 'the full width')
  near(panel.right, PHONE.width, 'to the right edge')
  const rows = await page.$$eval(`${sheetOf('row-menu')} [role="menuitem"]`, items => items.map(i => i.getBoundingClientRect().height))
  assert.ok(rows.length >= 7, 'every action is a row')
  for (const height of rows) near(height, 48, 'a 48px row')
  const title = await page.$eval(`${sheetOf('row-menu')} .ik-action-menu__title`, el => el.textContent.trim())
  assert.equal(title, 'Nikon D750 actions', 'titled with the menu\'s name')
  const cancel = await page.$eval(`${sheetOf('row-menu')} .ik-action-menu__cancel`, el => ({ text: el.textContent.trim(), height: el.getBoundingClientRect().height }))
  assert.equal(cancel.text, 'Cancel')
  near(cancel.height, 48, 'the Cancel row is 48px too')
  assert.deepEqual((await active()).text, 'Edit', 'the first item holds focus')
  await page.click(`${sheetOf('row-menu')} .ik-action-menu__cancel`)
  await page.waitForTimeout(400)
  assert.equal(await page.$eval(sheetOf('row-menu'), el => el.open), false, 'Cancel closes it')
  assert.equal((await active()).label, 'Nikon D750 actions', 'focus is back on the button')

  await openRowMenu()
  await page.waitForTimeout(400)
  await page.click(`${sheetOf('row-menu')} [role="menuitem"]`)
  await page.waitForTimeout(400)
  assert.equal(await page.$eval(sheetOf('row-menu'), el => el.open), false, 'a choice closes it')
  assert.equal((await active()).label, 'Nikon D750 actions', 'focus is back on the button')
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['edit'])
})

// Every menu showed a scrollbar with all its rows in room: its height was
// capped at `scrollHeight`, which leaves out the 1px border above and below
// (and rounds a fractional row), so the panel came out 2px short.
const scrolls = id => page.$eval(menuOf(id), el => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, bottom: el.getBoundingClientRect().bottom }))

test('a menu whose rows all fit has no scrollbar: two rows, a group and a divider, thinginator\'s eight', { skip }, async () => {
  for (const id of ['header-menu', 'row-menu', 'thing-menu']) {
    if (id === 'row-menu') await page.hover('#row')
    await page.click(`#${id} .ik-action-menu__trigger`)
    await settle()
    const menu = await scrolls(id)
    assert.ok(menu.scrollHeight <= menu.clientHeight, `${id}: nothing to scroll (${menu.scrollHeight} > ${menu.clientHeight})`)
    await page.keyboard.press('Escape')
    await settle()
  }
})

test('a menu that does not fit the room it has still scrolls, inside the viewport', { skip }, async () => {
  await show({ width: 1280, height: 240 })
  await openRowMenu()
  await settle()
  const menu = await scrolls('row-menu')
  assert.ok(menu.scrollHeight > menu.clientHeight, `it scrolls (${menu.scrollHeight} vs ${menu.clientHeight})`)
  assert.ok(menu.bottom <= 240 - 8 + 0.5, `8px inside the bottom: ${menu.bottom}`)
  await page.keyboard.press('End')
  const last = await page.$eval(`${menuOf('row-menu')} .ik-action-menu__item--danger`, el => {
    const box = el.getBoundingClientRect()
    const panel = el.closest('.ik-action-menu__menu').getBoundingClientRect()
    return { bottom: box.bottom, panel: panel.bottom }
  })
  assert.ok(last.bottom <= last.panel + 0.5, 'End scrolls the last row into view')
})

// The ring is the keyboard's. Chromium keeps `:focus-visible` on a row a
// script focuses after a click on a button that already had keyboard focus
// (an Escape put it back there), so a click drew the ring on the first row.
const ring = () => page.evaluate(() => {
  const el = document.activeElement
  const style = getComputedStyle(el)
  return { text: el.textContent.trim(), ring: style.boxShadow !== 'none', lit: style.backgroundColor !== 'rgba(0, 0, 0, 0)' }
})

test('opened with a click the first row has focus without the ring; opened from the keyboard it has the ring', { skip }, async () => {
  const trigger = '#thing-menu .ik-action-menu__trigger'
  await page.click(trigger)
  await settle()
  assert.deepEqual(await ring(), { text: 'Edit', ring: false, lit: false }, 'a click: focus on the first row, no ring')
  await page.keyboard.press('Escape')
  await settle()
  // The button now has keyboard focus: a click on it is the case Chromium rings.
  assert.equal(await page.$eval(trigger, el => el.matches(':focus-visible')), true)
  await page.mouse.move(0, 0)
  await page.click(trigger)
  await settle()
  assert.deepEqual(await ring(), { text: 'Edit', ring: false, lit: false }, 'a click on a button with keyboard focus: still no ring')
  await page.keyboard.press('ArrowDown')
  assert.deepEqual(await ring(), { text: 'Duplicate', ring: true, lit: true }, 'a key pressed in the menu brings the ring back')
  await page.keyboard.press('Escape')
  await settle()
  await page.keyboard.press('Enter')
  await settle()
  assert.deepEqual(await ring(), { text: 'Edit', ring: true, lit: true }, 'Enter opens with the ring on the first row')
  await page.keyboard.press('Escape')
  await settle()
  await page.keyboard.press('ArrowDown')
  await settle()
  assert.deepEqual(await ring(), { text: 'Edit', ring: true, lit: true }, 'and ArrowDown')
})

// A modifier on its own is not the keyboard taking over: Shift lit the row
// focus had landed on in a menu opened by a click (thinginator's account
// menu), Caps Lock the same. Shift with a key that does something still is.
test('opened with a click, a modifier pressed alone (Shift, Control, Alt, Meta, Caps Lock) leaves the row without the ring; ArrowDown or Shift+ArrowDown bring it', { skip }, async () => {
  const trigger = '#thing-menu .ik-action-menu__trigger'
  await page.click(trigger)
  await settle()
  for (const key of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'CapsLock']) {
    await page.keyboard.press(key)
    assert.deepEqual(await ring(), { text: 'Edit', ring: false, lit: false }, `${key} alone: still no ring`)
  }
  await page.keyboard.press('ArrowDown')
  assert.deepEqual(await ring(), { text: 'Duplicate', ring: true, lit: true }, 'ArrowDown: the ring')
  await page.keyboard.press('Escape')
  await settle()
  await page.mouse.move(0, 0)
  await page.click(trigger)
  await settle()
  await page.keyboard.press('Shift+ArrowDown')
  assert.deepEqual(await ring(), { text: 'Duplicate', ring: true, lit: true }, 'Shift+ArrowDown: a key with Shift is the keyboard')
})

// A divider has to be seen on the menu it divides: --color-divider is
// about 1:1 on the popup (surface-2) and on the sheet. The sheets' footer
// line asks 1.5:1 (sheet-footer-divider); so does a menu's.
const MIN_CONTRAST = 1.5
const assertSeen = (seen, where) => {
  assert.ok(seen, `${where}: a divider`)
  near(seen.height, 1, `${where}: a 1px line`)
  const ratio = contrast(seen.line, seen.surface)
  assert.ok(ratio >= MIN_CONTRAST, `${where}: ${seen.line} on ${seen.surface} is ${ratio.toFixed(2)}:1`)
}

test('a divider is seen on the menu it divides: the popover, a drilled-in submenu\'s line, the phone\'s sheet and its line above Cancel', { skip }, async () => {
  await openRowMenu()
  await settle()
  assertSeen(await page.evaluate(dividerOnSurface, `${menuOf('row-menu')} .ik-action-menu__divider`), 'the popover')
  await page.keyboard.press('Escape')
  await settle()

  await page.focus('#drill-menu .ik-action-menu__trigger')
  await page.keyboard.press('Enter')
  await settle()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  assert.equal((await active()).text, 'Mark as…')
  await page.keyboard.press('ArrowRight')
  await settle()
  assertSeen(await page.evaluate(dividerOnSurface, `${menuOf('drill-menu')} .ik-action-menu__divider`), 'the line over a submenu\'s children')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await settle()

  await show(PHONE)
  await page.hover('#row')
  await page.click('#row-menu .ik-action-menu__trigger')
  await page.waitForTimeout(500)
  assertSeen(await page.evaluate(dividerOnSurface, `${sheetOf('row-menu')} .ik-action-menu__list .ik-action-menu__divider`), 'the sheet')
  assertSeen(await page.evaluate(dividerOnSurface, `${sheetOf('row-menu')} .ik-action-menu__panel > .ik-action-menu__divider`), 'the sheet\'s line above Cancel')
  await page.click(`${sheetOf('row-menu')} .ik-action-menu__cancel`)
  await settle()
})

const rowsOf = id => page.$$eval(`#${id} [role="menuitem"]`, items => items.filter(i => i.checkVisibility()).map(i => i.textContent.trim()))

test('a submenu drilled in (`submenu: drill`), from the keyboard: Enter or ArrowRight go in with focus on the first child, ArrowLeft and Escape come back to its row, a child is chosen', { skip }, async () => {
  const trigger = '#drill-menu .ik-action-menu__trigger'
  await page.focus(trigger)
  await page.keyboard.press('Enter')
  await settle()
  for (let step = 0; step < 3; step += 1) await page.keyboard.press('ArrowDown')
  assert.equal((await active()).text, 'Mark as…')
  const parent = await page.$eval(`${menuOf('drill-menu')} [aria-haspopup="menu"]`, el => ({ text: el.textContent.trim(), chevron: !!el.querySelector('.ik-action-menu__chevron svg') }))
  assert.deepEqual(parent, { text: 'Mark as…', chevron: true }, 'the row says it opens a menu and has a chevron')
  await page.keyboard.press('Enter')
  await settle()
  assert.deepEqual(await rowsOf('drill-menu'), ['Back', 'Wanted', 'Gone'], 'its children in the same panel, under Back')
  assert.equal((await active()).text, 'Wanted', 'focus on the first child')
  assert.equal(await page.$eval(`${menuOf('drill-menu')} [role="menu"]`, el => el.getAttribute('aria-label')), 'Mark as…', 'the menu is named after it')
  await page.keyboard.press('ArrowLeft')
  await settle()
  assert.equal((await rowsOf('drill-menu')).length, 7, 'ArrowLeft: the top level again')
  assert.equal((await active()).text, 'Mark as…', 'focus back on its row')
  await page.keyboard.press('ArrowRight')
  await settle()
  assert.equal((await active()).text, 'Wanted', 'ArrowRight goes in too')
  await page.keyboard.press('Escape')
  await settle()
  assert.ok(await isPopoverOpen('drill-menu'), 'Escape in a submenu leaves the menu open')
  assert.equal((await active()).text, 'Mark as…', 'one level up')
  await page.keyboard.press('Space')
  await settle()
  await page.keyboard.press('ArrowUp')
  assert.equal((await active()).text, 'Back', 'Back is a row of the keyboard\'s too')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal((await active()).text, 'Mark as…', 'Enter on Back goes up')
  await page.keyboard.press('Enter')
  await settle()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal(await isPopoverOpen('drill-menu'), false, 'a child chosen closes the menu')
  assert.equal((await active()).label, 'Leica M6 drill actions', 'focus back on the button')
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['gone'], 'select with the child\'s key')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal((await rowsOf('drill-menu')).length, 7, 'it opens at the top level again')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen('drill-menu'), false, 'Escape at the top closes it')
})

test('a submenu drilled in, by pointer: the row goes in, Back comes out, a child is chosen; the popover is placed again', { skip }, async () => {
  const trigger = '#drill-menu .ik-action-menu__trigger'
  await page.click(trigger)
  await settle()
  const top = await rect(menuOf('drill-menu'))
  await page.click(`${menuOf('drill-menu')} [aria-haspopup="menu"]`)
  await settle()
  assert.deepEqual(await rowsOf('drill-menu'), ['Back', 'Wanted', 'Gone'])
  assert.deepEqual(await ring(), { text: 'Wanted', ring: false, lit: false }, 'focus on the first child, no ring')
  const button = await rect(trigger)
  let menu = await rect(menuOf('drill-menu'))
  // Near the page's left edge the menu starts at the button's left (slid inside the viewport).
  near(menu.left, top.left, 'where the top level stood')
  near(menu.top - button.bottom, 4, '4px below the button')
  assert.ok(menu.height < top.height, `the panel shrank to its rows: ${menu.height} vs ${top.height}`)
  const fits = await scrolls('drill-menu')
  assert.ok(fits.scrollHeight <= fits.clientHeight, 'the shorter level does not scroll either')
  await page.click(`${menuOf('drill-menu')} .ik-action-menu__item--back`)
  await settle()
  assert.equal((await rowsOf('drill-menu')).length, 7, 'Back: the top level')
  assert.equal((await active()).text, 'Mark as…')
  menu = await rect(menuOf('drill-menu'))
  near(menu.height, top.height, 'placed again for the longer level')
  await page.click(`${menuOf('drill-menu')} [aria-haspopup="menu"]`)
  await settle()
  await page.click(`${menuOf('drill-menu')} [role="menuitem"]:not(.ik-action-menu__item--back)`)
  await settle()
  assert.equal(await isPopoverOpen('drill-menu'), false)
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['wanted'])
})

// The flyout: the submenu beside the menu, which stays open.
const flyoutOf = id => `#${id} .ik-action-menu__flyout`
const flyoutOpen = id => page.evaluate(s => document.querySelector(s)?.matches(':popover-open') ?? false, flyoutOf(id))
const parentRow = id => `${menuOf(id)} [aria-haspopup="menu"]`
const expanded = id => page.$eval(parentRow(id), el => el.getAttribute('aria-expanded'))

test('a submenu flies out beside the menu: under the mouse after a moment, at once on a click; the menu stays; another row closes it; a child is chosen', { skip }, async () => {
  await page.click('#thing-menu .ik-action-menu__trigger')
  await settle()
  assert.equal(await expanded('thing-menu'), 'false', 'the row says its menu is closed')
  const row = await rect(parentRow('thing-menu'))
  await page.mouse.move(row.left + 30, row.top + row.height / 2, { steps: 2 })
  await page.waitForTimeout(60)
  assert.equal(await flyoutOpen('thing-menu'), false, 'not at once under a passing mouse')
  await settle()
  assert.equal(await flyoutOpen('thing-menu'), true, 'open after a moment on the row')
  assert.ok(await isPopoverOpen('thing-menu'), 'the menu stays open beside it')
  assert.deepEqual(await rowsOf('thing-menu'), ['Edit', 'Duplicate', 'Move to…', 'Mark as…', 'Print label', 'Add photos', 'Delete', 'Wanted', 'Gone'], 'the menu\'s rows, then the children, no Back row')
  const a11y = await page.evaluate(([parent, flyout]) => {
    const row = document.querySelector(parent)
    const list = document.querySelector(`${flyout} [role="menu"]`)
    return { expanded: row.getAttribute('aria-expanded'), controls: row.getAttribute('aria-controls') === list.id, name: list.getAttribute('aria-label') }
  }, [parentRow('thing-menu'), flyoutOf('thing-menu')])
  assert.deepEqual(a11y, { expanded: 'true', controls: true, name: 'Mark as…' }, 'the row is expanded and controls the flyout, a menu named after it')
  // Geometry: 4px right of the menu's panel, its first row level with the submenu's row.
  const menu = await rect(menuOf('thing-menu'))
  const flyout = await rect(flyoutOf('thing-menu'))
  const first = await rect(`${flyoutOf('thing-menu')} [role="menuitem"]`)
  near(flyout.left - menu.right, 4, '4px right of the menu')
  near(first.top, row.top, 'its first row level with the submenu\'s row')
  near(first.height, 34, 'a 34px row')

  const duplicate = await rect(`${menuOf('thing-menu')} [data-row="duplicate"]`)
  await page.mouse.move(duplicate.left + 30, duplicate.top + duplicate.height / 2, { steps: 4 })
  await page.waitForTimeout(400)
  assert.equal(await flyoutOpen('thing-menu'), false, 'resting on another row closes it')
  assert.equal(await expanded('thing-menu'), 'false')
  assert.ok(await isPopoverOpen('thing-menu'), 'the menu stays')

  await page.click(parentRow('thing-menu'))
  await page.waitForTimeout(60)
  assert.equal(await flyoutOpen('thing-menu'), true, 'a click opens it at once')
  assert.equal((await active()).text, 'Wanted', 'focus on its first child')
  await page.click(`${flyoutOf('thing-menu')} [data-row="mark>gone"]`)
  await settle()
  assert.equal(await isPopoverOpen('thing-menu'), false, 'a child chosen closes the menu')
  assert.equal(await flyoutOpen('thing-menu'), false, 'and its flyout')
  assert.equal((await active()).label, 'Leica M6 actions', 'focus back on the button')
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['gone'], 'select with the child\'s key')
})

test('the mouse on its way into the flyout may cross the rows below its row: the flyout waits for it', { skip }, async () => {
  // The waits here are the menu's own timers, on the page's clock held still
  // between the moves: a round trip from here takes nothing from them, so a
  // pause of 200ms is 200ms to the menu (150ms opens or closes a flyout, the
  // mouse heading into it has 300ms) on a loaded machine too. On a page of
  // its own (the helpers above read `page`): an installed clock stays for
  // the page's life, and the tests after this one keep the browser's.
  const shared = page
  page = await openPage('../fixtures/v2-action-menu-page.mjs', { viewport: DESKTOP })
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000)
  const wait = ms => page.clock.runFor(ms)
  try {
    await page.click('#thing-menu .ik-action-menu__trigger')
    await wait(250)
    const row = await rect(parentRow('thing-menu'))
    await page.mouse.move(row.left + 30, row.top + row.height / 2, { steps: 2 })
    await wait(250)
    assert.equal(await flyoutOpen('thing-menu'), true)
    const menu = await rect(menuOf('thing-menu'))
    const print = await rect(`${menuOf('thing-menu')} [data-row="print"]`)
    // Diagonally down and right, across Print label, toward Gone; a pause on the way longer than the moment that opens or closes a flyout.
    await page.mouse.move(menu.right - 12, print.top + 6, { steps: 6 })
    await wait(200)
    assert.equal(await flyoutOpen('thing-menu'), true, 'heading for the flyout: it stays')
    const gone = await rect(`${flyoutOf('thing-menu')} [data-row="mark>gone"]`)
    await page.mouse.move(gone.left + 20, gone.top + gone.height / 2, { steps: 3 })
    await wait(400)
    assert.equal(await flyoutOpen('thing-menu'), true, 'inside it, it stays')
    await page.mouse.click(gone.left + 20, gone.top + gone.height / 2)
    await wait(250)
    assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['gone'])
    // Resting on a row below, not heading anywhere: it gives way.
    await page.click('#thing-menu .ik-action-menu__trigger')
    await wait(250)
    await page.mouse.move(row.left + 30, row.top + row.height / 2, { steps: 2 })
    await wait(250)
    const next = await rect(`${menuOf('thing-menu')} [data-row="print"]`)
    await page.mouse.move(next.left + 30, next.top + next.height / 2, { steps: 2 })
    await wait(400)
    assert.equal(await flyoutOpen('thing-menu'), false, 'down the menu, away from it: it closes')
  } finally {
    await page.close()
    page = shared
  }
})

test('a flyout from the keyboard: ArrowRight, Enter or Space open it on its first child; ArrowLeft and Escape close it onto its row; a second Escape closes the menu', { skip }, async () => {
  const trigger = '#thing-menu .ik-action-menu__trigger'
  await page.focus(trigger)
  await page.keyboard.press('Enter')
  await settle()
  for (let step = 0; step < 3; step += 1) await page.keyboard.press('ArrowDown')
  assert.equal((await active()).text, 'Mark as…')
  await page.keyboard.press('ArrowRight')
  await settle()
  assert.equal(await flyoutOpen('thing-menu'), true, 'ArrowRight opens it')
  assert.equal((await active()).text, 'Wanted', 'focus on the first child')
  assert.equal((await rowsOf('thing-menu')).length, 9, 'the menu still shows its own rows')
  await page.keyboard.press('ArrowLeft')
  await settle()
  assert.equal(await flyoutOpen('thing-menu'), false, 'ArrowLeft closes it')
  assert.equal((await active()).text, 'Mark as…', 'focus back on its row')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal((await active()).text, 'Wanted', 'Enter opens it')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await flyoutOpen('thing-menu'), false, 'Escape closes the flyout')
  assert.ok(await isPopoverOpen('thing-menu'), 'and only the flyout')
  assert.equal((await active()).text, 'Mark as…', 'focus back on its row')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen('thing-menu'), false, 'a second Escape closes the menu')
  assert.equal((await active()).label, 'Leica M6 actions', 'focus on the button')
  await page.keyboard.press('Enter')
  await settle()
  for (let step = 0; step < 3; step += 1) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await settle()
  assert.equal((await active()).text, 'Wanted', 'Space opens it')
  await page.keyboard.press('ArrowDown')
  assert.equal((await active()).text, 'Gone', 'the arrows move inside the flyout')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal(await isPopoverOpen('thing-menu'), false, 'a child chosen closes the menu')
  assert.equal(await flyoutOpen('thing-menu'), false)
  assert.equal((await active()).label, 'Leica M6 actions')
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['gone'])
})

test('at the right edge the flyout opens on the left of the menu, inside the viewport', { skip }, async () => {
  await page.click('#edge-menu .ik-action-menu__trigger')
  await settle()
  await page.click(parentRow('edge-menu'))
  await settle()
  const menu = await rect(menuOf('edge-menu'))
  const flyout = await rect(flyoutOf('edge-menu'))
  assert.ok(menu.right > 1280 - 200, `the menu is at the right edge: ${menu.right}`)
  near(menu.left - flyout.right, 4, '4px left of the menu')
  assert.ok(flyout.left >= 8, `inside the viewport: ${flyout.left}`)
  assert.equal(await page.$eval(flyoutOf('edge-menu'), el => el.dataset.side), 'left')
  const first = await rect(`${flyoutOf('edge-menu')} [role="menuitem"]`)
  near(first.top, (await rect(parentRow('edge-menu'))).top, 'its first row still level with the submenu\'s row')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await settle()
})

test('a submenu on a phone: the sheet drills in, though the menu\'s submenus fly out on a desktop, and Back comes out', { skip }, async () => {
  await show(PHONE)
  await page.click('#thing-menu .ik-action-menu__trigger')
  await page.waitForTimeout(400)
  await page.click(`${sheetOf('thing-menu')} [aria-haspopup="menu"]`)
  await settle()
  assert.deepEqual(await rowsOf('thing-menu'), ['Back', 'Wanted', 'Gone'], 'the children in the sheet, under Back')
  const heights = await page.$$eval(`${sheetOf('thing-menu')} [role="menuitem"]`, items => items.map(i => i.getBoundingClientRect().height))
  for (const height of heights) near(height, 48, 'a 48px row')
  assert.equal((await active()).text, 'Wanted')
  await page.click(`${sheetOf('thing-menu')} .ik-action-menu__item--back`)
  await settle()
  assert.equal((await rowsOf('thing-menu')).length, 7, 'Back: the top level')
  assert.equal((await active()).text, 'Mark as…')
  await page.click(`${sheetOf('thing-menu')} [aria-haspopup="menu"]`)
  await settle()
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.$eval(sheetOf('thing-menu'), el => el.open), true, 'Escape in the submenu leaves the sheet up')
  assert.equal((await active()).text, 'Mark as…')
  await page.click(`${sheetOf('thing-menu')} [aria-haspopup="menu"]`)
  await settle()
  await page.click(`${sheetOf('thing-menu')} [role="menuitem"]:not(.ik-action-menu__item--back) >> text=Gone`)
  await page.waitForTimeout(400)
  assert.equal(await page.$eval(sheetOf('thing-menu'), el => el.open), false, 'a child chosen closes the sheet')
  assert.equal((await active()).label, 'Leica M6 actions', 'focus back on the button')
  assert.deepEqual(await page.evaluate(() => window.fixture.log.value), ['gone'])
})

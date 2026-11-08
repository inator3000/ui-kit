import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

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
const settle = () => page.waitForTimeout(250)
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

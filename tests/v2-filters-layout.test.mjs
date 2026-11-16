import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'
import { contrast, dividerOnSurface } from './support/contrast.mjs'

// The v2 filter layer's geometry and its top-layer parts: the toolbar is
// one row on a desktop (the search taking the width the button and the
// trailing part leave, the button the search's height) and wraps its
// trailing part under the search on a phone, rendered once either way;
// the Filters panel is a popover under the button's right end on a desktop
// and a sheet on a phone; a SelectChip is a 28px pill whose list opens
// under its right end with the chosen row lit; an InfoTip at a row's
// trailing end opens under its trigger's left end and takes the pointer
// though the row's actions do not; the AutoLoadMore sentinel asks for the
// next page as it comes within reach. Needs the top layer and a layout
// engine, so Chromium.
let page
let touch
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-filters-page.mjs')
  // A touch screen at a phone's width (`hover: none`); `isMobile` would lay the page out at 980px without a viewport meta.
  touch = await openPage('../fixtures/v2-filters-page.mjs', { hasTouch: true, viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 800 }

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const rect = (selector, on = page) => on.evaluate(s => document.querySelector(s)?.getBoundingClientRect().toJSON() ?? null, selector)
const settle = (on = page) => on.waitForTimeout(300)
const isPopoverOpen = (selector, on = page) => on.evaluate(s => document.querySelector(s)?.matches(':popover-open') ?? false, selector)
const active = (on = page) => on.evaluate(() => {
  const el = document.activeElement
  return el ? { tag: el.tagName, id: el.id, role: el.getAttribute('role'), text: el.textContent.trim(), label: el.getAttribute('aria-label'), panel: el.classList.contains('ik-modal__panel') } : null
})

async function reset(on = page, viewport = DESKTOP) {
  await on.setViewportSize(viewport)
  await on.evaluate(async () => {
    Object.assign(window.fixture, { search: '', showFilters: false, status: null, place: null, tag: null, sort: 'name', resets: 0, count: 3, hasMore: true, loading: false, error: null, appends: 0, modal: false, modalClosed: 0, wideTrailing: false, activeCount: null })
    await window.settle()
    window.scrollTo(0, 0)
  })
  await on.keyboard.press('Escape')
  await settle(on)
}

beforeEach(async () => {
  if (skip) return
  await reset()
})

test('on a desktop the toolbar is one row: the search takes what the 36px button and the trailing part leave, the trailing part at the right end', { skip }, async () => {
  const toolbar = await rect('#toolbar')
  const search = await rect('#toolbar .ik-filter-toolbar__search')
  const button = await rect('#toolbar .ik-filter-toolbar__button')
  const trailing = await rect('#toolbar .ik-filter-toolbar__trailing')
  near(search.height, 36, 'the search is a 36px control')
  near(button.height, 36, 'the button is the search\'s height')
  near(search.top, button.top, 'on one line')
  near(button.top + button.height / 2, trailing.top + trailing.height / 2, 'the trailing part centred on the same line')
  near(search.left, toolbar.left, 'the search at the left end')
  near(button.left - search.right, 10, '10px between the search and the button')
  near(trailing.right, toolbar.right, 'the trailing part at the right end')
  assert.ok(search.width > 400, `the search grows: ${search.width}`)
  assert.equal(await page.$$eval('#toolbar .ik-filter-toolbar__trailing', nodes => nodes.length), 1, 'the trailing part is rendered once')
  assert.equal(await page.$$eval('#toolbar .ik-filter-toolbar__search', nodes => nodes.length), 1, 'one search')
})

test('#search: the application\'s own control fills the search\'s place, what the button and the trailing part leave, on a desktop and on a phone', { skip }, async () => {
  for (const viewport of [DESKTOP, PHONE]) {
    await reset(page, viewport)
    const kit = await rect('#toolbar .ik-filter-toolbar__search')
    await page.evaluate(async () => { window.fixture.ownSearch = true; await window.settle() })
    await settle()
    const box = await rect('#toolbar .ik-filter-toolbar__search')
    const own = await rect('#own-search')
    const button = await rect('#toolbar .ik-filter-toolbar__button')
    assert.equal(await page.$$eval('#toolbar input[type="search"]', nodes => nodes.length), 0, 'no SearchInput beside it')
    near(box.left, kit.left, 'the box where the SearchInput stood')
    near(box.width, kit.width, 'as wide as the SearchInput was')
    near(own.left, box.left, 'the control from the box\'s left')
    near(own.width, box.width, 'the control across the whole box')
    near(own.top, button.top, 'on the button\'s line')
    near(button.left - box.right, 10, '10px before the button')
    await page.evaluate(async () => { window.fixture.ownSearch = false; await window.settle() })
  }
  await reset()
})

test('on a phone the trailing part takes a line of its own under the search, 10px below, and nothing is drawn twice', { skip }, async () => {
  await reset(page, PHONE)
  const toolbar = await rect('#toolbar')
  const search = await rect('#toolbar .ik-filter-toolbar__search')
  const button = await rect('#toolbar .ik-filter-toolbar__button')
  const trailing = await rect('#toolbar .ik-filter-toolbar__trailing')
  near(search.top, button.top, 'the search and the button share the first line')
  near(button.right, toolbar.right, 'the button at the right end of it')
  assert.ok(trailing.top >= search.bottom + 9, `the trailing part under the search: ${trailing.top} vs ${search.bottom}`)
  near(trailing.top - search.bottom, 10, '10px below')
  near(trailing.left, toolbar.left, 'from the left end')
  assert.equal(await page.$$eval('#toolbar .ik-filter-toolbar__trailing', nodes => nodes.length), 1, 'rendered once')
  assert.equal(await page.$$eval('#sort', nodes => nodes.length), 1, 'one sort chip')
  await reset()
})

test('on a phone a trailing part wider than its line wraps onto another, 8px below, nothing cut off at the card\'s edge', { skip }, async () => {
  await reset(page, PHONE)
  await page.evaluate(async () => { window.fixture.wideTrailing = true; await window.settle() })
  await settle()
  const toolbar = await rect('#toolbar')
  const trailing = await rect('#toolbar .ik-filter-toolbar__trailing')
  const parts = await page.$$eval('#toolbar .ik-filter-toolbar__trailing > *', nodes => nodes.map(n => ({ id: n.id, ...n.getBoundingClientRect().toJSON() })))
  const widths = parts.reduce((sum, part) => sum + part.width, 0) + 8 * (parts.length - 1)
  assert.ok(widths > toolbar.width, `the fixture's trailing part is wider than the line: ${widths} of ${toolbar.width}`)
  for (const part of parts) assert.ok(part.right <= toolbar.right + 0.5, `${part.id || 'a part'} inside the toolbar: ${part.right} vs ${toolbar.right}`)
  // The lines: a part whose top is under everything before it starts a new one (the parts differ in height and are centred on their line).
  const lines = []
  for (const part of [...parts].sort((a, b) => a.top - b.top)) {
    const last = lines.at(-1)
    if (last && part.top < last.bottom) { last.parts.push(part); last.bottom = Math.max(last.bottom, part.bottom) } else lines.push({ top: part.top, bottom: part.bottom, parts: [part] })
  }
  assert.ok(lines.length >= 2, `the parts take more than one line: ${lines.length}`)
  near(lines[1].top - lines[0].bottom, 8, 'the lines are the kit\'s 8px apart')
  near(trailing.left, toolbar.left, 'from the left end')
  assert.equal(await page.evaluate(() => { const card = document.querySelector('#toolbar-card'); return card.scrollWidth <= card.clientWidth }), true, 'the card does not scroll sideways')
  assert.equal(await page.$$eval('#view-toggle', nodes => nodes.length), 1, 'the toggle is rendered once')
  await reset()
})

test('the Filters button opens a 320px panel under its right end, 6px below, with focus on the panel itself (no field focused, no ring); Tab reaches the first field; Escape closes it and focus is back on the button', { skip }, async () => {
  await page.click('#toolbar .ik-filter-toolbar__button')
  await settle()
  assert.ok(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'), 'a popover, open')
  assert.equal(await page.evaluate(() => window.fixture.showFilters), true, 'the model follows')
  const button = await rect('#toolbar .ik-filter-toolbar__button')
  const panel = await rect('#toolbar .ik-filter-toolbar__panel')
  near(panel.right, button.right, 'its right edge on the button\'s')
  near(panel.top - button.bottom, 6, '6px below the button')
  near(panel.width, 320, '320px wide')
  const captions = await page.$$eval('#toolbar .ik-filter-toolbar__panel .ik-filter-field__label', nodes => nodes.map(n => ({ text: n.textContent.trim(), size: getComputedStyle(n).fontSize, transform: getComputedStyle(n).textTransform })))
  assert.deepEqual(captions.map(c => c.text), ['Status', 'Place', 'Tag'])
  assert.deepEqual(captions.map(c => c.size), ['10px', '10px', '10px'], 'the caption is 10px')
  assert.deepEqual(captions.map(c => c.transform), ['uppercase', 'uppercase', 'uppercase'], 'in capitals')
  const first = await rect('#status')
  const caption = await rect('#toolbar .ik-filter-toolbar__panel .ik-filter-field__label')
  near(first.top - caption.bottom, 6, 'the control 6px under its caption')
  const opened = await page.evaluate(() => {
    const el = document.activeElement
    return { panel: el.matches('.ik-filter-toolbar__panel'), label: el.getAttribute('aria-label'), field: !!el.closest('.ik-filter-toolbar__fields'), outline: getComputedStyle(el).outlineStyle }
  })
  assert.deepEqual(opened, { panel: true, label: 'Filters', field: false, outline: 'none' }, 'focus on the named panel, no field focused, no ring')
  const resetDisabled = await page.$eval('#toolbar .ik-filter-toolbar__reset', el => el.disabled)
  assert.equal(resetDisabled, true, 'Reset disabled while nothing is active')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'), false, 'Escape on the panel closes it')
  assert.ok(((await active()).label ?? (await active()).text).startsWith('Filters'), 'focus is back on the button')
  await page.keyboard.press('Enter')
  await settle()
  assert.ok(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'), 'Enter on the button opens it again')
  assert.deepEqual(await page.evaluate(() => ({ panel: document.activeElement.matches('.ik-filter-toolbar__panel'), outline: getComputedStyle(document.activeElement).outlineStyle })), { panel: true, outline: 'none' }, 'the panel again, no ring from the keyboard either')
  await page.keyboard.press('Tab')
  assert.equal((await active()).id, 'status', 'Tab reaches the first field')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'), false, 'Escape closes it')
  assert.equal(await page.evaluate(() => window.fixture.showFilters), false, 'and the model')
  assert.ok(((await active()).label ?? (await active()).text).startsWith('Filters'), 'focus is back on the button')
})

test('a set filter counts on the button in a brand pill; a keyboard Reset emits, clears it and keeps focus in the panel; a press outside closes the panel', { skip }, async () => {
  await page.evaluate(async () => { window.fixture.status = 'owned'; await window.settle() })
  const count = await page.$eval('#toolbar .ik-filter-toolbar__count', el => ({ text: el.textContent.trim(), bg: getComputedStyle(el).backgroundColor, height: el.getBoundingClientRect().height }))
  assert.equal(count.text, '1')
  assert.equal(count.bg, 'rgb(255, 122, 26)', 'the brand colour')
  near(count.height, 14, 'a 14px badge')
  await page.click('#toolbar .ik-filter-toolbar__button')
  await settle()
  assert.equal(await page.$eval('#toolbar .ik-filter-toolbar__reset', el => el.disabled), false, 'Reset enabled')
  // From the keyboard: Tab from the last field to Reset, Enter.
  await page.focus('#tag')
  await page.keyboard.press('Tab')
  assert.equal((await active()).text, 'Reset filters', 'Tab reaches Reset')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal(await page.evaluate(() => window.fixture.resets), 1, 'reset emitted')
  assert.equal(await page.evaluate(() => window.fixture.status), null, 'the application cleared it')
  assert.equal(await page.$('#toolbar .ik-filter-toolbar__count'), null, 'no count')
  assert.ok(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'), 'the panel stays open after Reset')
  assert.equal(await page.$eval('#toolbar .ik-filter-toolbar__reset', el => el.disabled), true, 'Reset disabled itself')
  assert.equal(await page.evaluate(() => document.activeElement.matches('.ik-filter-toolbar__panel')), true, 'focus is on the panel, not dropped to the page')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'), false, 'so Escape still closes the panel')
  assert.ok(((await active()).label ?? (await active()).text).startsWith('Filters'), 'and focus is back on the button')
  await page.click('#toolbar .ik-filter-toolbar__button')
  await settle()
  assert.ok(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'))
  await page.mouse.click(640, 700)
  await settle()
  assert.equal(await isPopoverOpen('#toolbar .ik-filter-toolbar__panel'), false, 'a press outside closes it')
})

test('on a phone the Filters button opens a sheet with the fields, Reset and Done in its footer, focus on the sheet and no field (no keyboard); a keyboard Reset keeps focus in the sheet and Escape closes it', { skip }, async () => {
  assert.equal(await touch.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'a finger')
  await reset(touch, PHONE)
  await touch.tap('#toolbar .ik-filter-toolbar__button')
  await touch.waitForTimeout(500)
  const dialog = await touch.evaluate(() => {
    const el = document.querySelector('#toolbar dialog.ik-modal')
    if (!el) return null
    const rect = el.querySelector('.ik-modal__panel').getBoundingClientRect()
    return { open: el.open, sheet: el.classList.contains('ik-modal--sheet'), bottom: rect.bottom, title: el.querySelector('.ik-modal__title')?.textContent.trim(), captions: [...el.querySelectorAll('.ik-filter-field__label')].map(n => n.textContent.trim()), buttons: [...el.querySelectorAll('.ik-modal__footer button')].map(b => b.textContent.trim()) }
  })
  assert.ok(dialog?.open, 'a dialog, open')
  assert.equal(dialog.sheet, true, 'a sheet')
  near(dialog.bottom, 800, 'at the bottom of the screen')
  assert.equal(dialog.title, 'Filters')
  assert.deepEqual(dialog.captions, ['Status', 'Place', 'Tag'])
  assert.deepEqual(dialog.buttons, ['Reset filters', 'Done'])
  assert.equal(await touch.$('#toolbar .ik-filter-toolbar__panel'), null, 'no popover on a phone')
  assert.equal((await active(touch)).panel, true, 'the sheet itself has focus, not its first field')
  // A filter set, Reset enabled; Reset from the keyboard disables itself and
  // focus goes to the sheet again, so Escape still reaches it.
  await touch.evaluate(async () => { window.fixture.status = 'owned'; await window.settle() })
  const resetButton = '#toolbar .ik-modal__footer button:first-child'
  assert.equal(await touch.$eval(resetButton, el => el.disabled), false, 'Reset enabled')
  await touch.focus(resetButton)
  await touch.keyboard.press('Enter')
  await touch.waitForTimeout(400)
  assert.equal(await touch.evaluate(() => window.fixture.resets), 1, 'reset emitted')
  assert.equal(await touch.evaluate(() => window.fixture.status), null, 'the application cleared it')
  assert.equal(await touch.$eval(resetButton, el => el.disabled), true, 'Reset disabled itself')
  assert.equal(await touch.evaluate(() => document.querySelector('#toolbar dialog.ik-modal').open), true, 'the sheet stays open')
  assert.equal((await active(touch)).panel, true, 'focus on the sheet, not dropped to the page')
  await touch.keyboard.press('Escape')
  await touch.waitForTimeout(500)
  assert.equal(await touch.evaluate(() => window.fixture.showFilters), false, 'Escape closes the sheet')
  assert.equal(await touch.evaluate(() => document.querySelector('#toolbar dialog.ik-modal')?.open ?? false), false)
  assert.ok(((await active(touch)).label ?? (await active(touch)).text).startsWith('Filters'), 'focus is back on the button')
  // Done closes it too.
  await touch.tap('#toolbar .ik-filter-toolbar__button')
  await touch.waitForTimeout(500)
  assert.equal(await touch.evaluate(() => document.querySelector('#toolbar dialog.ik-modal').open), true)
  await touch.tap('#toolbar .ik-modal__footer button:last-child')
  await touch.waitForTimeout(500)
  assert.equal(await touch.evaluate(() => window.fixture.showFilters), false, 'Done closes it')
  assert.equal(await touch.evaluate(() => document.querySelector('#toolbar dialog.ik-modal')?.open ?? false), false)
})

test('the count on the funnel is a 14px badge on its top right corner, inside the button, leaving the 18px funnel\'s middle clear, with one digit and with two, on a desktop and a phone', { skip }, async () => {
  for (const viewport of [DESKTOP, PHONE]) {
    await reset(page, viewport)
    for (const n of [1, 12]) {
      await page.evaluate(async n => { window.fixture.activeCount = n; await window.settle() }, n)
      const { button, icon, badge, text } = await page.evaluate(() => {
        const box = s => document.querySelector(s).getBoundingClientRect().toJSON()
        return {
          button: box('#toolbar .ik-filter-toolbar__button'),
          icon: box('#toolbar .ik-filter-toolbar__button svg'),
          badge: box('#toolbar .ik-filter-toolbar__count--badge'),
          text: document.querySelector('#toolbar .ik-filter-toolbar__count--badge').textContent.trim(),
        }
      })
      const at = `${viewport.width}px, ${n}`
      assert.equal(text, String(n), at)
      near(icon.width, 18, `an 18px funnel (${at})`)
      near(badge.height, 14, `a 14px badge (${at})`)
      assert.ok(badge.left >= button.left && badge.right <= button.right && badge.top >= button.top && badge.bottom <= button.bottom, `the badge inside the button (${at})`)
      const middle = { x: icon.left + icon.width / 2, y: icon.top + icon.height / 2 }
      assert.ok(badge.bottom < middle.y || badge.left > middle.x, `the funnel's middle clear (${at}): badge ${badge.left},${badge.bottom}, middle ${middle.x},${middle.y}`)
      assert.ok(badge.right > icon.right && badge.top < icon.top, `on the funnel's top right corner (${at})`)
    }
  }
  await page.evaluate(async () => { window.fixture.activeCount = null; await window.settle() })
  await reset(page, DESKTOP)
})

test('in a window as narrow as a phone, opened with a mouse, the sheet itself takes focus, not its first field; Tab reaches it', { skip }, async () => {
  await reset(page, PHONE)
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), false, 'a mouse')
  await page.click('#toolbar .ik-filter-toolbar__button')
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => document.querySelector('#toolbar dialog.ik-modal')?.open), true, 'the sheet')
  assert.equal((await active()).panel, true, 'the sheet itself, no field')
  await page.keyboard.press('Tab')
  assert.equal((await active()).label, 'Close', 'Tab reaches the sheet\'s close button')
  await page.keyboard.press('Tab')
  assert.equal((await active()).id, 'status', 'then the first field')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await reset(page, DESKTOP)
})

test('a SelectChip is a 28px pill; its list opens under its right end with the chosen row lit and focused; arrows skip a disabled row; Enter picks, closes and refocuses the pill', { skip }, async () => {
  const pill = await rect('#sort .ik-select-chip__button')
  near(pill.height, 28, 'a 28px pill')
  assert.equal(await page.$eval('#sort .ik-select-chip__button', el => getComputedStyle(el).fontSize), '12px')
  assert.equal(await page.$eval('#sort .ik-select-chip__button', el => el.getAttribute('aria-label')), 'Sort by: Name')
  await page.click('#sort .ik-select-chip__button')
  await settle()
  assert.ok(await isPopoverOpen('#sort .ik-select-chip__list'), 'a popover, open')
  const list = await rect('#sort .ik-select-chip__list')
  near(list.right, pill.right, 'its right edge on the pill\'s')
  near(list.top - pill.bottom, 4, '4px below')
  assert.ok(list.width >= 160, `160px at the least: ${list.width}`)
  const rows = await page.$$eval('#sort [role="option"]', items => items.map(i => ({ text: i.textContent.trim(), height: i.getBoundingClientRect().height, selected: i.getAttribute('aria-selected'), color: getComputedStyle(i).color, disabled: i.disabled })))
  assert.deepEqual(rows.map(r => r.text), ['Name', 'Recently added', 'Price', 'Warranty ends'], 'menuLabel words in the list')
  for (const row of rows) near(row.height, 34, 'a 34px row')
  assert.equal(rows[0].selected, 'true')
  assert.equal(rows[0].color, 'rgb(255, 122, 26)', 'the chosen row in the brand colour')
  assert.equal(rows[2].disabled, true)
  assert.deepEqual(await active(), { tag: 'BUTTON', id: '', role: 'option', text: 'Name', label: null, panel: false }, 'the chosen row has focus')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  assert.equal((await active()).text, 'Warranty ends', 'the disabled row is skipped')
  await page.keyboard.press('Enter')
  await settle()
  assert.equal(await isPopoverOpen('#sort .ik-select-chip__list'), false, 'closed')
  assert.equal(await page.evaluate(() => window.fixture.sort), 'warranty', 'picked')
  assert.equal(await page.$eval('#sort .ik-select-chip__label', el => el.textContent.trim()), 'Warranty', 'the pill says the short word')
  assert.equal((await active()).label, 'Sort by: Warranty', 'focus back on the pill')
})

// Each of these popovers was capped 2px short of its height (the border
// left out) and showed a scrollbar with everything in room.
const fits = selector => page.$eval(selector, el => el.scrollHeight <= el.clientHeight)

test('the SelectChip\'s list, the Filters panel and an InfoTip have no scrollbar when what they hold fits', { skip }, async () => {
  await page.click('#sort .ik-select-chip__button')
  await settle()
  assert.equal(await fits('#sort .ik-select-chip__list'), true, 'the chip\'s list')
  await page.keyboard.press('Escape')
  await settle()
  await page.click('#toolbar .ik-filter-toolbar__button')
  await settle()
  assert.equal(await fits('#toolbar .ik-filter-toolbar__panel'), true, 'the Filters panel')
  await page.keyboard.press('Escape')
  await settle()
  await page.hover('#tip-left')
  await settle(page)
  assert.ok(await isPopoverOpen('#prose .ik-info-tip__tip'), 'the tip is up')
  assert.equal(await fits('#prose .ik-info-tip__tip'), true, 'the tip')
})

test('a SelectChip opened with a click shows no ring on the focused row, even after its pill had keyboard focus; from the keyboard it does', { skip }, async () => {
  const ring = () => page.evaluate(() => {
    const style = getComputedStyle(document.activeElement)
    return { text: document.activeElement.textContent.trim(), ring: style.boxShadow !== 'none' }
  })
  await page.focus('#sort .ik-select-chip__button')
  await page.keyboard.press('Enter')
  await settle()
  assert.deepEqual(await ring(), { text: 'Name', ring: true }, 'Enter: the ring on the chosen row')
  await page.keyboard.press('Escape')
  await settle()
  await page.click('#sort .ik-select-chip__button')
  await settle()
  assert.deepEqual(await ring(), { text: 'Name', ring: false }, 'a click on the pill that had keyboard focus: no ring')
  await page.keyboard.press('ArrowDown')
  assert.deepEqual(await ring(), { text: 'Recently added', ring: true }, 'a key in the list brings it back')
})

test('a SelectChip opened with a click keeps its row unringed while a modifier is pressed alone (Shift, Caps Lock); ArrowDown rings it', { skip }, async () => {
  const ring = () => page.evaluate(() => {
    const style = getComputedStyle(document.activeElement)
    return { text: document.activeElement.textContent.trim(), ring: style.boxShadow !== 'none' }
  })
  await page.click('#sort .ik-select-chip__button')
  await settle()
  assert.deepEqual(await ring(), { text: 'Name', ring: false }, 'a click: no ring')
  for (const key of ['Shift', 'CapsLock', 'CapsLock']) {
    await page.keyboard.press(key)
    assert.deepEqual(await ring(), { text: 'Name', ring: false }, `${key} alone: still no ring`)
  }
  await page.keyboard.press('ArrowDown')
  assert.deepEqual(await ring(), { text: 'Recently added', ring: true }, 'ArrowDown: the ring')
  await page.keyboard.press('Escape')
  await settle()
})

test('on a phone the line above the SelectChip sheet\'s Cancel is seen on the sheet', { skip }, async () => {
  await reset(touch, PHONE)
  await touch.tap('#sort .ik-select-chip__button')
  await touch.waitForTimeout(500)
  const seen = await touch.evaluate(dividerOnSurface, '#sort dialog.ik-sheet .ik-sheet__divider')
  assert.ok(seen, 'a line above Cancel')
  near(seen.height, 1, 'a 1px line')
  const ratio = contrast(seen.line, seen.surface)
  assert.ok(ratio >= 1.5, `${seen.line} on ${seen.surface} is ${ratio.toFixed(2)}:1`)
  await touch.tap('#sort .ik-sheet__cancel')
  await touch.waitForTimeout(400)
})

test('on a phone the SelectChip\'s list is a sheet with 48px rows and a Cancel row; a tap picks and closes it', { skip }, async () => {
  await reset(touch, PHONE)
  await touch.tap('#sort .ik-select-chip__button')
  await touch.waitForTimeout(500)
  const sheet = await touch.evaluate(() => {
    const el = document.querySelector('#sort dialog.ik-sheet')
    if (!el) return null
    return { open: el.open, title: el.querySelector('.ik-sheet__title')?.textContent.trim(), rows: [...el.querySelectorAll('[role="option"]')].map(r => r.getBoundingClientRect().height), cancel: el.querySelector('.ik-sheet__cancel')?.getBoundingClientRect().height, bottom: el.querySelector('.ik-sheet__panel').getBoundingClientRect().bottom }
  })
  assert.ok(sheet?.open, 'a dialog, open')
  assert.equal(sheet.title, 'Sort by')
  for (const height of sheet.rows) near(height, 48, 'a 48px row')
  near(sheet.cancel, 48, 'a 48px Cancel row')
  near(sheet.bottom, 800, 'at the bottom of the screen')
  await touch.tap('#sort [role="option"]:nth-child(2)')
  await touch.waitForTimeout(400)
  assert.equal(await touch.evaluate(() => window.fixture.sort), 'added')
  assert.equal(await touch.evaluate(() => document.querySelector('#sort dialog')?.open ?? false), false, 'closed at once')
})

test('an InfoTip opens under its trigger\'s left end on hover, 6px below; at a row\'s end it slides inside the viewport and takes the pointer; Escape closes it and only it', { skip }, async () => {
  // In prose, at the left of the page: room to hang from the trigger's left end.
  await page.hover('#tip-left')
  await settle()
  const leftTip = `#prose .ik-info-tip__tip`
  assert.ok(await isPopoverOpen(leftTip), 'open on hover')
  const term = await rect('#tip-left')
  const hanging = await rect(leftTip)
  near(hanging.left, term.left, 'its left edge on the trigger\'s')
  near(hanging.top - term.bottom, 6, '6px below')
  assert.ok(hanging.width <= 280, `280px at the most: ${hanging.width}`)
  assert.equal(await page.$eval(leftTip, el => getComputedStyle(el).fontSize), '12.5px')
  await page.mouse.move(640, 700)
  await page.waitForTimeout(400)
  assert.equal(await isPopoverOpen(leftTip), false, 'the pointer leaving closes it')
  // At a row's trailing end, where the row's actions are `pointer-events: none` until hovered.
  await page.hover('#row-1')
  await page.hover('#tip-chip')
  await settle()
  const rowTip = '#rows .ik-info-tip__tip'
  assert.ok(await isPopoverOpen(rowTip), 'open')
  // `id` lands on the trigger button, as every other attribute but class and style.
  const trigger = await rect('#tip')
  assert.equal(await page.$eval('#tip', el => el.classList.contains('ik-info-tip__trigger')), true)
  const tip = await rect(rowTip)
  near(tip.right, 1280 - 8, 'slid left to stay 8px inside the viewport')
  assert.ok(tip.left < trigger.left, 'so it starts before the trigger')
  near(tip.top - trigger.bottom, 6, '6px below')
  const styles = await page.$eval(rowTip, el => ({ pointer: getComputedStyle(el).pointerEvents, radius: getComputedStyle(el).borderTopLeftRadius, role: el.getAttribute('role') }))
  assert.equal(styles.pointer, 'auto', 'the tip takes the pointer though the row\'s actions do not')
  assert.equal(styles.radius, '10px')
  assert.equal(styles.role, 'tooltip')
  assert.equal(await page.$eval('#tip', el => el.getAttribute('aria-describedby') === document.querySelector('#rows .ik-info-tip__tip').id), true, 'described by the tip while open')
  // The pointer may move onto the tip and read it.
  await page.mouse.move(tip.left + 20, tip.top + 10)
  await page.waitForTimeout(400)
  assert.ok(await isPopoverOpen(rowTip), 'still open under the pointer')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen(rowTip), false, 'Escape closes it')
  await page.mouse.move(640, 700)
  await page.waitForTimeout(400)
})

test('inside a Modal, Escape on an open tip closes the tip and the Modal stays, whether the keyboard or the pointer opened it', { skip }, async () => {
  await page.evaluate(async () => { window.fixture.modal = true; await window.settle() })
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => document.querySelector('#modal').open), true, 'the Modal is open')
  const modalTip = '#modal .ik-info-tip__tip'
  // The keyboard: the Modal put focus on the tip's trigger (its first
  // control), which opens the tip when the browser shows a ring for it (a
  // Modal opened with no pointer: it does); Enter opens it otherwise.
  assert.equal((await active()).id, 'modal-tip', 'focus on the trigger')
  if (!(await isPopoverOpen(modalTip))) {
    await page.keyboard.press('Enter')
    await settle()
  }
  assert.ok(await isPopoverOpen(modalTip), 'focus or Enter opens it')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen(modalTip), false, 'Escape closes the tip')
  assert.equal(await page.evaluate(() => document.querySelector('#modal').open), true, 'and not the Modal')
  assert.equal(await page.evaluate(() => window.fixture.modalClosed), 0, 'no close was asked of it')
  // The pointer: hover opens it while focus is on another control in the Modal.
  await page.focus('#modal-button')
  await page.hover('#modal-tip')
  await settle()
  assert.ok(await isPopoverOpen(modalTip), 'hover opens it')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isPopoverOpen(modalTip), false, 'Escape closes the tip')
  assert.equal(await page.evaluate(() => document.querySelector('#modal').open), true, 'the Modal still stands')
  await page.mouse.move(640, 10)
  await page.waitForTimeout(300)
  // With no tip open, Escape is the Modal's.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => window.fixture.modal), false, 'the next Escape closes the Modal')
})

test('on a touch screen a tap opens the tip, a tap elsewhere closes it', { skip }, async () => {
  await reset(touch, PHONE)
  await touch.tap('#tip-chip')
  await touch.waitForTimeout(400)
  assert.ok(await isPopoverOpen('#rows .ik-info-tip__tip', touch), 'a tap opens it')
  const tip = await rect('#rows .ik-info-tip__tip', touch)
  assert.ok(tip.left >= 8 && tip.right <= 390 - 8, `inside the viewport: ${tip.left}–${tip.right}`)
  await touch.tap('#header')
  await touch.waitForTimeout(400)
  assert.equal(await isPopoverOpen('#rows .ik-info-tip__tip', touch), false, 'a tap elsewhere closes it')
})

test('the AutoLoadMore row asks for a page while the list ends within reach, and again once a scroll brings its end near; its button is kept for the keyboard', { skip }, async () => {
  // A fresh list (the pager says "no more", then a new search says "more"):
  // three items of 100px end well inside a 720px viewport, so the next page
  // follows at once.
  await page.evaluate(async () => {
    Object.assign(window.fixture, { hasMore: false, loading: false, error: null, count: 3 })
    await window.settle()
    Object.assign(window.fixture, { appends: 0, hasMore: true })
    await window.settle()
  })
  await page.waitForTimeout(300)
  assert.equal(await page.evaluate(() => window.fixture.appends), 1, 'the next page is asked for without a scroll')
  const loading = await page.$eval('#more', el => ({ text: el.querySelector('.ik-auto-load__loading')?.textContent.trim(), status: el.querySelector('[role="status"]').textContent.trim(), height: el.getBoundingClientRect().height }))
  assert.equal(loading.text, 'Loading more…')
  assert.equal(loading.status, 'Loading more…', 'said to a screen reader')
  near(loading.height, 48, 'a 48px row while a page loads')
  // Twenty more items: the row is far below; nothing more is asked for until a scroll.
  await page.evaluate(() => window.pageArrives(20))
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => window.fixture.appends), 1, 'the row is out of reach')
  const button = await page.$eval('#more .ik-auto-load__button', el => ({ text: el.textContent.trim(), width: el.getBoundingClientRect().width, quiet: el.classList.contains('ik-auto-load__button--quiet') }))
  assert.equal(button.text, 'Load more')
  assert.equal(button.quiet, true)
  near(button.width, 1, 'out of sight until it has focus')
  await page.evaluate(() => document.querySelector('#more .ik-auto-load__button').focus())
  await page.keyboard.press('Shift')
  const focused = await page.$eval('#more .ik-auto-load__button', el => el.matches(':focus-visible') ? el.getBoundingClientRect().width : 0)
  if (focused) assert.ok(focused > 60, `shown while it has focus: ${focused}`)
  await page.evaluate(() => document.activeElement.blur())
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => window.fixture.appends), 2, 'a scroll to the end asks once')
  // The page fails: an alert and a visible Try again, nothing asked for by itself.
  await page.evaluate(() => window.pageArrives(0, 'Could not load more'))
  await page.waitForTimeout(400)
  const failed = await page.$eval('#more', el => ({ alert: el.querySelector('[role="alert"]')?.textContent.trim(), button: el.querySelector('.ik-auto-load__button').textContent.trim(), width: el.querySelector('.ik-auto-load__button').getBoundingClientRect().width, color: getComputedStyle(el.querySelector('[role="alert"]')).color }))
  assert.equal(failed.alert, 'Could not load more')
  assert.equal(failed.button, 'Try again')
  assert.ok(failed.width > 60, `Try again is shown: ${failed.width}`)
  assert.equal(failed.color, 'rgb(255, 143, 161)', 'the danger colour')
  assert.equal(await page.evaluate(() => window.fixture.appends), 2, 'nothing asked for after a failure')
  await page.click('#more .ik-auto-load__button')
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(() => window.fixture.appends), 3, 'Try again asks')
  await page.evaluate(async () => { window.fixture.error = null; await window.pageArrives(2) })
  await page.waitForTimeout(300)
  // The retried page left the row still within reach, so the next page was asked for at once.
  assert.equal(await page.evaluate(() => window.fixture.appends), 4, 'auto-load resumes after a retry')
  await page.evaluate(async () => { Object.assign(window.fixture, { hasMore: false, loading: false }); await window.settle() })
  await page.waitForTimeout(200)
  const done = await page.$eval('#more', el => ({ height: el.getBoundingClientRect().height, button: el.querySelector('.ik-auto-load__button') }))
  assert.equal(done.button, null, 'past the last page: no button')
  near(done.height, 0, 'and no height')
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Where a ComboBox's list lands: 4px under the control, as wide as it, on
// the top layer (what a click at its centre hits), clickable inside a Modal
// (not inert, not clipped by the body's scroll), and moving with the
// control when the body scrolls. Layout and the top layer, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-combobox-page.mjs')
})
after(closeBrowser)

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const rect = selector => page.evaluate(s => document.querySelector(s).getBoundingClientRect().toJSON(), selector)
const listOf = id => page.evaluate(id => {
  const list = document.querySelector(`#${id}`).closest('.ik-combo').querySelector('.ik-combo__list')
  const r = list.getBoundingClientRect()
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 20)
  return { open: list.matches(':popover-open'), rect: r.toJSON(), onTop: list.contains(hit), hitText: hit?.textContent?.trim() }
}, id)

test('on the page: the list opens 4px under the control, as wide as it, on top; a click picks; the chevron turns in place', { skip }, async () => {
  const chevronClosed = await rect('#f-page .ik-combo__chevron svg')
  await page.click('#page-combo')
  await page.waitForTimeout(250)
  const control = await rect('#f-page .ik-combo')
  const list = await listOf('page-combo')
  assert.equal(list.open, true, 'a popover, open')
  // Turning the padded affix instead of the glyph moved the glyph sideways by the inset.
  const chevronOpen = await rect('#f-page .ik-combo__chevron svg')
  near(chevronOpen.left + chevronOpen.width / 2, chevronClosed.left + chevronClosed.width / 2, 'the chevron turns about its own centre')
  near(list.rect.top - control.bottom, 4, '4px under the control')
  near(list.rect.left, control.left, 'aligned to its left edge')
  near(list.rect.width, control.width, 'as wide as the control')
  assert.equal(list.onTop, true, 'the list is what a click there hits')
  await page.click('.ik-combo__option >> text=Phone')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => window.fixture.page.value), 2)
  assert.equal((await listOf('page-combo')).open, false, 'closed after the pick')
  assert.equal(await page.evaluate(() => document.querySelector('#f-page .ik-combo__value').textContent), 'Phone')
  await page.keyboard.press('Escape')
})

test('opened from the chevron with the control not yet focused, a click on the page closes the list', { skip }, async () => {
  // Focus arrives with the chevron's pointerdown: the focus opened the list, the pointerdown then toggled it shut while its popover still went up, and no later click could close what the component thought was closed.
  await page.evaluate(() => document.activeElement?.blur?.())
  const chevron = await rect('#f-page .ik-combo__chevron')
  await page.mouse.click(chevron.left + chevron.width / 2, chevron.top + chevron.height / 2)
  await page.waitForTimeout(250)
  assert.equal((await listOf('page-combo')).open, true, 'the chevron opens it')
  await page.mouse.click(5, 5)
  await page.waitForTimeout(250)
  assert.equal((await listOf('page-combo')).open, false, 'a click on the page closes it')
  assert.equal(await page.evaluate(() => document.activeElement.id), '', 'and the control gave up focus')
})

test('a list whose options all fit has no scrollbar; past maxRows it scrolls with maxRows whole rows in view', { skip }, async () => {
  // The list was capped at its scrollHeight, which leaves its border out: 2px short, a scrollbar with every option in room.
  const measure = id => page.evaluate(id => {
    const list = document.querySelector(`#${id}`).closest('.ik-combo').querySelector('.ik-combo__list')
    return { rows: list.querySelectorAll('[role="option"]').length, scrollHeight: list.scrollHeight, clientHeight: list.clientHeight }
  }, id)
  await page.click('#long-combo')
  await page.waitForTimeout(250)
  let list = await measure('long-combo')
  assert.equal(list.rows, 1)
  assert.ok(list.scrollHeight <= list.clientHeight, `one option, nothing to scroll: ${list.scrollHeight} > ${list.clientHeight}`)
  await page.keyboard.press('Escape')
  await page.click('#page-combo')
  await page.waitForTimeout(250)
  list = await measure('page-combo')
  assert.equal(list.rows, 9, 'more options than the 7 maxRows')
  assert.ok(list.scrollHeight > list.clientHeight, 'it scrolls')
  near(list.clientHeight, 7 * 34 + 12, 'seven whole rows and the padding in view')
  await page.keyboard.press('Escape')
})

test('narrow, with a chip: the chip and the input share the line, the chevron stays at the end, 36px tall', { skip }, async () => {
  const control = await rect('#f-narrow .ik-combo')
  const chip = await rect('#f-narrow .ik-combo__chip')
  const input = await rect('#f-narrow .ik-combo__input')
  const chevron = await rect('#f-narrow .ik-combo__chevron')
  near(control.height, 36, 'one line of chips: the control\'s height')
  near(chip.top, input.top, 'the chip and the input on one line')
  assert.ok(chevron.left >= input.right - 1, 'the chevron after the input')
  assert.ok(chevron.right <= control.right && chevron.top >= control.top && chevron.bottom <= control.bottom, 'inside the control, at its end')
})

test('a long single value: cut with an ellipsis inside the field, before the clear × and the chevron, within the 36px control', { skip }, async () => {
  // Unbounded, the label wrapped and spilled out of the control, over the caption above, the field below, the × and the chevron.
  const control = await rect('#f-long .ik-combo')
  const value = await rect('#f-long .ik-combo__value')
  const clear = await rect('#f-long .ik-control__button')
  near(control.height, 36, 'the control keeps its height')
  assert.ok(value.top >= control.top - 1 && value.bottom <= control.bottom + 1, `the value inside the control: ${value.top}–${value.bottom} vs ${control.top}–${control.bottom}`)
  assert.ok(value.right <= clear.left + 1, `the value ends before the clear ×: ${value.right} vs ${clear.left}`)
  const cut = await page.evaluate(() => {
    const el = document.querySelector('#f-long .ik-combo__value')
    return { overflows: el.scrollWidth > el.clientWidth, textOverflow: getComputedStyle(el).textOverflow, lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)) }
  })
  assert.equal(cut.overflows, true, 'the label is longer than the field')
  assert.equal(cut.textOverflow, 'ellipsis', 'and cut with an ellipsis')
})

test('a placeholder wider than a narrow field: cut with an ellipsis before the chevron, as a long value is', { skip }, async () => {
  // Unbounded, it was clipped mid-letter ("Any thin") with nothing to say there was more.
  const control = await rect('#f-hint .ik-combo')
  const input = await rect('#f-hint .ik-combo__input')
  const chevron = await rect('#f-hint .ik-combo__chevron')
  near(control.height, 36, 'the control keeps its height')
  assert.ok(input.right <= chevron.left + 1, `the input ends before the chevron: ${input.right} vs ${chevron.left}`)
  const cut = await page.evaluate(() => {
    const el = document.querySelector('#f-hint .ik-combo__input')
    // The placeholder's own width in the input's font (an input's scrollWidth leaves the placeholder out).
    const context = document.createElement('canvas').getContext('2d')
    context.font = getComputedStyle(el).font
    return { overflows: context.measureText(el.placeholder).width > el.clientWidth, textOverflow: getComputedStyle(el).textOverflow }
  })
  assert.equal(cut.overflows, true, 'the placeholder is longer than the field')
  assert.equal(cut.textOverflow, 'ellipsis', 'and cut with an ellipsis')
})

test('inside a scrolling Modal: the list is on top of the dialog, clickable, and follows the control on scroll', { skip }, async () => {
  await page.click('#open')
  await page.waitForTimeout(400)
  await page.evaluate(() => document.querySelector('#modal-combo').scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(100)
  await page.click('#modal-combo')
  await page.waitForTimeout(150)
  let control = await rect('#f-modal .ik-combo')
  let list = await listOf('modal-combo')
  assert.equal(list.open, true)
  assert.equal(list.onTop, true, 'over the dialog, not inert')
  near(list.rect.top - control.bottom, 4, 'under the control')
  await page.click('.ik-combo__list:popover-open .ik-combo__option >> text=Server')
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => window.fixture.inModal.value), [1], 'picked inside the dialog')
  assert.equal((await listOf('modal-combo')).open, true, 'multiple: stays open')
  // The Field is a label: a click on its caption or on a chip's text goes to
  // the input (the first labelable element), never to a chip's ×.
  await page.click('#f-modal .ik-field__label')
  await page.click('#f-modal .ik-combo__chip-label')
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => window.fixture.inModal.value), [1], 'the caption and the chip text take no chip away')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'modal-combo', 'and focus is in the input')
  const chip = await rect('#f-modal .ik-combo__chip')
  const input = await rect('#f-modal .ik-combo__input')
  assert.ok(chip.right <= input.left, 'the chip is drawn before the input')
  // A click on the control's chrome toggles the list, as on the control itself. The caption's
  // press was outside the control and shut the list (the focus it gave the input does not open
  // it), so the chip text's click opened it; the next one shuts it.
  assert.equal((await listOf('modal-combo')).open, true, 'a click on the chip text toggled the list open')
  await page.click('#f-modal .ik-combo__chip-label')
  await page.waitForTimeout(100)
  assert.equal((await listOf('modal-combo')).open, false, 'and the next one toggled it closed')
  await page.click('#modal-combo')
  await page.waitForTimeout(150)
  assert.equal((await listOf('modal-combo')).open, true, 'and the input opens it again')
  // The body scrolls: the list moves with the control.
  await page.evaluate(() => { document.querySelector('#modal .ik-modal__body').scrollTop += 60 })
  await page.waitForTimeout(100)
  control = await rect('#f-modal .ik-combo')
  list = await listOf('modal-combo')
  near(list.rect.top - control.bottom, 4, 'still under the control after a scroll')
  // Scrolled out of the body: the list closes, as the browser's own select closes its list, instead of following the control out of the dialog and up the screen (the top layer is not clipped by the body).
  const gone = await page.evaluate(() => {
    const body = document.querySelector('#modal .ik-modal__body')
    body.scrollTop = 0 // twelve fields sit above the control: back at the top, it is below the body's bottom edge
    return new Promise(resolve => setTimeout(() => {
      const after = document.querySelector('#f-modal .ik-combo').getBoundingClientRect()
      resolve({ controlTop: after.top, bodyBottom: body.getBoundingClientRect().bottom })
    }, 100))
  })
  assert.ok(gone.controlTop >= gone.bodyBottom, `the control is below the body's bottom edge: ${gone.controlTop} vs ${gone.bodyBottom}`)
  assert.equal((await listOf('modal-combo')).open, false, 'the list closed once its control scrolled out of sight')
  // Back in sight, the input opens it again.
  await page.evaluate(() => { document.querySelector('#modal-combo').scrollIntoView({ block: 'center' }) })
  await page.click('#modal-combo')
  await page.waitForTimeout(150)
  assert.equal((await listOf('modal-combo')).open, true, 'reopened once the control is back')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  assert.equal((await listOf('modal-combo')).open, false, 'Escape closes the list')
  assert.equal(await page.evaluate(() => document.querySelector('#modal').open), true, 'and not the dialog')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => document.querySelector('#modal').open), false, 'the next Escape closes the dialog')
})

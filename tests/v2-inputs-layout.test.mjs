import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, slowMotion, until } from './support/browser.mjs'

// The v2 controls share one geometry: 36px tall, the field's full width, a
// 9px radius; the boundary is drawn on focus and on an error, and a resting
// pointer changes nothing (the root's #109: hover looked like focus). A
// textarea grows with its lines between its bounds. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-inputs-page.mjs')
})
after(closeBrowser)

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const rect = selector => page.evaluate(s => document.querySelector(s).getBoundingClientRect().toJSON(), selector)
const shadow = selector => page.evaluate(s => getComputedStyle(document.querySelector(s)).boxShadow, selector)

test('every control is 36px tall, as wide as its field, on a 9px radius', { skip }, async () => {
  for (const [id, field] of [['text', 'f-text'], ['number', 'f-number'], ['date', 'f-date'], ['select', 'f-select']]) {
    const control = await rect(`#${field} .ik-control`)
    const box = await rect(`#${field}`)
    near(control.height, 36, `${id} is 36px tall`)
    near(control.left, box.left, `${id} starts at the field's edge`)
    near(control.right, box.right, `${id} ends at the field's edge`)
    assert.equal(await page.evaluate(s => getComputedStyle(document.querySelector(s)).borderTopLeftRadius, `#${field} .ik-control`), '9px')
  }
  const picker = await rect('#segments')
  near(picker.height, 36, 'the segmented picker is as tall as a control')
  const toggle = await rect('#toggle')
  near(toggle.width, 40, 'a toggle is 40 wide')
  near(toggle.height, 22, 'and 22 tall')
  // A Checkbox's and a Radio's attributes land on their input; the box is its sibling.
  const box = await rect('label.ik-check .ik-check__box')
  near(box.width, 16, 'a checkbox is 16px')
  const dot = await rect('label.ik-radio .ik-radio__dot')
  near(dot.width, 16, 'a radio is 16px')
})

test('a small SearchInput is as tall as a small SegmentedPicker beside it, its × inside the box', { skip }, async () => {
  const search = await rect('#toolbar .ik-control')
  const picker = await rect('#small-segments')
  near(search.height, picker.height, 'a toolbar row is one height')
  near(search.height, 30, 'small is 30px')
  const clear = await rect('#toolbar .ik-control__button')
  assert.ok(clear.top >= search.top && clear.bottom <= search.bottom, `the × stays inside the 30px box (${clear.top}–${clear.bottom} in ${search.top}–${search.bottom})`)
  near((await rect('#f-text .ik-control')).height, 36, 'a TextInput without a size stays 36px')
})

test('a toolbar Button is as tall as a small SearchInput beside it, on its radius', { skip }, async () => {
  const search = await rect('#toolbar .ik-control')
  const button = await rect('#toolbar-button')
  near(button.height, search.height, 'a toolbar row is one height')
  near(button.top, search.top, 'and one line')
  const radius = s => page.evaluate(s => getComputedStyle(document.querySelector(s)).borderTopLeftRadius, s)
  assert.equal(await radius('#toolbar-button'), await radius('#toolbar .ik-control'))
})

test('the boundary shows on focus and on an error; a hover changes nothing', { skip }, async () => {
  const resting = await shadow('#f-text .ik-control')
  await page.hover('#text')
  await page.waitForTimeout(200)
  assert.equal(await shadow('#f-text .ik-control'), resting, 'the pointer over it draws nothing')
  await page.focus('#text')
  await page.waitForTimeout(200)
  const focused = await shadow('#f-text .ik-control')
  assert.notEqual(focused, resting, 'focus draws the ring')
  assert.ok(focused.includes('2px') || focused.split('),').length > 1, 'a ring outside the boundary')
  await page.hover('#f-invalid .ik-control')
  const invalid = await shadow('#f-invalid .ik-control')
  assert.notEqual(invalid, resting, 'an invalid field colours the boundary')
  assert.notEqual(invalid, focused, 'not the focus colour')
  await page.focus('#text')
  await page.keyboard.press('Tab')
  await page.waitForTimeout(100)
})

test('the caption sits 6px over the control, the error 6px under; the date shows its placeholder while empty', { skip }, async () => {
  const label = await rect('#f-text .ik-field__label')
  const control = await rect('#f-text .ik-control')
  near(control.top - label.bottom, 6, 'caption to control')
  const error = await rect('#f-invalid .ik-field__error')
  const invalid = await rect('#f-invalid .ik-control')
  near(error.top - invalid.bottom, 6, 'control to error')
  const placeholder = await page.evaluate(() => {
    const p = document.querySelector('#f-date .ik-date__placeholder')
    return p && getComputedStyle(p).display !== 'none' ? p.textContent : null
  })
  assert.equal(placeholder, 'Pick a date')
})

test('a textarea grows with its lines between minRows and maxRows', { skip }, async () => {
  const two = (await rect('#notes')).height
  await page.fill('#notes', 'a\nb\nc')
  await page.waitForTimeout(100)
  const three = (await rect('#notes')).height
  assert.ok(three > two, `three lines are taller than two (${three} > ${two})`)
  await page.fill('#notes', 'a\nb\nc\nd\ne\nf\ng')
  await page.waitForTimeout(100)
  const capped = (await rect('#notes')).height
  assert.ok(capped > three, 'four lines taller than three')
  assert.ok(capped - three < three - two + 1, 'and no taller than maxRows: the rest scrolls')
})

test('a textarea with preset text inside a Modal opens at its lines, not at minRows', { skip }, async () => {
  await page.fill('#notes', 'a\nb\nc\nd\ne\nf\ng')
  await page.waitForTimeout(100)
  const capped = (await rect('#notes')).height
  // A fit inside the ResizeObserver changes the observed height; done on every notification it is the loop Chromium reports on `window` (not to Playwright's pageerror).
  await page.evaluate(() => { window.resizeErrors = 0; window.addEventListener('error', e => { if (String(e.message).includes('ResizeObserver')) window.resizeErrors += 1 }) })
  await page.click('#open-modal')
  await page.waitForTimeout(500)
  const preset = await rect('#preset')
  near(preset.height, capped, 'six preset lines in a closed dialog: as tall as maxRows once shown')
  assert.equal(await page.evaluate(() => window.resizeErrors), 0, 'no ResizeObserver loop error on open')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => window.fixture.open.value), false)
})

test('a click on the date focuses a part of it to type into; the calendar opens only from the glyph', { skip }, async () => {
  const control = await rect('#f-date .ik-control')
  await page.mouse.click(control.left + 20, control.top + control.height / 2)
  await page.waitForTimeout(200)
  const typing = await page.evaluate(() => {
    const input = document.querySelector('#date')
    return { focus: input.matches(':focus'), pageHasFocus: document.hasFocus(), placeholder: getComputedStyle(document.querySelector('#f-date .ik-date__placeholder')).display }
  })
  // A calendar button stretched over the whole input took every click: the picker opened, focus left the page, the text stayed transparent under the placeholder and nothing typed landed.
  assert.deepEqual(typing, { focus: true, pageHasFocus: true, placeholder: 'none' }, 'the input itself holds focus and shows its parts')
  await page.keyboard.type('05062024')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => window.fixture.date.value), '2024-05-06', 'typed into the parts (en-US: mm dd yyyy)')
  assert.equal(await page.evaluate(() => document.querySelector('#f-date .ik-date__placeholder')), null, 'no placeholder with a date')
  // The glyph at the end opens the picker. With a fine pointer (a desktop) it is the kit's calendar, whose week starts on the page's first day (the browser's own cannot).
  await page.evaluate(() => { window.pickerCalls = []; HTMLInputElement.prototype.showPicker = function () { window.pickerCalls.push(this.id) } })
  await page.click('#f-date .ik-date__icon')
  await until(page, () => Boolean(document.querySelector('#f-date .ik-date__popup')?.matches(':popover-open')), true)
  const calendar = await page.evaluate(() => ({
    calls: window.pickerCalls,
    inCalendar: document.querySelector('#f-date .ik-date__popup').contains(document.activeElement),
    expanded: document.querySelector('#f-date .ik-date__icon').getAttribute('aria-expanded'),
  }))
  assert.deepEqual(calendar, { calls: [], inCalendar: true, expanded: 'true' }, 'the kit\'s calendar opens from the glyph, focus in it')
  await page.keyboard.press('Escape')
  await until(page, () => document.querySelector('#f-date .ik-date__popup') === null, true)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'date', 'Escape closes it, the input focused again')
  // A touch screen gets the system picker: the input's own `showPicker()`. Headless Chromium shows nothing of the popup to the page, so the call is what is seen.
  await page.evaluate(() => {
    window.realMatchMedia = window.matchMedia
    window.matchMedia = query => (query === '(pointer: fine)' ? { matches: false, media: query, addEventListener() {}, removeEventListener() {} } : window.realMatchMedia(query))
  })
  await page.click('#f-date .ik-date__icon')
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => ({ calls: window.pickerCalls, active: document.activeElement.id })), { calls: ['date'], active: 'date' }, 'the system picker opens from the glyph on a touch screen, the input focused')
  await page.evaluate(() => { window.matchMedia = window.realMatchMedia })
  // Not from a click on the date itself.
  await page.mouse.click(control.left + 20, control.top + control.height / 2)
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => window.pickerCalls), ['date'], 'a click on the text only focuses')
  await page.evaluate(() => { window.fixture.date.value = null })
  await page.waitForTimeout(100)
})

test('a Select opens the kit\'s list where the browser hands it over (base-select): 34px rows in the ComboBox\'s panel', { skip }, async () => {
  // It comes in: the picker's transition runs right after it opens (popup.css), the chevron turns.
  const opacity = () => Number(getComputedStyle(document.querySelector('#select'), '::picker(select)').opacity)
  const fading = await slowMotion(page, async () => {
    await page.click('#select')
    await until(page, () => Number(getComputedStyle(document.querySelector('#select'), '::picker(select)').opacity) > 0, true)
    return page.evaluate(opacity)
  })
  assert.ok(fading > 0 && fading < 1, `the picker fades in (opacity ${fading} on its way)`)
  await until(page, () => Number(getComputedStyle(document.querySelector('#select'), '::picker(select)').opacity) === 1 && document.querySelector('#f-select .ik-select__chevron svg').getAnimations().length === 0, true)
  const open = await page.evaluate(() => {
    const select = document.querySelector('#select')
    const row = select.options[1]
    const picker = getComputedStyle(select, '::picker(select)')
    // The kit's surface-2 as the browser resolves it, whatever its value.
    const probe = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'background: var(--color-surface-2)' }))
    const surface2 = getComputedStyle(probe).backgroundColor
    probe.remove()
    return { surface2, open: select.matches(':open'), appearance: getComputedStyle(select).appearance, row: row.getBoundingClientRect().height, rowRadius: getComputedStyle(row).borderTopLeftRadius, panel: picker.backgroundColor, panelRadius: picker.borderTopLeftRadius, chevron: getComputedStyle(document.querySelector('#f-select .ik-select__chevron svg')).transform }
  })
  assert.equal(open.open, true, 'open')
  assert.equal(open.chevron, 'matrix(-1, 0, 0, -1, 0, 0)', 'the chevron is turned while the list is open')
  assert.equal(open.appearance, 'base-select')
  near(open.row, 34, 'a row is 34px')
  assert.equal(open.rowRadius, '7px')
  assert.equal(open.panelRadius, '10px', 'the panel on a 10px radius')
  assert.notEqual(open.surface2, 'rgba(0, 0, 0, 0)', 'the page has the kit\'s surface-2')
  assert.equal(open.panel, open.surface2, 'surface-2, not the browser\'s white')
  await page.keyboard.press('Escape')
  assert.equal(await until(page, () => document.querySelector('#select').matches(':open'), false), false)
})

test('a SegmentedPicker\'s thumb sits under the chosen segment and slides to the next one', { skip }, async () => {
  const under = async () => {
    const active = await rect('#segments .ik-segments__option--active')
    const thumb = await rect('#segments .ik-segments__thumb')
    near(thumb.left, active.left, 'the thumb starts where the chosen segment starts')
    near(thumb.width, active.width, 'and is as wide')
  }
  const slid = () => until(page, () => document.querySelector('#segments .ik-segments__thumb').getAnimations().length, 0)
  await under()
  const sliding = await slowMotion(page, async () => {
    await page.click('#segments .ik-segments__option >> text=Gone')
    return until(page, () => document.querySelector('#segments .ik-segments__thumb').getAnimations().some(a => a.playState === 'running'), true)
  })
  assert.ok(sliding, 'the thumb is on its way')
  await slid()
  await under()
  await page.click('#segments .ik-segments__option >> text=Owned')
  await slid()
  await under()
})

test('a SegmentedPicker mounted inside a closed Modal lands under its segment on open, without a slide, on every open', { skip }, async () => {
  // Measured from the elements' offsets, not their rects: the panel is still scaling in.
  const placed = () => page.evaluate(() => {
    const thumb = document.querySelector('#modal-segments .ik-segments__thumb')
    const active = document.querySelector('#modal-segments .ik-segments__option--active')
    return { left: thumb.style.left, width: thumb.style.width, activeLeft: `${active.offsetLeft}px`, activeWidth: `${active.offsetWidth}px`, sliding: thumb.getAnimations().some(a => a.playState === 'running') }
  })
  try {
    for (const round of ['first open', 'reopen']) {
      await page.click('#open-modal')
      await page.waitForTimeout(40)
      const at40 = await placed()
      assert.notEqual(at40.activeWidth, '0px', `${round}: the chosen segment has a size`)
      assert.equal(at40.left, at40.activeLeft, `${round}: the thumb is where the chosen segment is at 40ms`)
      assert.equal(at40.width, at40.activeWidth, `${round}: and as wide`)
      assert.equal(at40.sliding, false, `${round}: it got there without a slide`)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
    }
    assert.equal(await page.evaluate(() => window.fixture.open.value), false)
  } finally {
    // A failed round leaves the dialog open for the tests after this one.
    await page.evaluate(() => { window.fixture.open.value = false })
    await page.waitForTimeout(400)
  }
})

test('a SegmentedPicker\'s label paints over its thumb', { skip }, async () => {
  // Hit-testing follows paint order; the thumb's `pointer-events: none` is lifted for the probe so it can be hit at all.
  const order = await page.evaluate(() => {
    const thumb = document.querySelector('#segments .ik-segments__thumb')
    const label = document.querySelector('#segments .ik-segments__option--active .ik-segments__label')
    const { left, top, width, height } = label.getBoundingClientRect()
    thumb.style.pointerEvents = 'auto'
    try { return document.elementFromPoint(left + width / 2, top + height / 2)?.className } finally { thumb.style.pointerEvents = '' }
  })
  assert.equal(order, 'ik-segments__label', 'the chosen segment\'s label is what a point at its centre hits, not the thumb')
  // And that order stays inside the picker: a later overlay with no z-index (a sheet's sticky footer) covers the labels as it covers the track.
  const covered = await page.evaluate(() => {
    const at = selector => { const { left, top, width, height } = document.querySelector(selector).getBoundingClientRect(); return document.elementFromPoint(left + width / 2, top + height / 2)?.id }
    return [at('#covered-segments .ik-segments__option--active .ik-segments__label'), at('#covered-segments .ik-segments__option:not(.ik-segments__option--active) .ik-segments__label'), at('#covered-segments')]
  })
  assert.deepEqual(covered, ['cover', 'cover', 'cover'], 'the chosen label, another label and the track all hit the overlay')
})

test('on a phone a Select keeps the system\'s picker: no base-select under a coarse pointer', { skip }, async () => {
  const phone = await openPage('../fixtures/v2-inputs-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    await phone.waitForTimeout(300)
    const state = await phone.evaluate(() => ({ coarse: matchMedia('(pointer: coarse)').matches, appearance: getComputedStyle(document.querySelector('#select')).appearance }))
    assert.equal(state.coarse, true, 'the page is a touch one')
    assert.notEqual(state.appearance, 'base-select', 'the browser\'s own list: the system\'s picker on a phone')
  } finally {
    await phone.close()
  }
})

test('a clearable Select reaches null by keyboard: the placeholder is in the list', { skip }, async () => {
  assert.equal(await page.evaluate(() => window.fixture.cleared.value), 'EUR')
  // With the list drawn by the page (base-select) a key on the closed control opens it; the choice is made in the list and Enter takes it.
  const pick = async (id, key) => {
    await page.focus(`#${id}`)
    await page.keyboard.press('Space')
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(id => document.querySelector(`#${id}`).matches(':open'), id), true, 'Space opens the list')
    await page.keyboard.press(key)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(id => document.querySelector(`#${id}`).matches(':open'), id), false, 'Enter closes it')
  }
  await pick('select-clear', 'Home')
  assert.equal(await page.evaluate(() => window.fixture.cleared.value), null, 'Home lands on the placeholder: null')
  assert.equal(await page.evaluate(() => document.querySelector('#f-clear .ik-select').classList.contains('ik-select--empty')), true, 'the placeholder look')
  await pick('select-clear', 'End')
  assert.equal(await page.evaluate(() => window.fixture.cleared.value), 'UAH')
  // Not clearable: the placeholder is hidden from the list, so Home stays on the first option.
  await pick('select', 'End')
  await pick('select', 'Home')
  assert.equal(await page.evaluate(() => document.querySelector('#select').value), '0', 'the first option, not the placeholder')
})

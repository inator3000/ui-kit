import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// A v2 Modal is a native dialog: the page behind it is inert, Escape and a
// click outside ask to close, a dirty one asks "Discard changes?" first, a
// busy one does not close at all, and focus lands on the first control of
// the body. Its geometry is its contract: the 22px inset, the title 18px
// from the top, the footer's line. Needs the top layer, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-modal-page.mjs')
})
after(closeBrowser)

const settle = () => settled(page, 300)
const rect = selector => page.evaluate(s => document.querySelector(s)?.getBoundingClientRect().toJSON() ?? null, selector)
const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const isOpen = id => page.evaluate(id => document.querySelector(`#${id}`).open, id)
const log = () => page.evaluate(() => window.fixture.log.value)
const set = (name, value) => page.evaluate(([name, value]) => { window.fixture[name].value = value }, [name, value])

// Records, on the page, the frame after `dialog` opens (its panel's
// transition starts then): the focused element's id or text, whether a
// transition runs on the panel, and the first scale of its transform one.
// Read with `opening()` whenever the press that opens it arrives.
const watchOpening = (dialog, panel) => page.evaluate(([dialog, panel]) => {
  const element = document.querySelector(dialog)
  window.opening = new Promise((resolve) => {
    const watch = new MutationObserver(() => {
      if (!element.open) return
      watch.disconnect()
      requestAnimationFrame(() => {
        const transitions = document.querySelector(panel).getAnimations().filter(a => a instanceof CSSTransition)
        const transform = transitions.find(a => a.transitionProperty === 'transform')
        resolve({
          focused: document.activeElement.id || document.activeElement.textContent.trim(),
          running: transitions.some(a => a.playState === 'running'),
          from: transform ? new DOMMatrix(transform.effect.getKeyframes()[0].transform).a : null,
        })
      })
    })
    watch.observe(element, { attributes: true, attributeFilter: ['open'] })
  })
}, [dialog, panel])
const opening = () => page.evaluate(() => window.opening)

// Whatever the last test left open closes (its leave logs after 220ms), then the log is cleared.
beforeEach(async () => {
  if (skip) return
  await page.evaluate(() => {
    for (const key of ['open', 'rows', 'confirm', 'dirty', 'busy', 'tall', 'lazy', 'reload', 'reloadLoading', 'confirmInput', 'files', 'picker', 'aside', 'card', 'headerAction']) window.fixture[key].value = false
    window.fixture.name.value = ''
  })
  await until(page, () => [...document.querySelectorAll('dialog')].some(dialog => dialog.open), false)
  await page.evaluate(() => { window.fixture.log.value = [] })
})

// What happens inside a transition is driven and read on the page, in one
// evaluate: a round trip from here can take longer than the 220ms on a
// loaded machine, while the page's frames and timers keep their order (a
// wait there of 400ms ends after a dialog's own 220ms timer, however late).

test('opens as a modal dialog on the top layer, focuses the first control, and the page behind is inert', { skip }, async () => {
  await watchOpening('#form', '#form .ik-modal__panel')
  await page.click('#open')
  const opened = await opening()
  // It comes in, not just appears: the panel's transition is running right after the open class lands. A smoke check: headless Chromium computes the closed look in the frame before the open class anyway, so it cannot catch a missing style flush in `useDialog` (a real browser on the docs-site showed the panel just appearing).
  // Focus is placed before the first frame, not after the transition: `showModal()` puts it on the × (the first control in the DOM), and that showed for 220ms.
  assert.equal(opened.focused, 'name', 'the body\'s first control holds focus while the panel is still coming in')
  assert.ok(opened.running, 'the panel transitions in')
  // And grows from half its size, so the growth from the press can be seen (from 92% it could not).
  assert.ok(opened.from !== null && Math.abs(opened.from - .5) < .01, `the transform transition starts at half size: ${opened.from}`)
  await settle()
  // It grows from the button that opened it: the panel's transform origin is the press, in the panel's own coordinates, past the panel's edge when the button is outside it (naive's modals did this; a dialog opened with no recent press grows from its centre). Read once the panel is at rest, so its rect is its untransformed box.
  const originOf = () => page.evaluate(() => {
    const button = document.querySelector('#open').getBoundingClientRect()
    const panel = document.querySelector('#form .ik-modal__panel')
    const rect = panel.getBoundingClientRect()
    const [x, y] = getComputedStyle(panel).transformOrigin.split(' ').map(parseFloat)
    return { x, y, pressX: button.left + button.width / 2 - rect.left, pressY: button.top + button.height / 2 - rect.top, centreX: rect.width / 2, centreY: rect.height / 2 }
  })
  const pressed = await originOf()
  assert.ok(pressed.pressX < 0 && pressed.pressY < 0, `the fixture's button is above and to the left of the panel: ${pressed.pressX}, ${pressed.pressY}`)
  near(pressed.x, pressed.pressX, 'origin x on the press, past the panel\'s left edge')
  near(pressed.y, pressed.pressY, 'origin y on the press, past the panel\'s top edge')
  assert.equal(await isOpen('form'), true)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'name', 'the body\'s first control holds focus, not the × and not Save')
  assert.deepEqual(await log(), ['entered'])
  assert.equal(await page.evaluate(() => document.querySelector('#open').matches(':modal *, :modal') || document.querySelector('#form').matches(':modal')), true, 'the dialog is :modal')
  // Tab stays inside: from the last control it wraps to the first.
  await page.focus('#save')
  await page.keyboard.press('Tab')
  const after = await page.evaluate(() => document.activeElement.id || document.activeElement.className)
  assert.ok(after !== 'open', `focus did not leave the dialog (went to ${after})`)
  // Opened by the application with no press in the last second: from its centre.
  await set('open', false)
  await page.waitForTimeout(1100)
  await set('open', true)
  await settle()
  const centred = await originOf()
  near(centred.x, centred.centreX, 'origin x at the centre')
  near(centred.y, centred.centreY, 'origin y at the centre')
  // A press past the panel's far corner: the origin lands there, past the panel's width and height, measured in the box the transform applies to (while the panel is still scaled, its rect is smaller than that box).
  await set('open', false)
  await settle()
  const viewport = page.viewportSize()
  await page.mouse.click(viewport.width - 4, viewport.height - 4)
  await set('open', true)
  await page.waitForTimeout(60)
  const corner = await page.evaluate(() => {
    const panel = document.querySelector('#form .ik-modal__panel')
    const dialog = document.querySelector('#form').getBoundingClientRect()
    const [x, y] = getComputedStyle(panel).transformOrigin.split(' ').map(parseFloat)
    return { x, y, pressX: innerWidth - 4 - (dialog.left + panel.offsetLeft), pressY: innerHeight - 4 - (dialog.top + panel.offsetTop), width: panel.offsetWidth, height: panel.offsetHeight }
  })
  assert.ok(corner.pressX > corner.width && corner.pressY > corner.height, `the corner is past the panel: ${corner.pressX}×${corner.pressY} vs ${corner.width}×${corner.height}`)
  near(corner.x, corner.pressX, 'origin x on the corner press, past the panel\'s width')
  near(corner.y, corner.pressY, 'origin y on the corner press, past the panel\'s height')
})

// Two openings that a placement made only right after `showModal()` missed
// (Rei, #155 r1): a body rendered with the open flag (the `show` watcher
// runs `enter()` before the slot re-renders, so the first control is not
// there yet), and a reopen inside the 220ms leave (the element is still
// open, so `showModal()` does not run again, and focus stayed on the ×
// that closed it).
test('a body rendered with the open flag gets focus before the first frame; a reopen inside the leave places focus again', { skip }, async () => {
  const focusedId = () => page.evaluate(() => document.activeElement.id || document.activeElement.className)
  const firstFrame = await page.evaluate(async () => {
    window.fixture.lazy.value = true
    await new Promise(requestAnimationFrame)
    return document.activeElement.id || document.activeElement.className
  })
  assert.equal(firstFrame, 'lazy-field', 'the field holds focus in the first frame, while the panel is coming in, not the panel')
  await until(page, () => document.querySelector('#lazy .ik-modal__panel').getAnimations().length, 0)
  assert.equal(await focusedId(), 'lazy-field', 'and once it is in')
  await set('lazy', false)
  await until(page, () => document.querySelector('#lazy').open, false)

  // The × pressed (it has focus), and 80ms into the leave the dialog asked for again.
  const reopen = (dialog, flag) => page.evaluate(async ([dialog, flag]) => {
    const close = document.querySelector(`#${dialog} .ik-modal__close`)
    close.focus()
    close.click()
    await new Promise(resolve => setTimeout(resolve, 80))
    const inside = document.querySelector(`#${dialog}`).open
    window.fixture[flag].value = true
    await new Promise(requestAnimationFrame)
    const focused = document.activeElement.id || document.activeElement.textContent.trim()
    await new Promise(resolve => setTimeout(resolve, 400))
    return { inside, focused, held: document.querySelector(`#${dialog}`).open && window.fixture[flag].value }
  }, [dialog, flag])
  await page.click('#open')
  await until(page, () => window.fixture.log.value.includes('entered'), true)
  assert.deepEqual(await reopen('form', 'open'), { inside: true, focused: 'name', held: true }, 'reopened inside the leave: the first control again, not the × that closed it, and it stays open')
  assert.equal(await focusedId(), 'name')
  await set('open', false)
  await until(page, () => document.querySelector('#form').open, false)

  // The question's Cancel, the same way.
  await page.click('#open-confirm')
  await until(page, () => document.querySelector('#confirm').matches('[open].ik-confirm--open') && document.querySelector('#confirm').getAnimations({ subtree: true }).length === 0, true)
  assert.deepEqual(await reopen('confirm', 'confirm'), { inside: true, focused: 'Cancel', held: true }, 'the question reopened inside its leave: Cancel again, not the ×')
})

// A body re-rendered as it opens: the field left from the last time is what
// `shown` focuses, then the slot swaps it for a Loading and the browser drops
// the focus to the page's body, behind the dialog. When the field comes back
// it takes the focus, as for a body still loading (thinginator's card and
// Mark done dialogs opened with the focus on <body>).
test('a body re-rendered as it opens, its focused field taken away, gives the focus to the field that comes', { skip }, async () => {
  const focused = await page.evaluate(async () => {
    const name = () => document.activeElement === document.body ? 'body' : (document.activeElement.id || document.activeElement.className)
    window.fixture.reload.value = true
    window.fixture.reloadLoading.value = true
    await new Promise(resolve => setTimeout(resolve, 60))
    const loading = name()
    window.fixture.reloadLoading.value = false
    await new Promise(resolve => setTimeout(resolve, 60))
    return { loading, loaded: name() }
  })
  assert.equal(focused.loaded, 'reload-field', `the field that came takes the focus (while loading: ${focused.loading})`)
  await set('reload', false)
  await until(page, () => document.querySelector('#reload').open, false)
})

// Only the control the kit placed the focus on: one the user moved to and
// that then goes (a row's ×) does not send the focus to the body's first
// field, out of sight at the top of a tall form.
test('a control the user moved to and that goes leaves the focus off the first field', { skip }, async () => {
  await page.click('#open')
  await until(page, () => document.activeElement?.id, 'name')
  const after = await page.evaluate(async () => {
    const shop = document.querySelector('#shop')
    const [parent, next] = [shop.parentNode, shop.nextSibling]
    shop.focus()
    shop.remove()
    await new Promise(resolve => setTimeout(resolve, 60))
    const at = document.activeElement.id || document.activeElement.tagName
    // Put back, for the cases after this one.
    parent.insertBefore(shop, next)
    return at
  })
  assert.notEqual(after, 'name', 'not moved to the first field')
  await set('open', false)
  await until(page, () => document.querySelector('#form').open, false)
})

// The same when the control the kit focused goes with it: the user had
// moved on from it, so neither counts.
test('the user moved on, the kit\'s control and theirs taken away together, leaves the focus off the first field', { skip }, async () => {
  await page.click('#open')
  await until(page, () => document.activeElement?.id, 'name')
  const after = await page.evaluate(async () => {
    const shop = document.querySelector('#shop')
    const name = document.querySelector('#name')
    const places = [name, shop].map(el => [el, el.parentNode, el.nextSibling])
    shop.focus()
    name.remove()
    shop.remove()
    await new Promise(resolve => setTimeout(resolve, 60))
    const at = document.activeElement.id || document.activeElement.tagName
    // Put back, for the cases after this one.
    for (const [el, parent, next] of places) parent.insertBefore(el, next)
    return at
  })
  assert.notEqual(after, 'price', 'not moved to the first field left')
  await set('open', false)
  await until(page, () => document.querySelector('#form').open, false)
})

// The leave's own `close()` queues a `close` event; an application that asks
// for the dialog again in the task the leave ends in has it up again when
// that event arrives, and the event is no browser closing it (which would be
// dismissed: a clean dialog closes). Seen in CI as "the reopen held" failing
// under load, when the page ran the leave's timer and the reopen back to back.
test('a dialog asked for again in the task its leave closes it in stays open', { skip }, async () => {
  await page.click('#open')
  await until(page, () => window.fixture.log.value.includes('entered'), true)
  const after = await page.evaluate(async () => {
    const dialog = document.querySelector('#form')
    dialog.close = function () {
      HTMLDialogElement.prototype.close.call(this)
      window.fixture.open.value = true
    }
    try {
      window.fixture.open.value = false
      await new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }))
    } finally {
      delete dialog.close
    }
    await new Promise(resolve => setTimeout(resolve, 400))
    return { open: dialog.open, flag: window.fixture.open.value, log: window.fixture.log.value }
  })
  assert.deepEqual(after, { open: true, flag: true, log: ['entered', 'left', 'entered'] }, 'up again, and nothing asked to close it')
})

test('Escape, a click on the backdrop and Cancel close a clean dialog; focus goes back to the opener', { skip }, async () => {
  await page.click('#open')
  await settle()
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('form'), false, 'Escape closed it')
  assert.deepEqual(await log(), ['entered', 'show:false', 'left'])
  assert.equal(await page.evaluate(() => document.activeElement.id), 'open', 'focus returned to the button that opened it')

  await page.click('#open')
  await settle()
  await page.mouse.click(4, 4)
  await settle()
  assert.equal(await isOpen('form'), false, 'a click on the backdrop closed it')

  await page.click('#open')
  await settle()
  await page.click('#cancel')
  await settle()
  assert.equal(await isOpen('form'), false, 'Cancel (requestClose) closed it')
})

// Chromium fires `cancel` at a file input whose picker was dismissed, and it
// bubbles (HTML: "fire an event named cancel at element, with the bubbles
// attribute initialized to true"); headless Chromium shows no picker, so the
// event is fired here as the browser fires it.
const pickerDismissed = selector => page.evaluate(s => document.querySelector(s).dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true })), selector)

test('a file picker dismissed inside the dialog leaves it open, dirty or not; Escape still closes it, through the guard', { skip }, async () => {
  await set('files', true)
  await settle()
  await pickerDismissed('#photos')
  await settle()
  assert.equal(await isOpen('files'), true, 'the picker\'s cancel did not close the dialog')
  assert.deepEqual(await log(), [], 'nor asked to')
  // A `close` from inside is not the dialog's own either.
  await page.evaluate(() => document.querySelector('#photos').dispatchEvent(new Event('close', { bubbles: true })))
  await settle()
  assert.equal(await isOpen('files'), true, 'a bubbled close did not close it')
  await set('dirty', true)
  await pickerDismissed('#photos')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('#files > .ik-modal__panel > .ik-confirm').open), false, 'dirty: no "Discard changes?" either')
  await page.focus('#photos')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('#files > .ik-modal__panel > .ik-confirm').open), true, 'Escape on a dirty one asks')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('files'), true, 'kept editing')
  await set('dirty', false)
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('files'), false, 'Escape closes a clean one')
  assert.deepEqual(await log(), ['files:false'])
})

// Sets the fixture's `flag` to `value` and reads the transitions it starts on
// the panel at `selector`, in the frame they start, on the page: whether the
// dialog is still open, each running property's first and last value (a
// transform as its scale, null when its keyframes keep the sheet's `var()`),
// and the transform's vertical offset at both ends, read with the transition
// held there. A leave starts in the flags' own flush, before any timer can
// close the dialog; an enter in the frame after `showModal()`.
const flip = (on, flag, value, selector) => on.evaluate(async ([flag, value, selector]) => {
  window.fixture[flag].value = value
  const panel = document.querySelector(selector)
  const running = () => panel.getAnimations().filter(a => a instanceof CSSTransition && a.playState === 'running')
  for (let microtask = 0; microtask < 5; microtask += 1) await Promise.resolve()
  for (let frame = 0; frame < 60 && !running().some(a => a.transitionProperty === 'transform'); frame += 1) await new Promise(requestAnimationFrame)
  const read = (property, value) => {
    if (property !== 'transform') return Number(value)
    try { return new DOMMatrix(value).a } catch { return null }
  }
  const transitions = Object.fromEntries(running().map((a) => {
    const frames = a.effect.getKeyframes()
    return [a.transitionProperty, [read(a.transitionProperty, frames[0][a.transitionProperty]), read(a.transitionProperty, frames.at(-1)[a.transitionProperty])]]
  }))
  const transform = running().find(a => a.transitionProperty === 'transform')
  let offset = null
  if (transform) {
    transform.pause()
    const at = (time) => {
      transform.currentTime = time
      return new DOMMatrix(getComputedStyle(panel).transform).f
    }
    offset = [at(0), at(transform.effect.getTiming().duration - 1)]
    transform.play()
  }
  return { open: panel.closest('dialog').open, transitions, offset }
}, [flag, value, selector])
const near1 = (value, to) => value !== null && value !== undefined && Math.abs(value - to) < .01

test('a dialog opened inside another comes in and goes out on its own: the outer one being open does not hold its panel', { skip }, async () => {
  await set('files', true)
  await until(page, () => document.querySelector('#files').matches('[open].ik-modal--open') && document.querySelector('#files .ik-modal__panel').getAnimations().length === 0, true)
  const entering = await flip(page, 'picker', true, '#picker .ik-modal__panel')
  assert.ok(near1(entering.transitions.transform?.[0], .5), `the inner panel grows in from half size: ${JSON.stringify(entering)}`)
  await until(page, () => document.querySelector('#picker .ik-modal__panel').getAnimations().length, 0)
  // Leaving, it fades and shrinks while its dialog is still open; it does not stay whole for 220ms and vanish.
  const leaving = await flip(page, 'picker', false, '#picker .ik-modal__panel')
  assert.equal(leaving.open, true, 'the inner dialog is still open while its panel leaves')
  assert.equal(leaving.transitions.opacity?.[1], 0, `the opacity transition runs to 0: ${JSON.stringify(leaving)}`)
  assert.ok(near1(leaving.transitions.transform?.[1], .5), `the transform transition runs to half size: ${JSON.stringify(leaving)}`)
  assert.equal(await until(page, () => document.querySelector('#picker').open, false), false)
  assert.equal(await isOpen('files'), true, 'the outer dialog stays')
  // On a phone both are sheets: the inner one slides up, and down again.
  const phone = await openPage('../fixtures/v2-modal-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    await phone.evaluate(() => { window.fixture.files.value = true })
    await until(phone, () => document.querySelector('#files').matches('[open].ik-modal--open') && document.querySelector('#files .ik-modal__panel').getAnimations().length === 0, true)
    const { offset: up } = await flip(phone, 'picker', true, '#picker .ik-modal__panel')
    assert.ok(up && up[0] > 0 && Math.abs(up.at(-1)) < 1, `the inner sheet slides up from below: ${up}`)
    await until(phone, () => document.querySelector('#picker .ik-modal__panel').getAnimations().length, 0)
    const { offset: down } = await flip(phone, 'picker', false, '#picker .ik-modal__panel')
    assert.ok(down && Math.abs(down[0]) < 1 && down.at(-1) > 0, `the inner sheet slides down: ${down}`)
  } finally {
    await phone.close()
  }
})

test('ConfirmDialog: a picker dismissed in its content does not answer it', { skip }, async () => {
  await set('confirmInput', true)
  await settle()
  await pickerDismissed('#confirm-field')
  await settle()
  assert.equal(await isOpen('confirm-input'), true, 'still asking')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('confirm-input'), false, 'Escape answers it')
})

test('a dirty dialog asks "Discard changes?" first; Keep editing keeps it, Discard closes it', { skip }, async () => {
  await set('dirty', true)
  await page.click('#open')
  await settle()
  await watchOpening('#form .ik-confirm', '#form .ik-confirm__panel')
  await page.keyboard.press('Escape')
  const asked = await opening()
  // Cancel holds focus while the question is still coming in, not the ×: with the keyboard the last thing used, the ×'s ring showed for 220ms.
  assert.equal(asked.focused, 'Keep editing', 'Cancel focused while the question is still coming in')
  // The question grows from half its size too, the same fix as the Modal's.
  assert.ok(asked.from !== null && Math.abs(asked.from - .5) < .01, `the confirm's transform transition starts at half size: ${asked.from}`)
  await settle()
  assert.equal(await isOpen('form'), true, 'still open')
  const confirm = await page.evaluate(() => {
    const d = document.querySelector('#form .ik-confirm')
    return d && { open: d.open, title: d.querySelector('.ik-confirm__title').textContent, focused: document.activeElement.textContent.trim() }
  })
  assert.deepEqual(confirm, { open: true, title: 'Discard changes?', focused: 'Keep editing' }, 'the question is up, Cancel focused')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('#form .ik-confirm').open), false, 'the question is gone')
  assert.equal(await isOpen('form'), true, 'Escape on the question kept editing')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'name', 'focus is back in the form')

  await page.click('#cancel')
  await settle()
  await page.click('#form .ik-confirm .ik-button--primary')
  await settle()
  assert.equal(await isOpen('form'), false, 'Discard closed the dialog')
})

test('a busy dialog does not close: not on Escape, not on the backdrop, not on the ×', { skip }, async () => {
  await set('busy', true)
  await page.click('#open')
  await settle()
  await page.keyboard.press('Escape')
  await page.mouse.click(4, 4)
  await settle()
  assert.equal(await isOpen('form'), true)
  assert.equal(await page.evaluate(() => document.querySelector('#form .ik-modal__close').disabled), true, 'the × is disabled')
  assert.equal(await page.evaluate(() => document.querySelector('#form').getAttribute('aria-busy')), 'true')
  await set('busy', false)
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('form'), false, 'closes once no longer busy')
})

// Escape grants no user activation, so after a few of them in a row Chromium
// closes the element itself, whatever `cancel` said: the dialog must come
// straight back and keep its rule (Rei, #150 r1).
test('Escape pressed again and again with no click between: a dirty dialog keeps asking, a busy one stays', { skip }, async () => {
  // On a fresh page: which of these Escapes Chromium honours comes from its
  // close-watcher accounting (one more prevented `cancel` per user
  // activation), carried over from every click and `showModal()` the tests
  // before this made. The counts below hold from a known start.
  await page.close()
  page = await openPage('../fixtures/v2-modal-page.mjs')
  // The question must be the thing on top: what a click at its centre hits.
  const questionOnTop = () => page.evaluate(() => {
    const form = document.querySelector('#form')
    const confirm = form.querySelector('.ik-confirm')
    const panel = confirm.querySelector('.ik-confirm__panel')
    const box = panel.getBoundingClientRect()
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    return { formOpen: form.open, confirmOpen: confirm.open, onTop: panel.contains(hit), focused: document.activeElement.textContent.trim(), name: document.querySelector('#name').value, show: window.fixture.open.value }
  })
  // Odd and even counts: with an odd one the browser's own close lands while
  // the question is up, and showing the form again must not cover it.
  for (const presses of [5, 8]) {
    await set('dirty', true)
    await page.click('#open')
    await settle()
    await page.fill('#name', 'kept')
    for (let i = 0; i < presses; i += 1) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(80)
    }
    // Longer than the transition and the question's own settling: a question
    // that answered itself on the raise would be gone by now.
    await page.waitForTimeout(600)
    const state = await questionOnTop()
    assert.equal(state.show, true, `${presses}: the owner still wants it open`)
    assert.equal(state.formOpen, true, `${presses}: the dialog is open`)
    assert.equal(state.name, 'kept', `${presses}: with its edits`)
    assert.equal(state.confirmOpen, true, `${presses}: the question is up`)
    assert.equal(state.onTop, true, `${presses}: and on top`)
    assert.equal(state.focused, 'Keep editing', `${presses}: Cancel focused`)
    await page.click('#form .ik-confirm .ik-button:not(.ik-button--primary)')
    await settle()
    assert.equal(await isOpen('form'), true, `${presses}: Keep editing keeps it`)
    await page.click('#cancel')
    await settle()
    await page.click('#form .ik-confirm .ik-button--primary')
    await settle()
    assert.equal(await isOpen('form'), false, `${presses}: Discard closes it`)
  }

  // Focus goes back to the control the user was in, not the first one.
  await set('dirty', false)
  await page.click('#open')
  await settle()
  await page.fill('#shop', 'x')
  await set('busy', true)
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(80)
  }
  await settle()
  assert.equal(await isOpen('form'), true)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'shop', 'focus is back in the field the user was in')
  await set('busy', false)
  await page.keyboard.press('Escape')
  await settle()

  await set('busy', true)
  await page.click('#open')
  await settle()
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(80)
  }
  await settle()
  assert.equal(await isOpen('form'), true, 'a busy dialog is still open')
  assert.equal(await page.evaluate(() => window.fixture.open.value), true)
  await set('busy', false)
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('form'), false, 'and closes once it is not')
  assert.deepEqual((await log()).slice(-2), ['show:false', 'left'], 'after-leave still comes')
})

// The browser closes the question itself, right after it was asked again
// (an Escape 50ms after the one that opened it, with the one before taken
// as the answer): `showModal()` puts focus on the ×, the answer is not
// taken (the held-Escape rule: not before the transition is over), and the
// question stays. Cancel must hold the focus, as on any open (Rei, after
// #155: the placement moved to `shown`, which the re-show does not call).
test('the browser closing the question just asked again: it stays, Cancel focused, not the ×', { skip }, async () => {
  // The second Escape must land inside the question's 220ms, or it is an
  // answer and this is another scenario. The page records how far in the
  // question's transition was when it landed; a loaded machine that
  // delivered it late sets the whole thing up again, on a fresh page each
  // time: which Escape Chromium honours is its close-watcher accounting,
  // from a known start (as in the held-Escape test above).
  const question = () => document.querySelector('#form .ik-confirm').open
  let landedAt = null
  for (let attempt = 0; attempt < 5 && !(landedAt !== null && landedAt < 150); attempt += 1) {
    await page.close()
    page = await openPage('../fixtures/v2-modal-page.mjs')
    await set('dirty', true)
    await page.click('#open')
    await settle()
    await page.fill('#name', 'kept')
    await page.keyboard.press('Escape') // asks
    await page.waitForTimeout(50)
    await page.keyboard.press('Escape') // Keep editing: the question leaves
    assert.equal(await until(page, question, false), false, 'the question is gone')
    await page.keyboard.press('Escape') // asks again
    await page.waitForTimeout(50)
    await page.evaluate(() => {
      window.landedAt = null
      document.addEventListener('keydown', () => {
        const transition = document.querySelector('#form .ik-confirm__panel').getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === 'transform')
        window.landedAt = transition ? transition.currentTime : Infinity
      }, { capture: true, once: true })
    })
    await page.keyboard.press('Escape') // inside the transition: not an answer; Chromium closes the element itself
    landedAt = await page.evaluate(() => window.landedAt)
  }
  assert.ok(landedAt !== null && landedAt < 150, `an Escape landed inside the question's transition: at ${landedAt}ms`)
  await page.waitForTimeout(700)
  const state = await page.evaluate(() => ({
    form: document.querySelector('#form').open,
    confirm: document.querySelector('#form .ik-confirm').open,
    name: document.querySelector('#name').value,
    show: window.fixture.open.value,
  }))
  assert.deepEqual(state, { form: true, confirm: true, name: 'kept', show: true }, 'the question is up over the form, with its edits')
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim() || document.activeElement.className), 'Keep editing', 'Cancel holds the focus, not the × showModal() put it on')
  await page.click('#form .ik-confirm .ik-button:not(.ik-button--primary)')
  await settle()
  assert.equal(await isOpen('form'), true, 'Keep editing keeps it')
  await page.click('#cancel')
  await settle()
  await page.click('#form .ik-confirm .ik-button--primary')
  await settle()
  assert.equal(await isOpen('form'), false, 'Discard closes it')
})

// The browser closes the form under an open question (what Chromium does on
// the Escape it stops honouring): the form comes back and the question is
// raised over it, still open, Cancel focused, and it stays: the raise's own
// `close` event is not an answer.
test('the browser closing the dialog under the question: the question is raised back on top and stays', { skip }, async () => {
  await set('dirty', true)
  await page.click('#open')
  await settle()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => document.querySelector('#form .ik-confirm').open), true, 'the question is up')
  await page.evaluate(() => document.querySelector('#form').close())
  await page.waitForTimeout(600)
  const state = await page.evaluate(() => {
    const form = document.querySelector('#form')
    const confirm = form.querySelector('.ik-confirm')
    const panel = confirm.querySelector('.ik-confirm__panel')
    const box = panel.getBoundingClientRect()
    return { form: form.open, confirm: confirm.open, onTop: panel.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)), focused: document.activeElement.textContent.trim(), show: window.fixture.open.value }
  })
  assert.deepEqual(state, { form: true, confirm: true, onTop: true, focused: 'Keep editing', show: true })
  await page.click('#form .ik-confirm .ik-button:not(.ik-button--primary)')
  await settle()
  assert.equal(await isOpen('form'), true, 'Keep editing keeps it')
})

// The owner closes the dialog (saved elsewhere, the record gone) while the
// question is up: the question goes with it, and the page is usable.
test('the owner closing a dialog while "Discard changes?" is up takes the question with it', { skip }, async () => {
  await set('dirty', true)
  await page.click('#open')
  await settle()
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('#form .ik-confirm').open), true, 'the question is up')
  await set('open', false)
  await settle()
  const state = await page.evaluate(() => {
    const open = document.querySelector('#open')
    const box = open.getBoundingClientRect()
    return {
      form: document.querySelector('#form').open,
      confirm: document.querySelector('#form .ik-confirm').open,
      modal: document.querySelectorAll(':modal').length,
      hit: document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.id,
    }
  })
  assert.deepEqual(state, { form: false, confirm: false, modal: 0, hit: 'open' }, 'nothing modal is left; the page is clickable')
  await page.click('#open')
  await settle()
  assert.equal(await isOpen('form'), true, 'and it opens again')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('#form .ik-confirm').open), true, 'and asks again')
})

test('the line over the footer shows only while the body scrolls: none when it all fits, there once it is taller, gone again when it fits; the footer does not move', { skip }, async () => {
  const footerLine = () => page.evaluate(() => {
    const footer = document.querySelector('#form .ik-modal__footer'), body = document.querySelector('#form .ik-modal__body')
    const style = getComputedStyle(footer)
    const seen = style.borderTopStyle !== 'none' && parseFloat(style.borderTopWidth) > 0 && !/^rgba\(.*,\s*0\)$|^transparent$/.test(style.borderTopColor)
    return { seen, scrolls: body.scrollHeight > body.clientHeight + 1, height: footer.getBoundingClientRect().height }
  })
  await set('filler', 0)
  await page.click('#open')
  await settle()
  const short = await footerLine()
  assert.deepEqual([short.scrolls, short.seen], [false, false], 'everything fits: no line')
  await set('filler', 1200)
  await settle()
  const tall = await footerLine()
  assert.deepEqual([tall.scrolls, tall.seen], [true, true], 'the body scrolls: the line')
  near(tall.height, short.height, 'the footer as tall either way')
  await set('filler', 0)
  await settle()
  const back = await footerLine()
  assert.deepEqual([back.scrolls, back.seen], [false, false], 'it fits again: no line')
})

test('a ConfirmDialog has no line over its actions; they stand apart from the text by space alone', { skip }, async () => {
  await page.click('#open-confirm')
  await settle()
  const c = await page.evaluate(() => {
    const actions = document.querySelector('#confirm .ik-confirm__actions'), content = document.querySelector('#confirm .ik-confirm__content')
    const style = getComputedStyle(actions)
    return {
      line: style.borderTopStyle !== 'none' && parseFloat(style.borderTopWidth) > 0 && !/^rgba\(.*,\s*0\)$|^transparent$/.test(style.borderTopColor),
      gap: actions.querySelector('button').getBoundingClientRect().top - content.getBoundingClientRect().bottom + parseFloat(getComputedStyle(content).paddingBottom),
    }
  })
  assert.equal(c.line, false, 'no line over the actions')
  assert.ok(c.gap >= 20, `the buttons ${c.gap}px under the text`)
})

test('geometry: the 22px inset, the title 18px from the top, the × on its line, the footer under its line\'s room', { skip }, async () => {
  await page.click('#open')
  await settle()
  const g = await page.evaluate(() => {
    const r = el => el.getBoundingClientRect().toJSON()
    const panel = document.querySelector('#form .ik-modal__panel')
    const p = r(panel)
    const inner = { left: p.left + 1, right: p.right - 1, top: p.top + 1, bottom: p.bottom - 1 }
    const footer = document.querySelector('#form .ik-modal__footer')
    return {
      inner,
      width: p.width,
      title: r(document.querySelector('#form .ik-modal__title')),
      subtitle: r(document.querySelector('#form .ik-modal__subtitle')),
      close: r(document.querySelector('#form .ik-modal__close')),
      closeGlyph: r(document.querySelector('#form .ik-modal__close svg')),
      body: r(document.querySelector('#form .ik-modal__body')),
      field: r(document.querySelector('#form .ik-field')),
      bodyText: r(document.querySelector('#body-text')),
      footer: { ...r(footer), borderTop: getComputedStyle(footer).borderTopWidth },
      save: r(document.querySelector('#save')),
      centre: { x: (p.left + p.right) / 2, y: (p.top + p.bottom) / 2 },
      viewport: { w: innerWidth, h: innerHeight },
    }
  })
  near(g.width, 560, 'a compact card is 560px wide')
  near(g.centre.x, g.viewport.w / 2, 'centred horizontally')
  near(g.centre.y, g.viewport.h / 2, 'centred vertically')
  near(g.title.left - g.inner.left, 22, 'the title on the 22px inset')
  near(g.title.top - g.inner.top, 18, 'the title 18px from the top')
  near(g.field.left, g.title.left, 'the body on the same inset')
  near(g.inner.right - g.footer.right, 0, 'the footer is the panel\'s width')
  near(g.inner.right - g.save.right, 22, 'the actions end on the inset')
  near(g.subtitle.top - g.title.bottom, 5, 'the subtitle 5px under the title')
  near(g.close.height, 32, 'the × is a 32px button')
  near(g.closeGlyph.height, 18, 'around an 18px glyph')
  near((g.close.top + g.close.bottom) / 2, (g.title.top + 1.25 * 18 / 2), 'the × centred on the title\'s first line')
  assert.equal(g.footer.borderTop, '1px', 'the footer keeps the line\'s pixel, drawn or not')
  near(g.footer.bottom - g.save.bottom, 20, '20px under the actions')
  near(g.save.top - g.footer.top, 16 + 1, '16px over them (under the line)')
  near(g.save.height, 36, 'a footer button is 36px tall')
})

test('FormGrid: two columns 12px apart; Field: caption 6px over the control, the error under it', { skip }, async () => {
  await page.click('#open')
  await settle()
  const g = await page.evaluate(() => {
    const r = el => el.getBoundingClientRect().toJSON()
    const field = document.querySelector('#form .ik-field')
    return {
      price: r(document.querySelector('#price')),
      shop: r(document.querySelector('#shop')),
      grid: r(document.querySelector('#grid')),
      label: r(field.querySelector('.ik-field__label')),
      input: r(field.querySelector('input')),
    }
  })
  near(g.shop.left - g.price.right, 12, 'the columns 12px apart')
  near(g.price.width, g.shop.width, 'equal columns')
  near(g.price.left, g.grid.left, 'the first on the grid\'s edge')
  near(g.shop.right, g.grid.right, 'the second on the other')
  near(g.input.top - g.label.bottom, 6, 'the caption 6px over the control')
  await page.fill('#name', 'A name that is far too long')
  await settle()
  const error = await page.evaluate(() => {
    const field = document.querySelector('#form .ik-field')
    const e = field.querySelector('.ik-field__error')
    return e && { text: e.textContent, role: e.getAttribute('role'), gap: e.getBoundingClientRect().top - field.querySelector('input').getBoundingClientRect().bottom }
  })
  assert.equal(error.text, 'Too long')
  assert.equal(error.role, 'alert')
  near(error.gap, 6, 'the error 6px under the control')
})

test('CardRows in the body run edge to edge, their text on the inset; a tall dialog keeps one height', { skip }, async () => {
  await page.click('#open-rows')
  await settle()
  const g = await page.evaluate(() => {
    const r = el => el.getBoundingClientRect().toJSON()
    const panel = r(document.querySelector('#rows .ik-modal__panel'))
    return {
      panel,
      rows: r(document.querySelector('#rows-list')),
      row: r(document.querySelector('#rows-row-1')),
      text: r(document.querySelector('#rows-row-1-text')),
      title: r(document.querySelector('#rows .ik-modal__title')),
    }
  })
  near(g.rows.left, g.panel.left + 1, 'the rows start at the panel\'s edge')
  near(g.rows.right, g.panel.right - 1, 'and end at the other')
  near(g.text.left, g.title.left, 'a row\'s text on the inset, where the title is')
  await page.keyboard.press('Escape')
  await settle()

  await set('tall', true)
  await page.click('#open')
  await settle()
  const height = await page.evaluate(() => document.querySelector('#form .ik-modal__panel').getBoundingClientRect().height)
  near(height, 640, 'a tall dialog is 640px on a 720px screen')
})

test('ConfirmDialog: Cancel focused; Escape answers cancel, the primary button confirm; both close it', { skip }, async () => {
  await page.click('#open-confirm')
  await settle()
  assert.equal(await isOpen('confirm'), true)
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Cancel')
  // An arrow key moves between the two answers from either one, so → Enter confirms from the keyboard without Tab; Home and End name them; a modifier leaves the key to the browser.
  const focused = () => page.evaluate(() => document.activeElement.textContent.trim())
  for (const [key, expected] of [['ArrowRight', 'Delete'], ['ArrowRight', 'Cancel'], ['ArrowLeft', 'Delete'], ['ArrowDown', 'Cancel'], ['ArrowUp', 'Delete'], ['Home', 'Cancel'], ['End', 'Delete'], ['Shift+ArrowLeft', 'Delete']]) {
    await page.keyboard.press(key)
    assert.equal(await focused(), expected, `${key} lands on ${expected}`)
  }
  // From the × an arrow goes to Cancel, the safe one.
  await page.focus('#confirm .ik-modal__close')
  await page.keyboard.press('ArrowRight')
  assert.equal(await focused(), 'Cancel')
  // The × and its tap target stay inside the panel: the Modal header's −7px margin on it once put the target past the edge, and the panel scrolled sideways.
  const panel = await page.evaluate(() => { const p = document.querySelector('#confirm .ik-confirm__panel'); return { scrollWidth: p.scrollWidth, clientWidth: p.clientWidth } })
  assert.ok(panel.scrollWidth <= panel.clientWidth, `nothing past the panel's edge: ${panel.scrollWidth} <= ${panel.clientWidth}`)
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('confirm'), false)
  assert.deepEqual(await log(), ['cancelled'])
  await page.click('#open-confirm')
  await settle()
  const danger = await page.evaluate(() => {
    const b = document.querySelector('#confirm .ik-button--primary')
    return { danger: b.classList.contains('ik-button--danger'), label: b.textContent.trim(), color: getComputedStyle(b).color }
  })
  assert.equal(danger.label, 'Delete')
  assert.equal(danger.danger, true, 'a danger confirm colours its button')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await settle()
  assert.deepEqual(await log(), ['cancelled', 'confirmed'], '→ Enter confirmed')
  assert.equal(await isOpen('confirm'), false)
})

// The content slot may hold a text control (a name to type before a
// rename): its arrows, Home and End move the caret, as in any field; the
// two answers still take them from the buttons.
test('ConfirmDialog: a text control in the content keeps its arrow, Home and End keys', { skip }, async () => {
  const focused = () => page.evaluate(() => document.activeElement.textContent.trim())
  const caret = () => page.evaluate(() => ({ id: document.activeElement.id, at: document.activeElement.selectionStart }))
  await set('confirmInput', true)
  await settle()
  assert.equal(await focused(), 'Cancel', 'Cancel focused first, as always')
  await page.click('#confirm-field')
  await page.keyboard.type('abc')
  await page.keyboard.press('ArrowLeft')
  assert.deepEqual(await caret(), { id: 'confirm-field', at: 2 }, 'ArrowLeft moved the caret, not the focus')
  await page.keyboard.press('Home')
  assert.deepEqual(await caret(), { id: 'confirm-field', at: 0 }, 'Home went to the start of the field')
  await page.keyboard.press('End')
  assert.deepEqual(await caret(), { id: 'confirm-field', at: 3 }, 'End to its end')
  await page.keyboard.press('Tab')
  assert.equal(await focused(), 'Cancel')
  await page.keyboard.press('ArrowRight')
  assert.equal(await focused(), 'Rename', 'from a button the arrow still picks the other answer')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await isOpen('confirm-input'), false)
})

test('on a phone it is a bottom sheet with a handle, the inset 16px and the footer\'s buttons 44px, sharing a row while they fit', { skip }, async () => {
  // Not `isMobile`: without a viewport meta tag it lays the page out at 980px.
  const phone = await openPage('../fixtures/v2-modal-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    await phone.click('#open')
    await phone.waitForTimeout(400)
    const g = await phone.evaluate(() => {
      const r = el => el.getBoundingClientRect().toJSON()
      const dialog = document.querySelector('#form')
      const panel = r(dialog.querySelector('.ik-modal__panel'))
      const cancel = r(document.querySelector('#cancel'))
      const save = r(document.querySelector('#save'))
      return {
        sheet: dialog.classList.contains('ik-modal--sheet'),
        handle: Boolean(dialog.querySelector('.ik-modal__handle')),
        panel,
        title: r(dialog.querySelector('.ik-modal__title')),
        cancel,
        save,
        viewport: { w: innerWidth, h: innerHeight },
        radius: getComputedStyle(dialog.querySelector('.ik-modal__panel')).borderTopLeftRadius,
      }
    })
    assert.equal(g.sheet, true)
    assert.equal(g.handle, true, 'a grab handle')
    near(g.panel.left, 0, 'the sheet spans the screen')
    near(g.panel.right, g.viewport.w, 'to the right edge')
    near(g.panel.bottom, g.viewport.h, 'and sits on the bottom')
    assert.equal(g.radius, '18px')
    near(g.title.left, 16, 'the inset is 16px on a phone')
    near(g.save.height, 44, 'a sheet\'s buttons are 44px tall')
    near(g.cancel.top, g.save.top, 'short labels share a row')
    assert.ok(g.save.left > g.cancel.right, 'Cancel left, the primary right')
    near(g.save.left - g.cancel.right, 8, '8px apart')
    near(g.viewport.w - g.save.right, 16, 'the actions end on the inset')
  } finally {
    await phone.close()
  }
})

// A button in ModalFooter's #meta (an "Import from a file" beside a form's
// Cancel and Save) is one of the dialog's actions: at the footer's left edge
// on the card, a row of its own over the others on a phone, in the dialog's
// type and the actions' height, not the monospace of a count.
const footerButtons = target => target.evaluate(() => {
  const r = el => el.getBoundingClientRect().toJSON()
  const font = el => { const s = getComputedStyle(el); return { family: s.fontFamily, size: s.fontSize } }
  const aside = document.querySelector('#aside'), cancel = document.querySelector('#cancel')
  return { panel: r(document.querySelector('#form .ik-modal__panel')), aside: r(aside), cancel: r(cancel), save: r(document.querySelector('#save')), asideFont: font(aside), cancelFont: font(cancel) }
})

test('a button in the footer\'s #meta sits at its left edge, on the actions\' line, as tall as they are and in their type', { skip }, async () => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await set('aside', true)
  await page.click('#open')
  await settle()
  const g = await footerButtons(page)
  near(g.aside.left - g.panel.left, 22, 'on the inset at the left')
  near(g.panel.right - g.save.right, 22, 'Save still ends on the inset at the right')
  assert.ok(g.cancel.left - g.aside.right > 100, 'Cancel and Save stay at the right, apart from it')
  near(g.aside.top, g.cancel.top, 'on the actions\' line')
  near(g.aside.height, 36, 'as tall as a footer action')
  assert.deepEqual(g.asideFont, g.cancelFont, 'in the actions\' type')
})

test('on a phone a button in the footer\'s #meta takes a 44px row of its own over Cancel and the primary', { skip }, async () => {
  const phone = await openPage('../fixtures/v2-modal-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    await phone.evaluate(() => { window.fixture.aside.value = true })
    await phone.click('#open')
    await phone.waitForTimeout(400)
    const g = await footerButtons(phone)
    near(g.aside.height, 44, 'a sheet\'s button height')
    near(g.aside.left - g.panel.left, 16, 'from the inset')
    near(g.panel.right - g.aside.right, 16, 'to the inset')
    near(g.cancel.top - g.aside.bottom, 8, 'over the actions, 8px apart')
    near(g.cancel.top, g.save.top, 'Cancel and the primary still share their row')
    assert.deepEqual(g.asideFont, g.cancelFont, 'in the actions\' type')
  } finally {
    await phone.close()
  }
})

test('a card at 520px and below gives a button in the footer\'s #meta a row of its own too, inset to inset over Cancel', { skip }, async () => {
  const narrow = await openPage('../fixtures/v2-modal-page.mjs', { viewport: { width: 480, height: 844 } })
  try {
    await narrow.evaluate(() => { window.fixture.aside.value = true; window.fixture.card.value = true })
    await narrow.click('#open')
    await narrow.waitForTimeout(400)
    const g = await footerButtons(narrow)
    const sheet = await narrow.evaluate(() => document.querySelector('#form').classList.contains('ik-modal--sheet'))
    assert.equal(sheet, false, 'a card, not a sheet')
    near(g.aside.left - g.panel.left, g.cancel.left - g.panel.left, 'from the inset the actions start on')
    near(g.panel.right - g.aside.right, g.panel.right - g.save.right, 'to the inset they end on')
    assert.ok(g.aside.bottom <= g.cancel.top, 'over Cancel')
    near(g.aside.height, 36, 'a card\'s button height')
    assert.deepEqual(g.asideFont, g.cancelFont, 'in the actions\' type')
  } finally {
    await narrow.close()
  }
})

// `#header-actions`: icon actions on the title's first line, before the ×,
// which stays where it is without them.
test('a centred card\'s #header-actions sit on the title\'s line before the ×, and the × does not move', { skip }, async () => {
  await page.click('#open')
  await settle()
  const plain = { close: await rect('#form .ik-modal__close'), title: await rect('#form .ik-modal__title') }
  await page.click('#cancel')
  await settle()
  await set('headerAction', true)
  await page.click('#open')
  await settle()
  const action = await rect('#form button[aria-label="Pin"]')
  const close = await rect('#form .ik-modal__close')
  const title = await rect('#form .ik-modal__title')
  assert.ok(action, 'the action is in the dialog')
  const middle = action.top + action.height / 2
  near(middle, close.top + close.height / 2, 'the action centred on the ×\'s line')
  assert.ok(middle > title.top && middle < title.top + 30, `on the title's first line: ${middle} in ${title.top}…`)
  assert.ok(action.right <= close.left, `before the ×: ${action.right} vs ${close.left}`)
  near(close.left, plain.close.left, 'the ×\'s left as without the slot')
  near(close.top, plain.close.top, 'the ×\'s top as without the slot')
  near(title.left, plain.title.left, 'the title\'s left as without the slot')
})

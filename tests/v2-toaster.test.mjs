import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage, openPage } from './support/browser.mjs'

// What the Toaster promises that only a browser can show: a toast is visible
// (the popover is open, not just rendered) when raised before the Toaster
// mounted, and one raised while a Modal is open stands over the dialog and
// can be used: everything outside a modal dialog is inert, so the column
// renders inside the top open one. Needs the top layer, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-toaster-page.mjs')
})
after(closeBrowser)

const settle = () => page.waitForTimeout(300)
const set = (name, value) => page.evaluate(([name, value]) => { window.fixture[name].value = value }, [name, value])
const raise = text => page.evaluate(text => { window.fixture.showToast('error', text, { duration: 0 }) }, text)
const count = () => page.evaluate(() => window.fixture.toasts.length)
const visible = () => page.evaluate(() => {
  const toast = document.querySelector('.ik-toast')
  const column = document.querySelector('.ik-toaster')
  return Boolean(toast?.checkVisibility() && column?.matches(':popover-open'))
})
/** Where the column stands: the id (or first class) of the dialog it is inside, or 'root'. */
const host = () => page.evaluate(() => {
  const dialog = document.querySelector('.ik-toaster')?.closest('dialog')
  return dialog ? dialog.id || dialog.classList[0] : 'root'
})
/** Whether the ×, as the user meets it, is the element under the pointer and takes focus. */
const usable = () => page.evaluate(() => {
  const close = document.querySelector('.ik-toast__close')
  const rect = close.getBoundingClientRect()
  const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
  close.focus()
  return { hit: close.contains(hit), focused: document.activeElement === close, top: Math.round(document.querySelector('.ik-toast').getBoundingClientRect().top) }
})

beforeEach(async () => {
  if (skip) return
  await page.evaluate(() => { window.fixture.clearToasts() })
  await set('open', false)
  await set('dirty', false)
  await settle()
})

test('a toast raised before the Toaster mounts is visible once it does', { skip }, async () => {
  await raise('early error')
  assert.equal(await page.evaluate(() => document.querySelector('.ik-toast')), null, 'nothing shows it yet')
  await set('toaster', true)
  await settle()
  assert.equal(await visible(), true, 'the column is open on mount, not only rendered')
  assert.equal(await page.evaluate(() => document.querySelector('.ik-toast__text').textContent), 'early error')
})

test('over an open Modal the toast can be dismissed: the column renders inside the top open dialog, so it is not inert', { skip }, async () => {
  await set('toaster', true)
  await page.click('#open')
  await settle()
  await page.click('#save')
  await settle()
  assert.equal(await host(), 'form', 'inside the open dialog')
  assert.equal(await visible(), true)
  let where = await usable()
  assert.equal(where.hit, true, 'the × is what the pointer meets, not the dialog')
  assert.equal(where.focused, true, 'the × takes focus')
  assert.equal(where.top, 12, 'the column keeps its place at the top of the viewport')
  await page.click('.ik-toast__close')
  await settle()
  assert.equal(await count(), 0, 'the click dismissed it')

  // The dialog asks "Discard changes?": a modal dialog of its own, on top.
  await set('dirty', true)
  await page.click('#name')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('.ik-confirm').open), true)
  await raise('still failing')
  await settle()
  assert.equal(await host(), 'ik-confirm', 'inside the question, the top one')
  where = await usable()
  assert.equal(where.hit && where.focused, true)
  // The browser closes the form under the question (repeated Escapes do):
  // the kit shows the form again and puts the question back on top with
  // close() + showModal(), which put the question over the column.
  await page.evaluate(() => { document.querySelector('#form').close() })
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('#form').open && document.querySelector('.ik-confirm').open), true, 'both open again')
  assert.equal(await host(), 'ik-confirm')
  where = await usable()
  assert.equal(where.hit, true, 'the × is still what the pointer meets after the question was raised again')
  await page.click('.ik-confirm .ik-modal__close')
  await settle()
  assert.equal(await host(), 'form', 'back inside the form once the question closed')
  assert.equal(await visible(), true)

  // Dismissed from the keyboard: focus goes to the next toast's ×, then back where it came from, never to the body.
  // The second Enter lands inside the first toast's 180ms leave, when that toast is still in the DOM on its way out: not a place for focus.
  await raise('second')
  await settle()
  await page.evaluate(() => { document.querySelector('#name').focus(); document.querySelector('.ik-toast__close').focus() })
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('ik-toast__close') && !document.activeElement.closest('.ik-toast-leave-active')), true, 'the × of the toast still standing')
  await page.waitForTimeout(40)
  await page.keyboard.press('Enter')
  await settle()
  assert.equal(await count(), 0)
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'name', 'back to the control focus came from, not to the × of the toast that was leaving')

  // A timed toast does not expire under a keyboard user who is on it: with focus on its × it stands past its
  // duration (focus stays, not on the body), and goes its full duration after focus has moved on.
  await page.evaluate(() => { window.fixture.showToast('info', 'timed', { duration: 900 }) })
  await settle()
  await page.evaluate(() => { document.querySelector('.ik-toast__close').focus() })
  await page.waitForTimeout(1200)
  assert.equal(await count(), 1, 'held while its × has focus')
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('ik-toast__close')), true, 'focus is still on the ×, not on the body')
  await page.evaluate(() => { document.querySelector('#name').focus() })
  await page.waitForTimeout(1200)
  assert.equal(await count(), 0, 'timed out once focus left it')
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'name')

  // Taken by its handle (the app's own "Saving…" toast, dismissed once the save is done) with focus on its ×:
  // the same handoff as from the keyboard, to the neighbour's ×, then back where focus came from.
  await raise('other')
  await page.evaluate(() => { window.saving = window.fixture.showToast('info', 'Saving…', { duration: 0 }) })
  await settle()
  await page.evaluate(() => { document.querySelector('#name').focus(); document.querySelectorAll('.ik-toast__close')[1].focus() })
  await page.evaluate(() => { window.saving.dismiss() })
  await settle()
  assert.equal(await count(), 1)
  assert.equal(await page.evaluate(() => document.activeElement?.closest('.ik-toast')?.textContent.includes('other') ?? false), true, 'on the × of the toast still standing, not on the body')
  await page.evaluate(() => { window.fixture.clearToasts() })
  await settle()
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'name', 'the last one gone by its handle: back where focus came from')

  // Several toasts gone in one tick (`clearToasts()`, two handles dismissed together) with focus on one of them:
  // the others are leaving too, so none of them is a neighbour to hand focus to, and it goes back where it came from.
  await page.evaluate(() => { for (const text of ['a', 'b', 'c']) window.fixture.showToast('info', text, { duration: 0 }) })
  await settle()
  await page.evaluate(() => { document.querySelector('#name').focus(); document.querySelectorAll('.ik-toast__close')[1].focus() })
  await page.evaluate(() => { window.fixture.clearToasts() })
  await settle()
  assert.equal(await count(), 0)
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'name', 'all gone at once: back where focus came from, not on a × that was leaving too, not the body')
  await raise('third')
  await settle()

  await set('dirty', false)
  await set('open', false)
  await settle()
  assert.equal(await host(), 'root', 'back at the root once the dialog closed')
  assert.equal(await visible(), true, 'still standing')
  await page.click('.ik-toast__close')
  await settle()
  assert.equal(await count(), 0)
})

// Dismissed with a pointer (a tap on a phone, a click): the × had focus
// from the tap, as a button does on Android and desktop Chromium, but the
// hand-off is for keyboard users. Moving focus to the next toast's × would
// hold that toast past its duration and, in browsers that paint script
// focus, put a ring on it under a finger. Focus goes nowhere, the next toast
// keeps its timer, and nothing in the column has focus.
//
// The toasts' 900ms are timed on the page's clock, held still between the
// steps: a round trip from here takes nothing from them, so the timed toast
// is still there when the tap lands on a loaded machine too, and the
// 1200ms after it are 1200ms to the toast. On a page of its own: an
// installed clock stays for the page's life, and the tests after this one
// keep the browser's.
test('a × tapped or clicked hands focus on to nothing: the next toast expires on time and no × is left focused', { skip }, async () => {
  const own = await openPage('../fixtures/v2-toaster-page.mjs')
  await own.clock.install()
  await own.clock.pauseAt(await own.evaluate(() => Date.now()) + 1000)
  const wait = ms => own.clock.runFor(ms)
  const count = () => own.evaluate(() => window.fixture.toasts.length)
  try {
    await own.evaluate(() => { window.fixture.toaster.value = true })
    await own.evaluate(() => { window.fixture.showToast('info', 'timed', { duration: 900 }) })
    await own.evaluate(() => { window.fixture.showToast('error', 'pinned', { duration: 0 }) })
    await wait(300)
    assert.equal(await count(), 2)
    await own.click('.ik-toast:has-text("pinned") .ik-toast__close')
    await wait(300)
    assert.equal(await count(), 1, 'the click dismissed the pinned toast')
    assert.equal(await own.evaluate(() => document.activeElement?.closest('.ik-toaster') ?? null) !== null, false, 'focus is not on the other toast\'s ×')
    await wait(1200)
    assert.equal(await count(), 0, 'the timed toast expired: not held by focus the tap never asked for')

    // Pressed and let go off it: the × has focus (not `:focus-visible`) and the toast is not dismissed.
    // Such a focus does not hold it either: it expires on time.
    await own.evaluate(() => { window.fixture.showToast('info', 'pressed', { duration: 900 }) })
    await wait(300)
    const box = await own.evaluate(() => { const r = document.querySelector('.ik-toast__close').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
    await own.mouse.move(box.x, box.y)
    await own.mouse.down()
    await own.mouse.move(box.x, box.y + 120)
    await own.mouse.up()
    assert.equal(await own.evaluate(() => document.activeElement?.classList.contains('ik-toast__close') ?? false), true, 'the press put focus on the ×')
    assert.equal(await count(), 1, 'let go off it: not dismissed')
    await wait(1200)
    assert.equal(await count(), 0, 'expired on time: a pressed × does not hold the toast')
  } finally {
    await own.close()
  }
})

// A text that wraps ends where its words do. Measured in the kit's faces (the
// page is served from dist/, so Inter loads), since what wraps in a fallback
// face is not what wraps for users; and measured again when the column
// changes width: narrowed to a phone (a text that stood on one line wraps)
// and widened again (a fit taken on the phone would hold the text narrow).
// Latin texts only, whose face the page has from the start. In Chromium a
// viewport resize still raises `loading` and `loadingdone` for that face, so
// either path re-fits here: the case goes red only with both the observer
// and the font listeners gone.
test('a text that wraps ends where its words do: the box is its longest line, the toast shrinks to it, the × stands next to the words; in Inter, and again when the column changes width', { skip }, async () => {
  const kit = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', { entry: '../fixtures/v2-toaster-page.mjs' })
  try {
    await kit.evaluate(() => { window.fixture.toaster.value = true })
    await kit.evaluate(() => { window.fixture.showToast('error', 'Invite revoked, but the invite list could not be refreshed.', { duration: 0 }) })
    await kit.evaluate(() => { window.fixture.showToast('warning', 'The invite list could not be refreshed after the invite was revoked.', { duration: 0 }) })
    await kit.evaluate(() => { window.fixture.showToast('info', 'Invite revoked, but the list was refreshed.', { duration: 0 }) })
    // Layout asks for the faces the texts need; wait for them, then for the fit that follows.
    await kit.evaluate(async () => {
      document.body.getBoundingClientRect()
      await new Promise(resolve => requestAnimationFrame(resolve))
      await document.fonts.ready
    })
    await kit.waitForTimeout(300)
    assert.equal(await kit.evaluate(() => [...document.fonts].some(face => face.family.replace(/"/g, '') === 'Inter' && face.status === 'loaded' && /U\+20-7F/i.test(face.unicodeRange))), true, 'the Latin Inter face is loaded: the numbers are the ones users see')
    const measure = () => kit.evaluate(() => [...document.querySelectorAll('.ik-toast')].map((toast) => {
      const text = toast.querySelector('.ik-toast__text')
      const range = document.createRange()
      range.selectNodeContents(text)
      const lines = Array.from(range.getClientRects())
      const right = Math.max(...lines.map(line => line.right))
      return {
        lines: lines.length,
        longest: right - Math.min(...lines.map(line => line.left)),
        box: text.getBoundingClientRect().width,
        toast: toast.getBoundingClientRect().width,
        gap: toast.querySelector('.ik-toast__close').getBoundingClientRect().left - right,
      }
    }))
    const fitted = (item, what) => {
      assert.ok(item.box - item.longest <= 2, `${what}: the box is the longest line, not the full width (box ${item.box}, longest ${item.longest})`)
      assert.ok(item.gap <= 12, `${what}: the × is next to the words (gap ${item.gap})`)
    }
    let [long, longer, short] = await measure()
    assert.ok(long.lines >= 2, `the long text wraps (${long.lines} lines)`)
    assert.ok(long.toast < 420, `its toast shrank to the words (${long.toast})`)
    fitted(long, 'desktop, long')
    assert.ok(longer.lines >= 2, `the longer text wraps (${longer.lines} lines)`)
    fitted(longer, 'desktop, longer')
    assert.equal(short.lines, 1, 'the short text stands on one line at 1280px')
    assert.ok(short.gap <= 12, `one line: the × is next to the words as it was (gap ${short.gap})`)

    await kit.setViewportSize({ width: 320, height: 720 })
    await kit.waitForTimeout(300)
    ;[long, longer, short] = await measure()
    assert.ok(short.lines >= 2, `on a phone the short text wraps (${short.lines} lines)`)
    fitted(short, 'phone, short')
    assert.ok(long.toast <= 296, `the long toast fits the phone (${long.toast})`)
    fitted(long, 'phone, long')
    fitted(longer, 'phone, longer')

    await kit.setViewportSize({ width: 1280, height: 720 })
    await kit.waitForTimeout(300)
    ;[long, longer, short] = await measure()
    assert.equal(short.lines, 1, 'back on the desktop the short text stands on one line again: the phone fit did not hold it narrow')
    assert.ok(long.toast > 296, `the long toast took its desktop width again (${long.toast})`)
    fitted(long, 'desktop again, long')
    fitted(longer, 'desktop again, longer')
  } finally {
    await kit.close()
  }
})

// The face swap on its own: a toast first laid out in a fallback face, whose
// Inter lines are as many as the fallback's. Its height does not change, so
// the column's observer has nothing to see; the fit taken in the fallback
// face is wrong by the width difference, and only the face's `loadingdone`
// takes it again. One toast on its own page, so no other toast's height
// change can stand in for the font path; the Cyrillic face's request is
// held until the fallback fit has been read (served from dist/ it would
// arrive within the tick), as a slow network holds it for a user.
test('a text fitted in a fallback face is fitted again when its face loads, even when the swap keeps the line count', { skip }, async () => {
  const kit = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', { entry: '../fixtures/v2-toaster-page.mjs' })
  try {
    let releaseFace
    const faceHeld = new Promise((resolve) => { releaseFace = resolve })
    await kit.route('**/Inter-Variable-Cyrillic.woff2', async (route) => {
      await faceHeld
      await route.fallback()
    })
    await kit.evaluate(() => { window.fixture.toaster.value = true })
    await kit.evaluate(() => { window.fixture.showToast('error', 'Запрошення відкликано, список не оновлено: спробуйте\u2011ще\u2011раз\u2011пізніше.', { duration: 0 }) })
    const measure = () => kit.evaluate(() => {
      const toast = document.querySelector('.ik-toast')
      const text = toast.querySelector('.ik-toast__text')
      const range = document.createRange()
      range.selectNodeContents(text)
      const lines = Array.from(range.getClientRects())
      const right = Math.max(...lines.map(line => line.right))
      return {
        lines: lines.length,
        longest: right - Math.min(...lines.map(line => line.left)),
        box: text.getBoundingClientRect().width,
        height: toast.getBoundingClientRect().height,
        gap: toast.querySelector('.ik-toast__close').getBoundingClientRect().left - right,
      }
    })
    // The first fit, in the fallback face: taken at the tick after the raise, while the face it asked for is on its way.
    await kit.waitForTimeout(300)
    const fallback = await measure()
    assert.equal(await kit.evaluate(() => [...document.fonts].some(face => face.status === 'loaded' && /U\+4[0-9A-F]{2}/i.test(face.unicodeRange))), false, 'the fallback face at the first fit: the Cyrillic face is still on its way')
    assert.ok(fallback.lines >= 2, `the text wraps in the fallback face (${fallback.lines} lines)`)
    assert.ok(fallback.box - fallback.longest <= 2, `fitted in the fallback face (box ${fallback.box}, longest ${fallback.longest})`)
    releaseFace()
    await kit.evaluate(async () => { await document.fonts.ready })
    await kit.waitForTimeout(300)
    assert.equal(await kit.evaluate(() => [...document.fonts].some(face => face.family.replace(/"/g, '') === 'Inter' && face.status === 'loaded' && /U\+4[0-9A-F]{2}/i.test(face.unicodeRange))), true, 'the Cyrillic Inter face is loaded')
    const inter = await measure()
    assert.equal(inter.lines, fallback.lines, `the swap kept the line count (${fallback.lines})`)
    assert.equal(inter.height, fallback.height, 'and the toast height: nothing for the column observer to see')
    // Non-breaking hyphens keep the last words one word, so the first line ends well before the column's limit in
    // both faces and the longest line is the words' own width, which the faces set apart.
    assert.ok(Math.abs(inter.longest - fallback.longest) > 10, `the faces set the longest line differently (${fallback.longest} → ${inter.longest}), so the fallback fit is wrong for Inter`)
    assert.ok(inter.box - inter.longest <= 2, `fitted again for Inter: the box is its longest line (box ${inter.box}, longest ${inter.longest})`)
    assert.ok(inter.gap <= 12, `the × is next to the words (gap ${inter.gap})`)
  } finally {
    await kit.close()
  }
})

test('a toast with an action shows it as a button before the ×; pressed, the action runs once and the toast goes', { skip }, async () => {
  await set('toaster', true)
  await settle()
  await page.evaluate(() => {
    const { fixture } = window
    fixture.showToast('success', 'Edited 12 things', { action: { label: 'Undo', run: () => { fixture.undone.value += 1 } } })
  })
  await settle()
  const shown = await page.evaluate(() => {
    const toast = document.querySelector('.ik-toast')
    const parts = Array.from(toast.querySelectorAll('button')).map(button => button.className)
    return { label: toast.querySelector('.ik-toast__action')?.textContent, parts, duration: window.fixture.toasts[0].duration, least: window.fixture.TOAST_ACTION_DURATION }
  })
  assert.equal(shown.label, 'Undo')
  assert.deepEqual(shown.parts, ['ik-toast__action', 'ik-toast__close'], 'the action, then the ×')
  assert.ok(shown.duration >= shown.least && shown.least >= 8000, 'it stands long enough to reach the button')
  await page.click('.ik-toast__action')
  await settle()
  assert.equal(await page.evaluate(() => window.fixture.undone.value), 1, 'the action ran once')
  assert.equal(await count(), 0, 'and the toast went')

  // Without an action: no button but the ×, and the tone's own duration.
  await page.evaluate(() => { window.fixture.showToast('success', 'Saved') })
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('.ik-toast__action')), null)
  assert.equal(await page.evaluate(() => window.fixture.toasts[0].duration), 4000)
})

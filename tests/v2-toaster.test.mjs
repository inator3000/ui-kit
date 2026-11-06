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

// A text that wraps ends where its words do. Measured in the kit's faces (the
// page is served from dist/, so Inter loads), since what wraps in a fallback
// face is not what wraps for users; and measured again when the lines change:
// a face that finished loading (the Cyrillic subset comes with the first
// Cyrillic glyph, after the toast was first fitted in a fallback face), the
// column narrowed to a phone (a text that stood on one line wraps) and widened
// again (a fit taken on the phone would hold the text narrow).
test('a text that wraps ends where its words do: the box is its longest line, the toast shrinks to it, the × stands next to the words; in Inter, and again when a face loads or the column changes width', { skip }, async () => {
  const kit = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', { entry: '../fixtures/v2-toaster-page.mjs' })
  try {
    await kit.evaluate(() => { window.fixture.toaster.value = true })
    assert.equal(await kit.evaluate(() => [...document.fonts].some(face => face.status === 'loaded' && /U\+4[0-9A-F]{2}/i.test(face.unicodeRange))), false, 'no Cyrillic face yet: the Ukrainian toast is first laid out in a fallback face')
    await kit.evaluate(() => { window.fixture.showToast('error', 'Invite revoked, but the invite list could not be refreshed.', { duration: 0 }) })
    await kit.evaluate(() => { window.fixture.showToast('error', 'Запрошення відкликано, але список запрошень не вдалося оновити.', { duration: 0 }) })
    await kit.evaluate(() => { window.fixture.showToast('info', 'Запрошення відкликано, список оновлено.', { duration: 0 }) })
    // Layout asks for the faces the texts need; wait for them, then for the fit that follows.
    await kit.evaluate(async () => {
      document.body.getBoundingClientRect()
      await new Promise(resolve => requestAnimationFrame(resolve))
      await document.fonts.ready
    })
    await kit.waitForTimeout(300)
    assert.equal(await kit.evaluate(() => [...document.fonts].some(face => face.family.replace(/"/g, '') === 'Inter' && face.status === 'loaded' && /U\+4[0-9A-F]{2}/i.test(face.unicodeRange))), true, 'the Cyrillic Inter face is loaded: the numbers are the ones users see')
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
    let [long, cyrillic, short] = await measure()
    assert.ok(long.lines >= 2, `the long text wraps (${long.lines} lines)`)
    assert.ok(long.toast < 420, `its toast shrank to the words (${long.toast})`)
    fitted(long, 'desktop, long')
    assert.ok(cyrillic.lines >= 2, `the Ukrainian text wraps (${cyrillic.lines} lines)`)
    fitted(cyrillic, 'desktop, Ukrainian, after its face loaded')
    assert.equal(short.lines, 1, 'the short text stands on one line at 1280px')
    assert.ok(short.gap <= 12, `one line: the × is next to the words as it was (gap ${short.gap})`)

    await kit.setViewportSize({ width: 320, height: 720 })
    await kit.waitForTimeout(300)
    ;[long, cyrillic, short] = await measure()
    assert.ok(short.lines >= 2, `on a phone the short text wraps (${short.lines} lines)`)
    fitted(short, 'phone, short')
    assert.ok(long.toast <= 296, `the long toast fits the phone (${long.toast})`)
    fitted(long, 'phone, long')
    fitted(cyrillic, 'phone, Ukrainian')

    await kit.setViewportSize({ width: 1280, height: 720 })
    await kit.waitForTimeout(300)
    ;[long, cyrillic, short] = await measure()
    assert.equal(short.lines, 1, 'back on the desktop the short text stands on one line again: the phone fit did not hold it narrow')
    assert.ok(long.toast > 296, `the long toast took its desktop width again (${long.toast})`)
    fitted(long, 'desktop again, long')
    fitted(cyrillic, 'desktop again, Ukrainian')
  } finally {
    await kit.close()
  }
})

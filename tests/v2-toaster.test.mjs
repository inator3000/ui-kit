import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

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

test('a text that wraps ends where its words do: the box is its longest line, the toast shrinks to it, and the × stands next to the words', { skip }, async () => {
  await set('toaster', true)
  await settle()
  await raise('Invite revoked, but the invite list could not be refreshed.')
  await settle()
  const measured = await page.evaluate(() => {
    const toast = document.querySelector('.ik-toast')
    const text = toast.querySelector('.ik-toast__text')
    const range = document.createRange()
    range.selectNodeContents(text)
    const lines = Array.from(range.getClientRects())
    const right = Math.max(...lines.map(line => line.right))
    const longest = right - Math.min(...lines.map(line => line.left))
    return {
      lines: lines.length,
      longest,
      box: text.getBoundingClientRect().width,
      toast: toast.getBoundingClientRect().width,
      gap: toast.querySelector('.ik-toast__close').getBoundingClientRect().left - right,
    }
  })
  assert.ok(measured.lines >= 2, `the text wraps (${measured.lines} lines)`)
  assert.ok(measured.box - measured.longest <= 2, `the box is the longest line, not the full width (box ${measured.box}, longest ${measured.longest})`)
  assert.ok(measured.toast < 420, `the toast shrank to the words (${measured.toast})`)
  assert.ok(measured.gap <= 12, `the × is next to the words (gap ${measured.gap})`)
  await page.click('.ik-toast__close')
  await settle()
  assert.equal(await count(), 0)
})

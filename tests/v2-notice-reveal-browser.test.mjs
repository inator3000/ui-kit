import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// A save that fails says so where the user is (Misaka, item 8: "the error
// isn't focused, it just appears at the bottom"): a `reveal` notice is an
// alert, scrolled into view and focused as it appears and when its words
// change; one without `reveal` leaves the page where it was. The kit's own
// dialogs reveal their errors (Generate invite here).
after(closeBrowser)

const seen = page => page.evaluate(() => {
  const el = document.querySelector('#error')
  const r = el.getBoundingClientRect()
  return { inView: r.top >= 0 && r.bottom <= window.innerHeight, focused: document.activeElement === el, role: el.getAttribute('role') }
})

test('a revealed error comes into view and takes the focus; again when its words change', { skip }, async () => {
  const page = await openPage('../fixtures/v2-notice-reveal-page.mjs', { reducedMotion: 'reduce' })
  await page.focus('#save')
  await page.evaluate(() => { window.state.error = 'Workspace role does not permit this operation' })
  assert.deepEqual(await until(page, () => {
    const el = document.querySelector('#error')
    const r = el?.getBoundingClientRect()
    return !!el && r.top >= 0 && r.bottom <= window.innerHeight && document.activeElement === el
  }, true), true)
  assert.equal((await seen(page)).role, 'alert')
  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector('#save').focus() })
  await page.evaluate(() => { window.state.error = 'Still refused' })
  assert.equal(await until(page, () => document.activeElement?.id === 'error' && document.querySelector('#error').getBoundingClientRect().bottom <= window.innerHeight, true), true, 'revealed again')
  await page.close()
})

test('without reveal a notice leaves the scroll and the focus alone', { skip }, async () => {
  const page = await openPage('../fixtures/v2-notice-reveal-page.mjs')
  await page.focus('#save')
  await page.evaluate(() => { window.state.plain = 'A failure' })
  await page.waitForTimeout(400)
  assert.deepEqual(await page.evaluate(() => [window.scrollY, document.activeElement?.id]), [0, 'save'])
  await page.close()
})

test('a kit dialog focuses the error it shows', { skip }, async () => {
  const page = await openPage('../fixtures/v2-notice-reveal-page.mjs')
  await page.evaluate(() => { window.state.modal = true })
  await page.waitForTimeout(400)
  await page.evaluate(() => { window.state.modalError = 'Only admins may create invites on this instance' })
  const focused = await until(page, () => document.activeElement?.closest('.ik-notice')?.textContent.trim() ?? null, 'Only admins may create invites on this instance')
  assert.equal(focused, 'Only admins may create invites on this instance')
  await page.close()
})

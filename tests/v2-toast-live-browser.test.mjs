import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// v2 toast with live content (2.72.0; owner decision 2026-12-05 12:16 for
// fitnessinator's body measurement, until then naive `useNotification`): a
// card with a title, its text as the detail and `content` drawn under them,
// redrawn in place as the reading it shows changes; no × while it must not
// be dismissed; the handle's `update` turns it into "Measurement complete"
// (tone, title, ×, a 7s close) without a second entrance. The live part is
// not read out on every change; the title and text are.
let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', {
    entry: '../fixtures/v2-toast-live-page.mjs',
  })
})
after(closeBrowser)

const card = () => page.evaluate(() => {
  const toast = document.querySelector('.ik-toast')
  if (!toast) return null
  return {
    tone: [...toast.classList].find(name => /^ik-toast--(info|success|warning|error)$/.test(name)),
    card: toast.classList.contains('ik-toast--card'),
    role: toast.getAttribute('role'),
    title: toast.querySelector('.ik-toast__title')?.textContent ?? null,
    detail: toast.querySelector('.ik-toast__detail')?.textContent ?? null,
    reading: toast.querySelector('.ik-toast__content .reading')?.textContent ?? null,
    quiet: toast.querySelector('.ik-toast__content')?.getAttribute('aria-live') ?? null,
    close: !!toast.querySelector('.ik-toast__close'),
    same: toast.dataset.probe === 'first',
    width: Math.round(toast.getBoundingClientRect().width),
  }
})

async function fresh() {
  await page.evaluate(() => {
    window.fixture.clearToasts()
    Object.assign(window.reading, { weight: null, phase: 'Measuring' })
  })
  await page.waitForTimeout(300)
  await page.evaluate(() => window.start())
  await page.waitForTimeout(250)
  // Marks the drawn toast: a second entrance would draw a new element.
  await page.evaluate(() => { document.querySelector('.ik-toast').dataset.probe = 'first' })
}

test('a card: title, the text as its detail, live content; no × while it is not closable; the content is not a live region of its own', { skip }, async () => {
  await fresh()
  assert.deepEqual(await card(), {
    tone: 'ik-toast--info', card: true, role: 'status', title: 'Body measurement', detail: 'Xiaomi scale',
    reading: '— kg · Measuring', quiet: 'off', close: false, same: true, width: (await card()).width,
  })
})

test('its content follows the reading in place, at one width, with no second entrance', { skip }, async () => {
  await fresh()
  const start = await card()
  await page.evaluate(() => { window.reading.weight = 7.5 })
  await page.waitForTimeout(50)
  assert.equal((await card()).reading, '7.5 kg · Measuring')
  await page.evaluate(() => Object.assign(window.reading, { weight: 123.45, phase: 'Weight settled, reading impedance' }))
  await page.waitForTimeout(50)
  const now = await card()
  assert.equal(now.reading, '123.45 kg · Weight settled, reading impedance')
  assert.equal(now.same, true, 'the same element: no second entrance')
  assert.equal(now.width, start.width, 'one width while the reading changes')
})

test('update: success, "Measurement complete", closable, a 900ms close from then; gone on time', { skip }, async () => {
  await fresh()
  await page.waitForTimeout(400)
  await page.evaluate(() => window.handle.update({ tone: 'success', title: 'Measurement complete', closable: true, duration: 900 }))
  await page.waitForTimeout(50)
  const now = await card()
  assert.equal(now.tone, 'ik-toast--success')
  assert.equal(now.title, 'Measurement complete')
  assert.equal(now.detail, 'Xiaomi scale', 'the text stays when not updated')
  assert.equal(now.close, true)
  assert.equal(now.same, true)
  await page.waitForTimeout(500)
  assert.notEqual(await card(), null, 'still there before its duration')
  await page.waitForTimeout(700)
  assert.equal(await card(), null, 'gone after it')
})

test('update with a duration while the focus is on it waits: the release starts it', { skip }, async () => {
  await fresh()
  await page.evaluate(() => window.handle.update({ closable: true }))
  await page.waitForTimeout(50)
  await page.focus('.ik-toast__close')
  await page.evaluate(() => window.handle.update({ tone: 'error', title: 'Measurement failed', duration: 500 }))
  await page.waitForTimeout(900)
  assert.equal((await card())?.title, 'Measurement failed', 'held under the focus')
  await page.focus('#elsewhere')
  await page.waitForTimeout(250)
  assert.notEqual(await card(), null, 'the full duration again from the release')
  await page.waitForTimeout(500)
  assert.equal(await card(), null)
})

test('update after it is gone does nothing', { skip }, async () => {
  await fresh()
  await page.evaluate(() => { window.handle.dismiss(); window.handle.update({ title: 'Late', duration: 0 }) })
  await page.waitForTimeout(300)
  assert.equal(await card(), null)
  assert.equal(await page.evaluate(() => window.fixture.toasts.length), 0)
})

test('a plain toast stays a plain line: no card, its ×', { skip }, async () => {
  await page.evaluate(() => { window.fixture.clearToasts(); window.fixture.showToast('success', 'Saved', { duration: 0 }) })
  await page.waitForTimeout(250)
  const plain = await page.evaluate(() => {
    const toast = document.querySelector('.ik-toast')
    return { card: toast.classList.contains('ik-toast--card'), text: toast.querySelector('.ik-toast__text')?.textContent, close: !!toast.querySelector('.ik-toast__close') }
  })
  assert.deepEqual(plain, { card: false, text: 'Saved', close: true })
  await page.evaluate(() => window.fixture.clearToasts())
})

// Rei r1 on #445: a wrapped text is fitted to its longest line; an update
// that keeps its number of lines must fit it again (the column's resize
// observer refits only when the lines change).
test('update on a wrapping text fits it again to its new longest line, the same number of lines', { skip }, async () => {
  await page.evaluate(() => {
    window.fixture.clearToasts()
    window.plain = window.fixture.showToast('error', 'Invite revoked, but the invite list could not be refreshed.', { duration: 0 })
  })
  await page.waitForTimeout(400)
  const fit = () => page.evaluate(() => {
    const text = document.querySelector('.ik-toast__text')
    const range = document.createRange()
    range.selectNodeContents(text)
    const lines = [...range.getClientRects()]
    const tops = new Set(lines.map(line => Math.round(line.top)))
    const longest = Math.max(...lines.map(line => line.right)) - Math.min(...lines.map(line => line.left))
    return { lines: tops.size, longest, box: text.getBoundingClientRect().width }
  })
  const first = await fit()
  assert.equal(first.lines, 2, `two lines to start: ${JSON.stringify(first)}`)
  await page.evaluate(() => window.plain.update({ text: 'Invite revoked, but the list of invites was not refreshed.' }))
  await page.waitForTimeout(300)
  const next = await fit()
  assert.equal(next.lines, 2, `still two lines: ${JSON.stringify(next)}`)
  assert.ok(Math.abs(next.longest - first.longest) > 4, `the longest line changed: ${JSON.stringify({ first, next })}`)
  assert.ok(next.box - next.longest <= 2, `the box ends where the words do: ${JSON.stringify(next)}`)
  await page.evaluate(() => window.fixture.clearToasts())
})

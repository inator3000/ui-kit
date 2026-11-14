import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The one-time reveals on a phone, with secrets as long as real ones: the
// sheet is never wider than the screen (the token wraps in its box, the
// quick-start line scrolls inside its own), every Copy is on the screen
// and each Copy button keeps at least its words' width beside a long
// value (ui-kit#183, #185). Needs a layout engine, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-credential-reveal-page.mjs', { hasTouch: true, viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

async function show(what, viewport) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (next) => {
    window.fixture.shown = null
    await window.settle()
    window.fixture.shown = next
    await window.settle()
  }, what)
}

// The open dialog's own widths, and each Copy button against the viewport and against its words.
const measure = () => page.evaluate(() => {
  const dialog = document.querySelector('dialog[open]')
  const buttons = [...dialog.querySelectorAll('.ik-credential-box .ik-button')].map((button) => {
    const range = document.createRange()
    range.selectNodeContents(button)
    const box = button.getBoundingClientRect()
    const words = range.getBoundingClientRect()
    return { text: button.textContent.trim(), left: box.left, right: box.right, width: box.width, words: words.width }
  })
  const values = [...dialog.querySelectorAll('.ik-credential-box__value')].map(value => value.getBoundingClientRect().right)
  return { scrollWidth: dialog.scrollWidth, clientWidth: dialog.clientWidth, right: dialog.getBoundingClientRect().right, viewport: window.innerWidth, buttons, values }
})

for (const width of [360, 390]) {
  test(`at ${width}px the token reveal is no wider than the phone and its Copy is on the screen`, { skip }, async () => {
    await show('token', { width, height: 800 })
    const m = await measure()
    assert.ok(m.scrollWidth <= m.clientWidth, `the sheet does not scroll sideways: ${m.scrollWidth} vs ${m.clientWidth}`)
    assert.ok(m.right <= m.viewport + 0.5, `the sheet ends on the screen: ${m.right} vs ${m.viewport}`)
    assert.equal(m.buttons.length, 1)
    const [copy] = m.buttons
    assert.ok(copy.left >= 0 && copy.right <= m.viewport, `Copy is on the screen: ${copy.left}–${copy.right} of ${m.viewport}`)
    assert.ok(copy.width >= copy.words, `Copy holds its words: ${copy.width} vs ${copy.words}`)
    assert.ok(m.values.every(right => right <= copy.left), 'the token ends before its Copy')
  })

  test(`at ${width}px the invite reveal keeps Copy and Copy link at least as wide as their words, on the screen`, { skip }, async () => {
    await show('invite', { width, height: 800 })
    const m = await measure()
    assert.ok(m.scrollWidth <= m.clientWidth, `the sheet does not scroll sideways: ${m.scrollWidth} vs ${m.clientWidth}`)
    assert.deepEqual(m.buttons.map(button => button.text), ['Copy', 'Copy link'])
    for (const button of m.buttons) {
      assert.ok(button.width >= button.words, `${button.text} holds its words: ${button.width} vs ${button.words}`)
      assert.ok(button.left >= 0 && button.right <= m.viewport, `${button.text} is on the screen: ${button.left}–${button.right}`)
    }
  })
}

test('on a desktop the token reveal is as before: the token and Copy on one line in the box', { skip }, async () => {
  await show('token', { width: 1280, height: 800 })
  const m = await measure()
  assert.ok(m.scrollWidth <= m.clientWidth, `no sideways scroll: ${m.scrollWidth} vs ${m.clientWidth}`)
  const top = await page.evaluate(() => {
    const box = document.querySelector('dialog[open] .ik-credential-box')
    const value = box.querySelector('.ik-credential-box__value').getBoundingClientRect()
    const button = box.querySelector('.ik-button').getBoundingClientRect()
    return { value: value.top + value.height / 2, button: button.top + button.height / 2 }
  })
  assert.ok(Math.abs(top.value - top.button) <= 1, `the token and Copy share the box's centre line: ${top.value} vs ${top.button}`)
})

// A server that keeps only an invite code's hash (backend-kit's
// `code_hint`) can never show it again: with `shownOnce` the reveal says so
// as the token's does, before the code. Without it (a server that keeps the
// code, whose list can copy it later) it does not claim that.
test('an invite shown once says it will not be shown again; one the list can copy later does not', { skip }, async () => {
  const notice = () => page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]')
    const words = dialog.innerText.replace(/\s+/g, ' ')
    const warn = /only time we'll show it/i.test(words)
    const code = dialog.querySelector('[data-invite-code]')
    const box = [...dialog.querySelectorAll('.ik-inline-notice, [class*="notice"]')].find(n => /only time/i.test(n.innerText))
    return { warn, before: Boolean(box && code && (box.compareDocumentPosition(code) & Node.DOCUMENT_POSITION_FOLLOWING)) }
  })
  await show('invite-once', { width: 1280, height: 800 })
  assert.deepEqual(await notice(), { warn: true, before: true })
  await show('invite', { width: 1280, height: 800 })
  assert.equal((await notice()).warn, false)
})

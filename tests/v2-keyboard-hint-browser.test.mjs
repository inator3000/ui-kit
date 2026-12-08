import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2's KeyboardHint (3.2.0): "↵ save · Esc close" in a dialog's footer is
// for a keyboard, so a touch screen (no pointer that hovers, only a coarse
// one) does not draw it; a mouse does, and so does a coarse pointer that
// hovers (a stylus). Where it is not drawn, a ModalFooter's meta that held
// only it is not either: no empty row over a sheet's actions, a card's
// actions still at the right. The keys are caps as GlobalSearch draws them. The
// class it replaces has keyboard-hint-browser.test.mjs.
after(closeBrowser)

const page = '../fixtures/v2-keyboard-hint-page.mjs'
const blink = (hover, pointer) => [`--blink-settings=primaryHoverType=${hover},availableHoverTypes=${hover},primaryPointerType=${pointer},availablePointerTypes=${pointer}`]
const HOVER_NONE = 1
const HOVER = 2
const COARSE = 2

/** Whether each hint takes a box, and the media the page answers to. */
const seen = p => p.evaluate(() => {
  const box = id => document.getElementById(id).getBoundingClientRect()
  return {
    media: [matchMedia('(hover: none)').matches, matchMedia('(pointer: coarse)').matches],
    hint: box('hint').width > 0 && box('hint').height > 0,
  }
})

test('with a fine pointer the hint is there, its keys drawn as caps', { skip }, async () => {
  const mouse = await openPage(page, { viewport: { width: 800, height: 400 } })
  const state = await seen(mouse)
  assert.deepEqual(state.media, [false, false], 'a mouse: hovers, fine')
  assert.equal(state.hint, true, 'KeyboardHint is drawn')
  assert.equal(await mouse.locator('#hint').textContent(), '↵ save · Esc close')
  const cap = await mouse.evaluate(() => {
    const style = getComputedStyle(document.querySelector('#hint kbd'))
    return {
      bottom: parseFloat(style.borderBottomWidth),
      top: parseFloat(style.borderTopWidth),
      mono: getComputedStyle(document.querySelector('#hint')).fontFamily === style.fontFamily,
    }
  })
  assert.ok(cap.top >= 1 && cap.bottom > cap.top, 'a key has an edge, thicker at the bottom')
  assert.equal(cap.mono, true, 'the keys are in the hint\'s monospace')
  await mouse.close()
})

test('under (hover: none) and (pointer: coarse) the hint is not drawn', { skip }, async () => {
  const touch = await openPage(page, { viewport: { width: 800, height: 800 }, hasTouch: true, isMobile: true, launchArgs: blink(HOVER_NONE, COARSE) })
  const state = await seen(touch)
  assert.deepEqual(state.media, [true, true], 'a touch screen: no hover, coarse')
  assert.equal(state.hint, false, 'KeyboardHint is hidden')
  const place = await touch.evaluate(() => {
    const offset = id => {
      const footer = document.querySelector(`#${id} .ik-modal-footer`).getBoundingClientRect()
      const acts = document.querySelector(`#${id} .ik-modal-footer__actions`).getBoundingClientRect()
      return { top: acts.top - footer.top, right: footer.right - acts.right, height: footer.height }
    }
    return { card: offset('card'), sheet: offset('sheet'), bare: offset('bare') }
  })
  assert.deepEqual(place.sheet, place.bare, 'a sheet\'s actions sit as with no meta')
  assert.equal(place.card.right, 0, 'a card\'s actions stay at the right edge')
  const words = await touch.evaluate(() => {
    const span = document.getElementById('words').getBoundingClientRect()
    const footer = document.querySelector('#worded .ik-modal-footer').getBoundingClientRect()
    return { width: span.width, left: span.left - footer.left }
  })
  assert.ok(words.width > 0, 'a meta with words of its own beside the hint keeps them')
  assert.equal(words.left, 0, 'and keeps them at the footer\'s left edge')
  await touch.close()
})

test('a coarse pointer that hovers (a stylus) keeps the hint', { skip }, async () => {
  const stylus = await openPage(page, { viewport: { width: 390, height: 800 }, launchArgs: blink(HOVER, COARSE) })
  const state = await seen(stylus)
  assert.deepEqual(state.media, [false, true], 'hovers, coarse')
  assert.equal(state.hint, true)
  await stylus.close()
})

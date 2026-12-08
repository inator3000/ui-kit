import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// `revealInSheet` scrolls a focused field into view inside a phone sheet
// (v2 Modal, SettingsDialog, GlobalSearch) once the keyboard has made the
// sheet body short. Moved from the root's mobile-sheets tests in 3.0.0 (the
// v2 path only; the root's half went with the root).
const { revealInSheet } = await loadModule('/src/v2/composables/useKeyboardInset.ts')
after(closeDom)

/** A sheet whose scrolling body shows 200–408 of 900 px (the keyboard is open). */
function sheetWithBody() {
  const sheet = document.createElement('div')
  const body = document.createElement('div')
  body.style.overflowY = 'auto'
  sheet.append(body)
  document.body.append(sheet)
  Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 900 })
  Object.defineProperty(body, 'clientHeight', { configurable: true, value: 208 })
  body.getBoundingClientRect = () => ({ top: 200, bottom: 408, left: 0, right: 390, height: 208, width: 390 })
  return { sheet, body }
}

/**
 * A code field in the sheet body at 260–560: a box 300 px high scrolling its
 * own text, 1800 px of it, scrolled to 769 (thinginator's JSON field).
 */
function codeFieldIn(body) {
  const box = document.createElement('div')
  box.style.overflowY = 'auto'
  const text = document.createElement('div')
  text.setAttribute('contenteditable', 'true')
  box.append(text)
  body.append(box)
  Object.defineProperty(box, 'scrollHeight', { configurable: true, value: 1800 })
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 300 })
  box.getBoundingClientRect = () => {
    const top = 260 - body.scrollTop
    return { top, bottom: top + 300, left: 16, right: 374, height: 300, width: 358 }
  }
  text.getBoundingClientRect = () => {
    const top = box.getBoundingClientRect().top - box.scrollTop
    return { top, bottom: top + 1800, left: 16, right: 374, height: 1800, width: 358 }
  }
  box.scrollTop = 769
  return { box, text }
}

test('the v2 sheet reveals a code field\'s box, not the top of its text', () => {
  const { sheet, body } = sheetWithBody()
  const { box, text } = codeFieldIn(body)

  revealInSheet(text, sheet)
  assert.equal(box.scrollTop, 769, 'the text stays where it was scrolled')
  assert.equal(body.scrollTop, 48, 'the sheet brings the box\'s top in view')
  sheet.remove()
})

// A tall field in a sheet body the keyboard has made shorter than it is not
// the body's own text: the body scrolls it into view (#290 r1).
test('a field taller than the sheet body above the keyboard is still scrolled into view', () => {
  const { sheet, body } = sheetWithBody()
  const area = document.createElement('textarea')
  body.append(area)
  area.getBoundingClientRect = () => {
    const top = 460 - body.scrollTop
    return { top, bottom: top + 240, left: 16, right: 374, height: 240, width: 358 }
  }

  revealInSheet(area, sheet)
  assert.equal(body.scrollTop, 248, 'the field\'s top in view')
  sheet.remove()
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 InlineNotice's geometry is its contract: 13px words on an 18px line,
// 8px above and below, 12px in from the frame, so one line is 36px tall
// with its frame (a control's height) and each further line adds 18; the
// icon on the first line; the actions at the strip's right end beside the
// words (in a 340px side column too), or under them when the column is too
// narrow. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-inline-notice-page.mjs')
})
after(closeBrowser)

async function geometry(id) {
  return page.evaluate((id) => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const notice = document.querySelector(`#${id}`)
    const n = rect(notice)
    return {
      outer: n,
      inner: { left: n.left + 1, right: n.right - 1, top: n.top + 1, bottom: n.bottom - 1 },
      text: rect(document.querySelector(`#${id}-text`)),
      body: rect(notice.querySelector('.ik-notice__body')),
      title: rect(notice.querySelector('.ik-notice__title')),
      icon: rect(notice.querySelector('.ik-notice__icon')),
      button: rect(document.querySelector(`#${id}-button`)),
      lineHeight: getComputedStyle(notice).lineHeight,
    }
  }, id)
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)

test('one line is 36px tall with its frame; the words 12px in and 8px down; each further line adds 18', { skip }, async () => {
  const one = await geometry('one')
  near(one.outer.height, 36, 'a control\'s height')
  near(one.text.left - one.inner.left, 12, 'the words 12px in from the frame')
  near(one.text.top - one.inner.top, 8, '8px above the line')
  assert.equal(one.lineHeight, '18px')
  const two = await geometry('two')
  assert.ok(two.body.height >= 36, `the words wrap onto more lines: ${two.body.height}`)
  assert.equal(two.body.height % 18, 0, 'each line is 18px')
  near(two.outer.height, two.body.height + 18, 'the lines, 8px above and below, the frame')
})

test('the icon is 16px, centred on the first line whatever the words do below it', { skip }, async () => {
  const icon = await geometry('icon')
  near(icon.icon.width, 16, '16px wide')
  near(icon.icon.height, 16, '16px tall')
  near(icon.icon.left - icon.inner.left, 12, 'on the inset')
  near(icon.icon.top + icon.icon.height / 2, icon.text.top + 9, 'centred on the first 18px line')
  assert.ok(icon.text.height > 30, 'the words took two lines')
  near(icon.text.left - icon.icon.right, 12, 'the words 12px after the glyph')
})

test('the actions stand at the right end beside the words, centred on the strip', { skip }, async () => {
  const act = await geometry('act')
  near(act.inner.right - act.button.right, 12, 'the button 12px in from the right frame')
  near(act.button.top + act.button.height / 2, act.outer.top + act.outer.height / 2, 'centred on the strip')
  assert.ok(act.button.left > act.text.right, 'beside the words, not under them')
  near(act.outer.height, 46, 'the small button (28px) sets the strip: 28, 8px above and below, the frame')
})

test('in a column too narrow for both, the actions drop under the words and keep the right end', { skip }, async () => {
  const narrow = await geometry('narrow')
  assert.ok(narrow.button.top >= narrow.text.bottom, `the button under the words: ${narrow.button.top} vs ${narrow.text.bottom}`)
  near(narrow.inner.right - narrow.button.right, 12, 'still at the right end')
  near(narrow.text.left - narrow.inner.left, 12, 'the words still on the inset')
  near(narrow.inner.bottom - narrow.button.bottom, 8, '8px under the button')
})

test('with an icon and an action both, the icon stays on the words\' first line while the action centres on the strip', { skip }, async () => {
  const both = await geometry('both')
  near(both.outer.height, 46, 'the small button sets the strip')
  near(both.icon.top + both.icon.height / 2, both.text.top + 9, 'the icon centred on the first line')
  near(both.text.left - both.icon.right, 12, 'the words 12px after the glyph')
  near(both.button.top + both.button.height / 2, both.outer.top + both.outer.height / 2, 'the button centred on the strip')
  assert.ok(both.button.left > both.text.right, 'beside the words')
})

test('a title is a line above the words, on the same inset', { skip }, async () => {
  const titled = await geometry('titled')
  near(titled.title.left, titled.text.left, 'the title on the words\' inset')
  near(titled.text.top - titled.title.bottom, 0, 'the words follow the title on the next line')
  near(titled.title.top - titled.inner.top, 8, '8px above the title')
})

// What an `#icon` slot holds sits in the middle of the icon box: a bare
// <svg>, which fills it, and an app's smaller `Icon`. Within half a pixel.
test('a notice\'s icon sits in the middle of its box, an app\'s Icon as a bare glyph', { skip }, async () => {
  const off = await page.evaluate((ids) => ids.flatMap((id) => {
    const box = document.querySelector(`#${id} .ik-notice__icon`).getBoundingClientRect()
    const glyph = document.querySelector(`#${id} .ik-notice__icon svg`).getBoundingClientRect()
    const x = (glyph.left + glyph.right - box.left - box.right) / 2
    const y = (glyph.top + glyph.bottom - box.top - box.bottom) / 2
    return Math.abs(x) > 0.5 || Math.abs(y) > 0.5 ? [`${id}: (${x.toFixed(2)}, ${y.toFixed(2)}) glyph ${glyph.width}×${glyph.height} in ${box.width}×${box.height}`] : []
  }), ['icon', 'wrapped'])
  assert.deepEqual(off, [], 'every glyph centred in its box')
})

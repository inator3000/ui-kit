import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 Card's geometry is its contract: one step (14px) from the edge to the
// title, from the title to the first line and from the last line to the edge;
// the content's text and a header action's glyph on the same inset as the
// title; no line under the header. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-card-page.mjs')
})
after(closeBrowser)

const STEP = 14

async function geometry(id) {
  return page.evaluate((id) => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const card = document.querySelector(`#${id}`)
    const c = rect(card)
    const header = card.querySelector('.ik-card__header')
    const glyph = card.querySelector('.ik-card__actions svg')
    return {
      inner: { left: c.left + 1, right: c.right - 1, top: c.top + 1, bottom: c.bottom - 1 },
      title: rect(card.querySelector('.ik-card__title')),
      header: header && { ...rect(header), borderBottom: getComputedStyle(header).borderBottomWidth },
      glyph: rect(glyph),
      text: rect(document.querySelector(`#${id}-text`)),
      textB: rect(document.querySelector(`#${id}-b-text`)),
    }
  }, id)
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)

test('the title, the content and the action glyph share the inset; the step above and below', { skip }, async () => {
  const kv = await geometry('kv')
  near(kv.title.left - kv.inner.left, 20, 'the title on the 20px inset')
  near(kv.text.left, kv.title.left, 'the content starts where the title does')
  near(kv.inner.right - kv.glyph.right, kv.title.left - kv.inner.left, 'the glyph as far from the right edge as the title from the left')
  near(kv.header.top, kv.inner.top, 'the header starts at the edge')
  near(kv.title.top - kv.inner.top, STEP, 'the step above the title line')
  assert.equal(kv.header.borderBottom, '0px', 'no line under the header')
  near(kv.text.top - kv.header.bottom, 10, 'the content 10px under the strip, its 4px making the step')
  near(kv.inner.bottom - kv.text.bottom, STEP, 'the step under the last line')
})

test('two contents share one step; a card without a header starts with the step', { skip }, async () => {
  const two = await geometry('two')
  near(two.textB.top - two.text.bottom, STEP, 'one step between two contents')
  const bare = await geometry('bare')
  assert.equal(bare.header, null)
  near(bare.text.top - bare.inner.top, STEP, 'the step above the first line')
  near(bare.inner.bottom - bare.text.bottom, STEP, 'the step under the last line')
})

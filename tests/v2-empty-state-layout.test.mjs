import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 EmptyState's geometry is its contract: it fills its Card, everything
// centred on the card's middle, two card steps above and below, the
// description 6px under the title and the actions 14px under that, 150px
// tall at the least; the icon 36px above the title; compact 88px with 18px
// around. Layout, so Chromium.
// The card step is read from the page, so the two steps hold whatever it is.
let page
let STEP
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-empty-state-page.mjs')
  STEP = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ik-card')).getPropertyValue('--ik-card-step')))
})
after(closeBrowser)

async function geometry(id) {
  return page.evaluate((id) => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const card = document.querySelector(`#${id}`)
    const c = rect(card)
    const state = card.querySelector('.ik-empty-state')
    const description = state.querySelector('.ik-empty-state__description')
    // One `ch` of the description's type, to read its max-width (resolved to px) in ch.
    let ch = 0
    if (description) {
      const probe = document.createElement('span')
      probe.textContent = '0'
      description.append(probe)
      ch = probe.getBoundingClientRect().width
      probe.remove()
    }
    return {
      inner: { left: c.left + 1, right: c.right - 1, top: c.top + 1, bottom: c.bottom - 1, height: c.height - 2 },
      state: rect(state),
      icon: rect(state.querySelector('.ik-empty-state__icon')),
      title: rect(state.querySelector('.ik-empty-state__title')),
      description: description && { ...rect(description), maxWidthInCh: parseFloat(getComputedStyle(description).maxWidth) / ch },
      button: rect(document.querySelector(`#${id}-button`)),
    }
  }, id)
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const centre = rect => (rect.left + rect.right) / 2

test('it fills the card, centred, two steps above the title and under the action, the parts 6 and 14 apart', { skip }, async () => {
  const plain = await geometry('plain')
  near(plain.state.left, plain.inner.left, 'edge to edge')
  near(plain.state.right, plain.inner.right, 'edge to edge')
  near(centre(plain.title), centre(plain.inner), 'the title on the card\'s middle')
  near(centre(plain.description), centre(plain.inner), 'the description on the card\'s middle')
  near(centre(plain.button), centre(plain.inner), 'the action on the card\'s middle')
  near(plain.title.top - plain.inner.top, 2 * STEP, 'two steps above the title')
  near(plain.description.top - plain.title.bottom, 6, 'the description 6px under the title')
  near(plain.button.top - plain.description.bottom, 14, 'the action 14px under the description')
  near(plain.inner.bottom - plain.button.bottom, 2 * STEP, 'two steps under the action')
  near(plain.description.maxWidthInCh, 48, 'the description no wider than 48ch')
})

test('the icon is 36px in the brand colour above the title, 10px over it', { skip }, async () => {
  const icon = await geometry('icon')
  near(icon.icon.width, 36, '36px wide')
  near(icon.icon.height, 36, '36px tall')
  near(centre(icon.icon), centre(icon.inner), 'on the card\'s middle')
  near(icon.icon.top - icon.inner.top, 2 * STEP, 'two steps above the icon')
  near(icon.title.top - icon.icon.bottom, 10, 'the title 10px under the icon')
})

test('150px tall at the least; compact 88px with 18px around', { skip }, async () => {
  const short = await geometry('short')
  near(short.inner.height, 150, 'a title alone still stands 150px')
  near(centre(short.title), centre(short.inner), 'on the card\'s middle')
  near(short.title.top + short.title.height / 2, short.inner.top + short.inner.height / 2, 'and on its middle line')
  const compact = await geometry('compact')
  near(compact.inner.height, 88, 'compact is 88px')
  near(compact.title.top - compact.inner.top, compact.inner.bottom - compact.description.bottom, 'centred on its middle line')
  assert.ok(compact.title.top - compact.inner.top >= 18, 'at least 18px above the title')
  near(compact.description.top - compact.title.bottom, 4, 'the description 4px under the title')
})

// What an `#icon` slot holds sits in the middle of the icon box: a bare
// <svg>, which fills it, and an app's smaller `Icon`. Within half a pixel.
test('an empty state\'s icon sits in the middle of its box, an app\'s Icon as a bare glyph, compact too', { skip }, async () => {
  const off = await page.evaluate((ids) => ids.flatMap((id) => {
    const box = document.querySelector(`#${id} .ik-empty-state__icon`).getBoundingClientRect()
    const glyph = document.querySelector(`#${id} .ik-empty-state__icon svg`).getBoundingClientRect()
    const x = (glyph.left + glyph.right - box.left - box.right) / 2
    const y = (glyph.top + glyph.bottom - box.top - box.bottom) / 2
    return Math.abs(x) > 0.5 || Math.abs(y) > 0.5 ? [`${id}: (${x.toFixed(2)}, ${y.toFixed(2)}) glyph ${glyph.width}×${glyph.height} in ${box.width}×${box.height}`] : []
  }), ['icon', 'wrapped', 'wrapped-compact'])
  assert.deepEqual(off, [], 'every glyph centred in its box')
})

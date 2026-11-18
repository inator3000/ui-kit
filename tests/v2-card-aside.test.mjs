import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 CardHeader's aside is a summary at the right end of the title's line:
// its right edge on the card's inset, on the title's baseline, muted and
// monospace at 12px like the hint; before the actions when there are some,
// which keep their overhang. When the line cannot hold both it goes onto its
// own line under the title, from the inset, every word kept: nothing
// overlaps, nothing is cut, nothing scrolls sideways. Without one the header
// is as it was. Layout, so Chromium: a desktop page and a 390px phone.
let desktop
let phone
let STEP
before(async () => {
  if (skip) return
  desktop = await openPage('../fixtures/v2-card-aside-page.mjs')
  phone = await openPage('../fixtures/v2-card-aside-page.mjs', { viewport: { width: 390, height: 844 } })
  STEP = await desktop.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ik-card')).getPropertyValue('--ik-card-step')))
})
after(closeBrowser)

async function geometry(page, id) {
  return page.evaluate((id) => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    // An empty inline-block's bottom edge is the baseline of the line it is on.
    const baseline = (element) => {
      if (!element) return null
      const probe = document.createElement('span')
      probe.style.cssText = 'display:inline-block;width:0;height:0'
      element.prepend(probe)
      const y = probe.getBoundingClientRect().bottom
      probe.remove()
      return y
    }
    const card = document.querySelector(`#${id}`)
    const c = rect(card)
    const header = card.querySelector('.ik-card__header')
    const title = card.querySelector('.ik-card__title')
    const hint = card.querySelector('.ik-card__hint')
    const aside = card.querySelector('.ik-card__aside')
    const style = element => element && (({ color, fontFamily, fontSize }) => ({ color, fontFamily, fontSize }))(getComputedStyle(element))
    return {
      inner: { left: c.left + 1, right: c.right - 1, top: c.top + 1, bottom: c.bottom - 1 },
      inset: parseFloat(getComputedStyle(card).getPropertyValue('--ik-card-inset')),
      header: { ...rect(header), scrollWidth: header.scrollWidth, clientWidth: header.clientWidth },
      title: { ...rect(title), baseline: baseline(title), cut: title.scrollWidth > title.clientWidth },
      hint: hint && { ...rect(hint), style: style(hint) },
      description: rect(card.querySelector('.ik-card__description')),
      aside: aside && {
        ...rect(aside),
        baseline: baseline(aside),
        style: style(aside),
        text: aside.textContent,
        cut: aside.scrollWidth > aside.clientWidth,
        lines: aside.getClientRects().length && Math.round(aside.getBoundingClientRect().height / parseFloat(getComputedStyle(aside).lineHeight)),
      },
      button: rect(card.querySelector('.ik-card__actions button')),
      glyph: rect(card.querySelector('.ik-card__actions svg')),
      mark: style(document.querySelector(`#${id}-mark`)),
      text: rect(document.querySelector(`#${id}-text`)),
      pageScrollWidth: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    }
  }, id)
}

const near = (a, b, message, within = 1) => assert.ok(Math.abs(a - b) <= within, `${message}: ${a} vs ${b}`)
const apart = (a, b, message) => assert.ok(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5, `${message}: ${JSON.stringify([a, b])}`)

test('the aside ends on the inset, on the title\'s baseline, muted and monospace at 12px like the hint', { skip }, async () => {
  const g = await geometry(desktop, 'today')
  assert.equal(g.aside.text, '1 drink today · 0.1 L water · ★ 5.0')
  near(g.inner.right - g.aside.right, 20, 'the aside\'s right edge on the 20px inset')
  near(g.aside.baseline, g.title.baseline, 'the aside on the title\'s baseline')
  assert.deepEqual(g.aside.style, g.hint.style, 'the aside looks like the hint')
  assert.equal(g.aside.style.fontSize, '12px')
  assert.match(g.aside.style.fontFamily, /mono/i)
  assert.equal(g.aside.cut, false, 'every word shown')
  apart(g.hint, g.aside, 'the hint and the aside do not overlap')
  near(g.text.top - g.title.bottom, STEP, 'the step from the title line to the content, as without an aside')
})

test('with actions the aside stands before them and the glyph keeps its place on the inset', { skip }, async () => {
  const g = await geometry(desktop, 'week')
  near(g.aside.baseline, g.title.baseline, 'on the title\'s baseline')
  assert.ok(g.aside.right <= g.button.left, `the aside before the action button: ${g.aside.right} vs ${g.button.left}`)
  near(g.inner.right - g.glyph.right, 20, 'the glyph on the inset, the button in its overhang')
  near(g.glyph.left - g.button.left, 7, 'the button reaches into the inset: its chrome around the 14px glyph')
})

test('the slot wins over the prop and may colour a part', { skip }, async () => {
  const g = await geometry(desktop, 'slot')
  assert.equal(g.aside.text, '5 days')
  assert.equal(g.mark.color, 'rgb(255, 122, 26)')
  near(g.inner.right - g.aside.right, 20, 'on the inset')
  near(g.aside.baseline, g.title.baseline, 'on the title\'s baseline')
})

test('a description, however long, stays under the title and leaves the title\'s line to the aside', { skip }, async () => {
  const g = await geometry(desktop, 'described')
  near(g.aside.baseline, g.title.baseline, 'on the title\'s baseline')
  assert.ok(g.description.top >= g.title.bottom - 6, 'the description under the title')
  near(g.description.left, g.title.left, 'the description on the inset')
  apart(g.description, g.aside, 'the description and the aside do not overlap')
})

test('a title too long for both: the aside on its own line from the inset, the title cut, nothing sideways', { skip }, async () => {
  for (const page of [desktop, phone]) {
    const g = await geometry(page, 'long')
    assert.equal(g.title.cut, true, 'the title gives way with its ellipsis')
    near(g.title.right, g.inner.right - g.inset, 'the title has the whole line')
    assert.ok(g.aside.top >= g.title.bottom - 6, `the aside under the title's line: ${g.aside.top} vs ${g.title.bottom}`)
    near(g.aside.left, g.inner.left + g.inset, 'the aside starts on the inset')
    assert.equal(g.aside.cut, false, 'every word shown')
    assert.equal(g.aside.text, '3 wears · 2 washes')
    apart(g.title, g.aside, 'nothing overlaps')
    assert.ok(g.header.scrollWidth <= g.header.clientWidth, 'nothing scrolls sideways')
    near(g.text.top - g.aside.bottom, STEP, 'the step from the aside\'s line to the content')
  }
})

test('on a 390px phone the Today summary goes under "Today · date", from the 16px inset, every word kept', { skip }, async () => {
  const g = await geometry(phone, 'today')
  assert.equal(g.inset, 16)
  assert.equal(g.aside.lines, 1, 'one line of its own')
  assert.ok(g.aside.top >= g.title.bottom - 6, `under the title's line: ${g.aside.top} vs ${g.title.bottom}`)
  near(g.aside.left, g.inner.left + 16, 'from the inset')
  assert.ok(g.aside.right <= g.inner.right - 16 + 0.5, 'inside the inset')
  assert.equal(g.title.cut, false, '"Today" whole')
  near(g.hint.top, g.title.top + (g.title.height - g.hint.height) / 2, 'the hint stays on the title\'s line', 4)
  assert.ok(g.hint.right <= g.inner.right - 16, 'the hint inside the inset')
  apart(g.hint, g.aside, 'nothing overlaps')
  near(g.text.top - g.aside.bottom, STEP, 'the step from the aside\'s line to the content')
  assert.ok(g.pageScrollWidth <= g.viewport, 'the page does not scroll sideways')

  const d = await geometry(phone, 'daily')
  assert.ok(d.aside.top >= d.description.bottom - 1, `under the description too: ${d.aside.top} vs ${d.description.bottom}`)
  near(d.aside.left, d.inner.left + 16, 'from the inset')
  near(d.description.right, d.inner.right - 16, 'the description has the whole line', 2)
  near(d.text.top - d.aside.bottom, STEP, 'the step from the aside\'s line to the content')
})

test('an aside longer than a phone\'s line wraps its words inside the inset', { skip }, async () => {
  const g = await geometry(phone, 'wordy')
  assert.ok(g.aside.lines >= 2, `on more than one line: ${g.aside.lines}`)
  near(g.aside.left, g.inner.left + 16, 'from the inset')
  assert.ok(g.aside.right <= g.inner.right - 16 + 0.5, `inside the inset: ${g.aside.right} vs ${g.inner.right - 16}`)
  assert.equal(g.aside.cut, false, 'nothing cut')
  assert.ok(g.header.scrollWidth <= g.header.clientWidth, 'nothing scrolls sideways')
  assert.ok(g.pageScrollWidth <= g.viewport, 'the page does not scroll sideways')
})

test('an empty aside renders nothing and leaves the header as it is without one', { skip }, async () => {
  for (const page of [desktop, phone]) {
    const none = await geometry(page, 'none')
    const empty = await geometry(page, 'empty-aside')
    assert.equal(empty.aside, null)
    for (const key of ['title', 'hint', 'header', 'text']) {
      near(empty[key].top - empty.inner.top, none[key].top - none.inner.top, `${key} top`)
      near(empty[key].left, none[key].left, `${key} left`)
      near(empty[key].height, none[key].height, `${key} height`)
    }
  }
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2's TimeAgo and Eyebrow (2.57.0), for applications leaving the root entry.
// TimeAgo: the relative words, the exact moment on hover and for a screen
// reader (a <time> with `datetime` and a `title`), a placeholder when there
// is no moment, a muted look for a secondary line. Eyebrow: the small spaced
// capitals over a heading, in its tone, as the element asked for.
after(closeBrowser)

const read = page => page.evaluate(() => {
  const info = (id) => {
    const e = document.getElementById(id)
    const s = getComputedStyle(e)
    return {
      tag: e.tagName.toLowerCase(),
      text: e.textContent.trim(),
      datetime: e.getAttribute('datetime'),
      title: e.getAttribute('title'),
      color: s.color,
      fontSize: s.fontSize,
      transform: s.textTransform,
      spacing: s.letterSpacing,
      weight: s.fontWeight,
      naive: Boolean(e.closest('[class*="n-"]') || e.querySelector('[class*="n-"]')),
    }
  }
  return {
    times: window.fixtureTimes,
    ...Object.fromEntries(['past', 'future', 'empty', 'never', 'muted', 'dim', 'brand', 'muted-eyebrow'].map(id => [id, info(id)])),
  }
})

test('TimeAgo shows the relative words and keeps the exact moment on a <time>', { skip }, async () => {
  const page = await openPage('../fixtures/v2-time-ago-eyebrow-page.mjs')
  const r = await read(page)
  assert.equal(r.past.tag, 'time')
  assert.equal(r.past.text, '3h ago')
  assert.equal(r.past.datetime, r.times.past)
  assert.match(r.past.title, /\d{1,2}:\d{2}:\d{2}/, 'the tooltip is the full date and time with seconds')
  assert.equal(r.future.text, 'in 2d')
  assert.equal(r.past.naive, false)
})

test('TimeAgo without a moment shows its placeholder and no tooltip', { skip }, async () => {
  const page = await openPage('../fixtures/v2-time-ago-eyebrow-page.mjs')
  const r = await read(page)
  assert.equal(r.empty.text, '—')
  assert.equal(r.empty.title, null)
  assert.equal(r.empty.datetime, null)
  assert.equal(r.never.text, 'never')
})

test('a muted TimeAgo is dimmer and at the body size', { skip }, async () => {
  const page = await openPage('../fixtures/v2-time-ago-eyebrow-page.mjs')
  const r = await read(page)
  assert.notEqual(r.muted.color, r.past.color)
  assert.equal(r.muted.fontSize, '13px')
  assert.equal(r.past.fontSize, '15px', 'an unmuted one keeps the text it sits in')
})

test('Eyebrow is 10px bold spaced capitals in its tone, as the element asked for', { skip }, async () => {
  const page = await openPage('../fixtures/v2-time-ago-eyebrow-page.mjs')
  const r = await read(page)
  for (const id of ['dim', 'brand', 'muted-eyebrow']) {
    assert.equal(r[id].fontSize, '10px', id)
    assert.equal(r[id].transform, 'uppercase', id)
    assert.equal(r[id].spacing, '1.4px', id)
    assert.equal(r[id].weight, '700', id)
  }
  assert.equal(r.dim.tag, 'div')
  assert.equal(r['muted-eyebrow'].tag, 'span')
  assert.equal(r.brand.color, 'rgb(255, 122, 26)')
  assert.notEqual(r.dim.color, r.brand.color)
})

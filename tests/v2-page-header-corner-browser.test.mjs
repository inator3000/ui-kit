import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// A device page on a phone keeps Connect and its ⋮ on the header's first
// line, whatever the name: with `actionsPlacement="corner"` the actions
// stand at the top right at every width and never drop under the copy,
// whose eyebrow and first title line run beside them and the rest under
// them across the whole width. Without it (`auto`) the copy stays a column
// beside them, or they drop under it, as before. Layout, so a real browser.
after(closeBrowser)

const phone = { viewport: { width: 412, height: 915 } }

/** The header's parts, as boxes relative to the header; the title's lines as their own boxes. */
const read = page => page.evaluate(() => {
  const header = document.querySelector('.ik-page-header')
  const origin = header.getBoundingClientRect()
  const box = (element) => {
    const r = element.getBoundingClientRect()
    return { left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top }
  }
  const title = header.querySelector('.ik-page-header__title')
  const range = document.createRange()
  range.selectNodeContents(title)
  // One box per line: the text's rects joined by their top.
  const lines = []
  for (const r of range.getClientRects()) {
    const line = lines.find(l => Math.abs(l.top - (r.top - origin.top)) < 2)
    if (line) {
      line.left = Math.min(line.left, r.left - origin.left)
      line.right = Math.max(line.right, r.right - origin.left)
    }
    else lines.push({ left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top })
  }
  const eyebrow = header.querySelector('.ik-page-header__eyebrow')
  return {
    width: origin.width,
    actions: box(header.querySelector('.ik-page-header__actions')),
    buttons: [...header.querySelectorAll('.ik-page-header__actions button')].map(box),
    eyebrow: eyebrow ? { ...box(eyebrow), cut: eyebrow.scrollWidth > eyebrow.clientWidth } : null,
    title: box(title),
    lines,
    meta: box(header.querySelector('.ik-page-header__meta')),
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }
})

/**
 * Whether a line of the title and a box share any area. A line's text box
 * is its font's content area, 1px taller than the 28px line it sits on, so
 * it may touch what ends on the line above by that much.
 */
const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 1.5 && b.top < a.bottom - 1.5

/** The words a title's text breaks into lines at, from the text's own boxes. */
const brokenWord = (page, word) => page.evaluate((word) => {
  const walker = document.createTreeWalker(document.querySelector('.ik-page-header__title'), NodeFilter.SHOW_TEXT)
  let text = walker.nextNode()
  while (text && !text.data.includes(word)) text = walker.nextNode()
  const start = text.data.indexOf(word)
  const range = document.createRange()
  range.setStart(text, start)
  range.setEnd(text, start + word.length)
  const tops = new Set([...range.getClientRects()].map(r => Math.round(r.top)))
  return tops.size > 1
}, word)

const long = 'Chameleon Ultra (front-door badge cloner, hallway shelf, second drawer)'

for (const width of [412, 360]) {
  test(`at ${width}px the corner keeps the actions at the top right as a long name wraps, beside and then under them`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
    await page.evaluate(width => window.show({ width }), width)
    await settled(page, 50)
    const short = await read(page)
    await page.evaluate(([width, title]) => window.show({ width, title }), [width, long])
    await settled(page, 50)
    const wrapped = await read(page)

    assert.ok(wrapped.lines.length >= 3, `the long name wraps: ${wrapped.lines.length} lines`)
    assert.deepEqual(wrapped.actions, short.actions, 'the actions do not move with the name')
    assert.ok(Math.abs(wrapped.actions.right - wrapped.width) < 0.5, 'at the right edge')
    assert.ok(wrapped.actions.top <= 0.5 && wrapped.actions.bottom <= 30, 'on the first line')
    for (const button of wrapped.buttons) assert.ok(button.bottom < wrapped.lines[1].bottom, 'every control above the title\'s second line')
    for (const [index, line] of wrapped.lines.entries()) assert.ok(!overlap(line, wrapped.actions), `title line ${index + 1} clear of the actions`)
    assert.ok(wrapped.lines[0].right <= wrapped.actions.left - 15.5, 'the first line stops 16px before them')
    assert.ok(wrapped.lines.slice(1).some(line => line.right > wrapped.actions.left), 'later lines run on under them')
    assert.ok(!overlap(wrapped.eyebrow, wrapped.actions), 'the eyebrow clear of them')
    assert.ok(wrapped.meta.top > wrapped.title.bottom, 'the status line under the title')
    assert.equal(wrapped.overflow, false, 'nothing past the screen')
    await page.close()
  })
}

test('without the corner (auto, the default) the copy keeps to its column: the name never runs under the actions', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
  await page.evaluate(title => window.show({ title }), long)
  await settled(page, 50)
  const corner = await read(page)
  await page.evaluate(title => window.show({ title, placement: 'auto' }), long)
  await settled(page, 50)
  const auto = await read(page)
  const beside = auto.actions.top < auto.title.top
  if (beside) for (const line of auto.lines) assert.ok(line.right <= auto.actions.left - 15.5, 'beside the actions, a column')
  else assert.ok(auto.actions.top > auto.meta.bottom, 'or dropped under the copy')
  assert.ok(auto.lines.length > corner.lines.length, `more lines than in the corner: ${auto.lines.length} vs ${corner.lines.length}`)
  await page.close()
})

test('in the corner a word that does not fit beside the actions moves under them whole; one longer than the line still breaks', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
  await page.evaluate(() => window.show({ width: 360, title: 'Deviceinator Chameleon', connected: true }))
  await settled(page, 100)
  assert.equal(await brokenWord(page, 'Deviceinator'), false, '"Deviceinator" is not split')
  const name = await read(page)
  assert.ok(name.lines[0].top >= name.actions.bottom - 12, `it went under the actions, whole: ${JSON.stringify(name.lines)}`)
  for (const line of name.lines) assert.ok(!overlap(line, name.actions), `clear of the actions: ${JSON.stringify(name)}`)

  const email = 'front.door.badge.cloner.in.the.hallway@example.com'
  await page.evaluate(([title]) => window.show({ width: 360, title }), [email])
  await settled(page, 50)
  const seen = await read(page)
  assert.ok(seen.lines.length > 1, 'the address wraps')
  for (const line of seen.lines) {
    assert.ok(line.right <= seen.width + 0.5, 'within the header')
    assert.ok(!overlap(line, seen.actions), `clear of the actions: ${JSON.stringify(seen)}`)
  }
  assert.equal(seen.overflow, false, 'nothing past the screen')
  await page.close()
})

test('in the corner the eyebrow beside the actions is cut on one line, short of them', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
  await page.evaluate(() => window.show({ width: 360, eyebrow: 'Chameleon Ultra · front door' }))
  await settled(page, 50)
  const seen = await read(page)
  assert.equal(seen.eyebrow.cut, true, 'cut')
  assert.ok(seen.eyebrow.bottom - seen.eyebrow.top < 14, 'one line')
  assert.ok(seen.eyebrow.right <= seen.actions.left - 15.5, '16px short of the actions')
  await page.close()
})

test('when a control in the corner widens (Connect to Disconnect) the title gives it the room', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
  await page.evaluate(title => window.show({ title }), long)
  await settled(page, 50)
  const before = await read(page)
  await page.evaluate(title => window.show({ title, connected: true }), long)
  await settled(page, 100)
  const after = await read(page)
  assert.ok(after.actions.left < before.actions.left, `wider: ${before.actions.left} → ${after.actions.left}`)
  assert.ok(Math.abs(after.actions.right - after.width) < 0.5, 'still at the right edge')
  assert.equal(after.actions.top, before.actions.top, 'still on the first line')
  for (const line of after.lines) assert.ok(!overlap(line, after.actions), 'clear of the wider actions')
  assert.ok(after.lines.slice(1).some(line => line.right > after.actions.left), 'the name still runs on under them')
  await page.close()
})

test('when a control widens inside the application\'s own component, the title still gives it the room', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
  // Short words, so the first line ends close to the room it has beside the actions.
  const title = 'Chameleon in a box on a red shelf at the end of the hall by the door'
  await page.evaluate(title => window.show({ title, own: true }), title)
  await settled(page, 50)
  const before = await read(page)
  assert.ok(before.lines[0].right > before.actions.left - 16 - 30, `the first line fills its room: ${before.lines[0].right} of ${before.actions.left - 16}`)
  // Only the button's component renders again: the header sees it by its size.
  await page.evaluate(() => window.toggleOwn())
  await settled(page, 100)
  const after = await read(page)
  assert.ok(after.actions.left < before.actions.left - 16, `wider: ${before.actions.left} → ${after.actions.left}`)
  assert.ok(after.lines[0].right <= after.actions.left - 15.5, `the first line stops 16px before the wider actions: ${after.lines[0].right} vs ${after.actions.left}`)
  for (const line of after.lines) assert.ok(!overlap(line, after.actions), 'clear of the wider actions')
  await page.close()
})

test('resizing a corner header across a word longer than the line raises no ResizeObserver loop', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
  const title = 'front.door.badge.cloner.in.the.hallway@example.com'
  await page.evaluate(title => window.show({ title, width: 900 }), title)
  await settled(page, 50)
  // The frame only: the header re-measures from its observer, not from a render.
  for (const width of [360, 900, 360, 900, 360, 900, 360]) {
    await page.evaluate(width => { document.querySelector('#frame').style.width = `${width}px` }, width)
    await settled(page, 50)
  }
  assert.deepEqual(await page.evaluate(() => window.errors), [])
  const seen = await read(page)
  assert.ok(seen.lines.length > 1, 'the address wraps at 360')
  for (const line of seen.lines) assert.ok(line.right <= seen.width + 0.5, 'within the header')
  await page.close()
})

test('in the corner, a lone PageAction (floating on a phone) leaves the title the whole first line', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs', phone)
  await page.evaluate(title => window.show({ title, lone: true, eyebrow: '' }), long)
  await settled(page, 100)
  const seen = await read(page)
  assert.ok(seen.lines[0].right > seen.width - 60, `the first line runs to the edge: ${seen.lines[0].right} of ${seen.width}`)
  await page.close()
})

test('on a desktop the corner holds the actions at the top right as well', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-corner-page.mjs')
  await page.evaluate(title => window.show({ width: 900, title: `${title} ${title}` }), long)
  await settled(page, 50)
  const seen = await read(page)
  assert.ok(Math.abs(seen.actions.right - seen.width) < 0.5, 'at the right edge')
  assert.ok(seen.actions.top <= 0.5, 'on the first line')
  for (const line of seen.lines) assert.ok(!overlap(line, seen.actions), 'clear of the actions')
  assert.ok(seen.lines.length > 1 && seen.lines.slice(1).some(line => line.right > seen.actions.left), 'its second line runs on under them')
  await page.close()
})

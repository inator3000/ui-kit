import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 Card's geometry is its contract: one step from the edge to the title,
// from the title to the first line and from the last line to the edge; the
// content's text and a header action's glyph on the same inset as the title;
// no line under the header. In a list everything is half the step: a row's
// hover underlay half a step from the title, the card's sides and its bottom.
// The step is read from the page, so these hold whatever it is set to.
// Layout, so Chromium.
let page
let STEP
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-card-page.mjs')
  STEP = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ik-card')).getPropertyValue('--ik-card-step')))
})
after(closeBrowser)

async function geometry(id) {
  return page.evaluate((id) => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const card = document.querySelector(`#${id}`)
    const c = rect(card)
    const header = card.querySelector('.ik-card__header')
    const glyph = card.querySelector('.ik-card__actions svg')
    const rows = [...card.querySelectorAll('.ik-card__rows > .ik-row')]
    const empty = card.querySelector('.ik-card__empty')
    return {
      inner: { left: c.left + 1, right: c.right - 1, top: c.top + 1, bottom: c.bottom - 1 },
      title: rect(card.querySelector('.ik-card__title')),
      header: header && { ...rect(header), borderBottom: getComputedStyle(header).borderBottomWidth },
      glyph: rect(glyph),
      text: rect(document.querySelector(`#${id}-text`)),
      textB: rect(document.querySelector(`#${id}-b-text`)),
      rows: rows.map(row => {
        const r = row.getBoundingClientRect()
        const u = getComputedStyle(row, '::before')
        const underlay = { left: r.left + parseFloat(u.left), right: r.right - parseFloat(u.right), top: r.top + parseFloat(u.top), bottom: r.bottom - parseFloat(u.bottom) }
        return { ...rect(row), border: getComputedStyle(row).borderBottomWidth, underlay }
      }),
      rowText: rows.map(row => rect(row.querySelector('.ik-row__content span'))),
      tile: rect(card.querySelector('.ik-row__tile')),
      tiles: [...card.querySelectorAll('.ik-row__tile')].map(rect),
      empty: empty && { ...rect(empty), text: rect(empty.querySelector('.ik-card__empty-text')) },
    }
  }, id)
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)

test('the title, the content and the action glyph share the inset; the step above and below', { skip }, async () => {
  const kv = await geometry('kv')
  near(kv.title.left - kv.inner.left, 20, 'the title on the 20px inset')
  near(kv.text.left, kv.title.left, 'the content starts where the title does')
  // To the half pixel: the actions' overhang is the button's chrome around
  // the glyph, and a pixel off is a glyph off the title's inset.
  const glyphInset = kv.inner.right - kv.glyph.right
  assert.ok(Math.abs(glyphInset - (kv.title.left - kv.inner.left)) <= 0.5, `the glyph as far from the right edge as the title from the left: ${glyphInset} vs ${kv.title.left - kv.inner.left}`)
  near(kv.header.top, kv.inner.top, 'the header starts at the edge')
  near(kv.title.top - kv.inner.top, STEP, 'the step above the title line')
  assert.equal(kv.header.borderBottom, '0px', 'no line under the header')
  near(kv.text.top - kv.title.bottom, STEP, 'the step from the title line to the content')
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

test('a card that is only its header ends with the step it began with', { skip }, async () => {
  const only = await geometry('only')
  near(only.title.top - only.inner.top, STEP, 'the step above the title line')
  near(only.inner.bottom - only.title.bottom, STEP, 'the same step under it')
  near(only.inner.bottom - only.header.bottom, 0, 'the header is the card\'s last child')
})

test('rows sit on the inset with no line between them; the step at the top and the bottom', { skip }, async () => {
  const list = await geometry('list')
  near(list.tile.left, list.title.left, 'a row\'s tile starts where the title does')
  for (const row of list.rows) assert.equal(row.border, '0px', 'no line under a row')
  near(list.rows[0].top - list.header.bottom, 0, 'the first row follows the strip')
  near(list.rows[1].top - list.rows[0].bottom, 0, 'rows touch: the step between their lines is their own padding')
  const [first, last] = [list.rows[0], list.rows.at(-1)]
  near(first.underlay.top - list.title.bottom, STEP / 2, 'the hover underlay half a step under the title line')
  near(first.underlay.left - list.inner.left, STEP / 2, 'half a step in from the left side')
  near(list.inner.right - first.underlay.right, STEP / 2, 'and from the right')
  near(list.inner.bottom - last.underlay.bottom, STEP / 2, 'and from the bottom')
  const tiles = list.tiles
  near(tiles[0].top - list.title.bottom, STEP, 'the step from the title line to the first row\'s tile')
  near(list.inner.bottom - tiles.at(-1).bottom, STEP, 'the step from the last row\'s tile to the edge')
  near(tiles[0].top - first.underlay.top, first.underlay.bottom - tiles[0].bottom, 'a row\'s tile centred in its underlay')
})

test('an empty card\'s add row sits on the inset and ends with the step', { skip }, async () => {
  const empty = await geometry('empty')
  near(empty.empty.text.left - empty.title.left, 23, 'the words after the plus and its gap, the plus on the inset')
  near(empty.empty.left - empty.inner.left, 0, 'the row is the card\'s width')
  near(empty.inner.bottom - empty.empty.bottom, 0, 'the row is the card\'s last child')
  near(empty.empty.text.top - empty.title.bottom, STEP, 'the step from the title line to its words')
  near(empty.empty.bottom - empty.empty.text.bottom, STEP, 'the step under its words')
})

// A dialog among a card's children is not one of its parts: a Modal declared
// inside the card (it renders its <dialog> in place) leaves the gaps at the
// card's ends what they are without it.
test('a dialog among a card\'s children leaves its end gaps as they are without one', { skip }, async () => {
  const gaps = async (id) => {
    const g = await geometry(id)
    const last = g.rows.at(-1)
    const line = last ? last.underlay : g.empty ? g.empty.text : g.text ?? g.title
    const first = g.rows[0] ? g.rows[0].underlay : g.empty ? g.empty.text : g.text ?? g.title
    return { top: first.top - g.inner.top, bottom: g.inner.bottom - line.bottom }
  }
  const one = await gaps('one')
  near(one.bottom, STEP / 2, 'one row: its hover underlay half a step from the bottom')
  const moved = []
  for (const [plain, withDialog] of [
    ['one', 'one-modal'],
    ['empty', 'empty-dialog'],
    ['only', 'only-dialog'],
    ['kv', 'kv-dialog'],
    ['bare', 'bare-dialog'],
    ['rows-bare', 'rows-bare-dialog'],
    ['empty-bare', 'empty-bare-dialog'],
    ['one', 'one-hidden'],
    ['only', 'only-inert'],
    ['empty', 'empty-inert'],
    ['bare', 'bare-inert'],
    ['rows-bare', 'rows-bare-inert'],
    ['empty-bare', 'empty-bare-inert'],
  ]) {
    const [a, b] = [await gaps(plain), await gaps(withDialog)]
    for (const end of ['top', 'bottom']) {
      if (Math.abs(a[end] - b[end]) > 1) moved.push(`${withDialog} ${end}: ${b[end]} (${a[end]} without the dialog)`)
    }
  }
  assert.deepEqual(moved, [], 'every end gap as it is without the dialog')
  const empty = await gaps('empty-dialog')
  near(empty.bottom, STEP, 'an empty card\'s add row: the step under its words')
})

// An element of the app's own beside a part (a card's body of its own
// markup, a footer line) renders: the part beside it is not at the card's
// end and keeps the half step it has beside another part. Only what renders
// nothing (a dialog, a template, a hidden element) is passed over.
test('an element of the app\'s own beside a part keeps it from the card\'s end', { skip }, async () => {
  const STEP_HALF = `${STEP / 2}px`
  const seen = await page.evaluate(() => {
    const pad = (id, part) => {
      const s = getComputedStyle(document.querySelector(`#${id} > .ik-card__${part}`))
      return { top: s.paddingTop, bottom: s.paddingBottom }
    }
    return {
      header: pad('own-header', 'header').bottom,
      rows: pad('own-rows', 'rows').bottom,
      empty: pad('own-empty', 'empty').bottom,
      content: pad('own-lead', 'content').top,
      leadRows: pad('own-lead-rows', 'rows').top,
    }
  })
  assert.deepEqual(seen, { header: STEP_HALF, rows: '0px', empty: STEP_HALF, content: STEP_HALF, leadRows: '0px' })
})

// The ends weigh what they did, two classes, as the child rules: an app's
// override of that weight declared after the kit (a scoped style,
// `.ik-card__rows[data-v-…]`) still wins, with a dialog in the card or
// without; one of a single class still loses to them, so a card with a
// dialog keeps the paddings of its twin without one.
test('an app\'s override of a part\'s padding wins or loses as against the child rules', { skip }, async () => {
  const twins = [['one', 'one-modal'], ['empty', 'empty-dialog'], ['only', 'only-dialog'], ['bare', 'bare-dialog'], ['rows-bare', 'rows-bare-dialog'], ['empty-bare', 'empty-bare-dialog'], ['one', 'one-hidden'], ['only', 'only-inert'], ['empty', 'empty-inert'], ['bare', 'bare-inert'], ['rows-bare', 'rows-bare-inert'], ['empty-bare', 'empty-bare-inert']]
  const paddings = await page.evaluate(({ twins }) => {
    const parts = id => [...document.querySelector(`#${id}`).children].filter(child => child.matches('.ik-card__header, .ik-card__content, .ik-card__rows, .ik-card__empty'))
    const read = id => parts(id).map(part => {
      const s = getComputedStyle(part)
      return `${part.className}: ${s.paddingTop} ${s.paddingBottom}`
    })
    const under = (selector, take) => {
      const style = document.createElement('style')
      style.textContent = ['.ik-card__header', '.ik-card__content', '.ik-card__rows', '.ik-card__empty']
        .map(part => `${part}${selector} { padding-top: 3px; padding-bottom: 3px }`).join('\n')
      document.head.append(style)
      const all = twins.flat()
      for (const id of all) for (const part of parts(id)) part.setAttribute('data-app', '')
      const seen = take()
      for (const id of all) for (const part of parts(id)) part.removeAttribute('data-app')
      style.remove()
      return seen
    }
    return {
      heavier: under('[data-app]', () => twins.flat().flatMap(id => read(id).map(line => `${id} ${line}`))),
      lighter: under('', () => twins.map(([plain, withDialog]) => [withDialog, read(plain), read(withDialog)])),
    }
  }, { twins })
  assert.deepEqual(paddings.heavier.filter(line => !line.endsWith(': 3px 3px')), [], 'an override of two classes on every part')
  for (const [id, plain, withDialog] of paddings.lighter) assert.deepEqual(withDialog, plain, `${id}: an override of one class as on the card without the dialog`)
})

test('a plain empty line sits where the add row does and does not brighten under the pointer', { skip }, async () => {
  const add = await geometry('empty')
  const plain = await geometry('plain')
  near(plain.empty.left - plain.inner.left, 0, 'the row is the card\'s width')
  near(plain.inner.bottom - plain.empty.bottom, 0, 'the row is the card\'s last child')
  near(plain.empty.bottom - plain.empty.text.bottom, STEP, 'the step under its words')
  near(plain.empty.text.left - plain.title.left, 0, 'no plus: the words on the inset, under the title')
  near(plain.empty.height, add.empty.height, 'the same line height as the add row')
  const colour = () => page.evaluate(() => getComputedStyle(document.querySelector('#plain-line')).color)
  const addColour = () => page.evaluate(() => getComputedStyle(document.querySelector('#empty-add')).color)
  await page.mouse.move(5, 5)
  await page.waitForTimeout(200)
  const rest = await colour()
  const addRest = await addColour()
  assert.equal(rest, addRest, 'the same muted words at rest')
  await page.hover('#plain-line')
  await page.waitForTimeout(250)
  assert.equal(await colour(), rest, 'the plain line does not brighten under the pointer')
  await page.hover('#empty-add')
  await page.waitForTimeout(250)
  assert.notEqual(await addColour(), addRest, 'the add row still does')
  await page.mouse.move(5, 5)
})

test('a row\'s actions show under the pointer, stay while one holds focus, and go when neither', { skip }, async () => {
  const opacity = () => page.evaluate(() => getComputedStyle(document.querySelector('#list-row-2 .ik-row__actions')).opacity)
  await page.mouse.move(5, 5)
  await page.waitForTimeout(250)
  assert.equal(await opacity(), '0', 'hidden at rest')
  await page.hover('#list-row-2')
  await page.waitForTimeout(250)
  assert.equal(await opacity(), '1', 'shown under the pointer')
  // A click on the ⋮ opens a menu; the pointer moves into it, off the row.
  await page.click('#list-row-2-menu')
  await page.mouse.move(5, 5)
  await page.waitForTimeout(200)
  assert.equal(await opacity(), '1', 'stays while the trigger holds focus')
  await page.evaluate(() => document.activeElement.blur())
  await page.waitForTimeout(200)
  assert.equal(await opacity(), '0', 'gone once the focus is')
})

// What an icon box holds sits in its middle: a bare <svg>, which fills it,
// and an app's smaller `Icon`; the header's `#icon` and a `CardAction`'s
// glyph. Within half a pixel.
test('a header\'s icon and an action\'s glyph sit in the middle of their boxes, an app\'s Icon as a bare glyph', { skip }, async () => {
  const off = await page.evaluate((ids) => ids.flatMap((id) => ['.ik-card__icon', '.ik-action__icon'].flatMap((boxClass) => {
    const box = document.querySelector(`#${id} ${boxClass}`).getBoundingClientRect()
    const glyph = document.querySelector(`#${id} ${boxClass} svg`).getBoundingClientRect()
    const x = (glyph.left + glyph.right - box.left - box.right) / 2
    const y = (glyph.top + glyph.bottom - box.top - box.bottom) / 2
    return Math.abs(x) > 0.5 || Math.abs(y) > 0.5 ? [`${id} ${boxClass}: (${x.toFixed(2)}, ${y.toFixed(2)}) glyph ${glyph.width}×${glyph.height} in ${box.width}×${box.height}`] : []
  })), ['icon-bare', 'icon-wrapped'])
  assert.deepEqual(off, [], 'every glyph centred in its box')
})

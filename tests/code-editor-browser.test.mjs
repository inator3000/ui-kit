import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// CodeEditor (thinginator3000's dashboard JSON, 2026-11-18): a JSON field
// with its syntax in colour, objects and arrays folded from the gutter,
// Format that keeps the caret where it was, in Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/code-editor-page.mjs')
})
after(closeBrowser)

const PAGE = { version: 1, name: 'Garage', cards: [{ kind: 'query', top_n: 8, hidden: true, field: null }] }

async function load(text, width = 600, language = 'json') {
  await page.evaluate(([text, width, language]) => Object.assign(window.state, { text, width, language, readonly: false }), [text, width, language])
  await until(page, (text) => document.querySelector('.cm-content').textContent.replace(/\s/g, '') === text.replace(/\s/g, ''), true, { arg: text })
}

/** The middle of the gutter's fold marker on the line that opens `key` (`"key"`, or `key:` in YAML), once drawn. */
const markerOf = (on, key = 'cards') => on.waitForFunction((key) => {
  const lines = [...document.querySelectorAll('.cm-line')]
  const at = lines.findIndex(line => line.textContent.includes(`"${key}"`) || line.textContent.trimStart().startsWith(`${key}:`))
  if (at < 0) return null
  const top = lines[at].getBoundingClientRect().top
  const mark = [...document.querySelectorAll('.cm-foldGutter .cm-gutterElement')]
    .find(element => Math.abs(element.getBoundingClientRect().top - top) < 2 && element.textContent.trim())
  if (!mark) return null
  const { left, top: y, width, height } = mark.getBoundingClientRect()
  return { x: left + width / 2, y: y + height / 2 }
}, key).then(handle => handle.jsonValue())

/** The middle of the `nth` folded block's "…". */
const placeholderAt = async (on, nth = 0) => {
  const box = await on.locator('.cm-foldPlaceholder').nth(nth).boundingBox()
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

const text = () => page.evaluate(() => window.state.text)
const caret = () => page.evaluate(() => {
  const selection = getSelection()
  // The caret as an offset in the document: the text of the lines before it.
  const range = document.createRange()
  range.setStart(document.querySelector('.cm-content'), 0)
  range.setEnd(selection.focusNode, selection.focusOffset)
  return [...range.cloneContents().querySelectorAll('.cm-line')].map(line => line.textContent).join('\n').length
})

/** The colour the text `token` is drawn in, the first place it shows. */
const colour = (token) => page.evaluate((token) => {
  const walker = document.createTreeWalker(document.querySelector('.cm-content'), NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent.includes(token)) return getComputedStyle(node.parentElement).color
  }
  return null
}, token)

test('a key, a string, a number and a literal are each drawn in a colour of their own', { skip }, async () => {
  await load(`${JSON.stringify(PAGE, null, 2)}\n`)
  const colours = await Promise.all(['"name"', '"Garage"', '8', 'true'].map(colour))
  assert.ok(colours.every(Boolean), JSON.stringify(colours))
  assert.equal(new Set(colours).size, 4, JSON.stringify(colours))
  const plain = await page.evaluate(() => getComputedStyle(document.querySelector('.cm-content')).color)
  assert.ok(!colours.includes(plain), `${plain} in ${JSON.stringify(colours)}`)
})

test('a block folds from the gutter and opens again; the text stays whole', { skip }, async () => {
  const full = `${JSON.stringify(PAGE, null, 2)}\n`
  await load(full)
  const shown = () => page.evaluate(() => document.querySelector('.cm-content').textContent)
  assert.ok((await shown()).includes('"top_n"'))
  const marker = await markerOf(page)
  await page.mouse.click(marker.x, marker.y)
  await until(page, () => !!document.querySelector('.cm-foldPlaceholder'), true)
  assert.ok(!(await shown()).includes('"top_n"'), 'the folded card still shows')
  assert.ok((await shown()).includes('"name"'), 'what is outside the block shows')
  assert.equal(await text(), full)
  await page.click('.cm-foldPlaceholder')
  await until(page, () => document.querySelector('.cm-content').textContent.includes('"top_n"'), true)
  // Fold all, from the application, then open all.
  await page.evaluate(() => window.editor().foldAll())
  await until(page, () => !document.querySelector('.cm-content').textContent.includes('"top_n"'), true)
  await page.evaluate(() => window.editor().unfoldAll())
  await until(page, () => document.querySelector('.cm-content').textContent.includes('"top_n"'), true)
})

/**
 * The field scrolled so the line of `key` is drawn 60px below its top, as
 * far as the text lets it; lines out of view are not drawn, and their
 * heights are guessed until they are.
 */
async function scrollTo(on, key) {
  assert.equal(await until(on, (key) => {
    const scroller = document.querySelector('.cm-scroller')
    const line = [...document.querySelectorAll('.cm-line')].find(line => line.textContent.includes(`"${key}"`))
    if (!line) {
      const number = window.state.text.split('\n').findIndex(line => line.includes(`"${key}"`))
      scroller.scrollTop = number * document.querySelector('.cm-line').offsetHeight - 60
      return false
    }
    const off = line.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 60
    const end = off > 0 ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1 : scroller.scrollTop === 0
    if (Math.abs(off) < 2 || end) return true
    scroller.scrollTop += off
    return false
  }, true, { arg: key }), true, `the line of "${key}" in view`)
}

// A press on the "…" of a folded block, the field not focused yet, focuses
// it, and CodeMirror draws the line pressed afresh; held a moment, as a
// finger's tap is, it was let go over the new "…" and the block stayed shut.
// Each round starts afresh: a field just loaded, not focused, one block
// folded from the gutter.
async function heldPressesOpen(on, rounds, press, { full = `${JSON.stringify(PAGE, null, 2)}\n`, key = 'cards' } = {}) {
  const shut = []
  for (let round = 0; round < rounds; round++) {
    const fresh = `${full}${' '.repeat(round % 2)}`
    await on.evaluate((text) => { document.activeElement?.blur(); Object.assign(window.state, { text, readonly: false }) }, fresh)
    await until(on, (text) => window.state.text === text && !document.querySelector('.cm-foldPlaceholder'), true, { arg: fresh })
    await scrollTo(on, key)
    const marker = await markerOf(on, key)
    await on.mouse.click(marker.x, marker.y)
    await until(on, () => !!document.querySelector('.cm-foldPlaceholder'), true)
    await scrollTo(on, key)
    assert.equal(await on.evaluate(() => document.activeElement === document.querySelector('.cm-content')), false)
    await press(await placeholderAt(on))
    await settled(on, 150)
    if (await on.evaluate(() => !!document.querySelector('.cm-foldPlaceholder'))) shut.push(round)
    assert.equal(await on.evaluate(() => window.state.text), fresh, 'opening changes no text')
  }
  assert.deepEqual(shut, [], 'rounds whose block stayed folded')
}

test('a held press on a folded block\'s "…" opens it, the field not focused before', { skip }, async () => {
  await heldPressesOpen(page, 10, async ({ x, y }) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await settled(page, 80)
    await page.mouse.up()
  })
})

test('a press on one folded block\'s "…" let go on another\'s opens neither', { skip }, async () => {
  const two = `${JSON.stringify({ a: { x: 1 }, b: { y: 2 } }, null, 2)}\n`
  await page.evaluate((text) => { document.activeElement?.blur(); Object.assign(window.state, { text, readonly: false }) }, two)
  await until(page, (text) => window.state.text === text && !document.querySelector('.cm-foldPlaceholder'), true, { arg: two })
  for (const key of ['a', 'b']) {
    const marker = await markerOf(page, key)
    await page.mouse.click(marker.x, marker.y)
  }
  await until(page, () => document.querySelectorAll('.cm-foldPlaceholder').length, 2)
  const [from, to] = [await placeholderAt(page, 0), await placeholderAt(page, 1)]
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await settled(page, 80)
  await page.mouse.move(to.x, to.y)
  await page.mouse.up()
  await settled(page, 150)
  assert.equal(await page.evaluate(() => document.querySelectorAll('.cm-foldPlaceholder').length), 2)
})

test('on a touch screen at 390 a held tap on the "…" opens the block, the field not focused before', { skip }, async () => {
  const phone = await openPage('../fixtures/code-editor-page.mjs', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  await phone.evaluate(() => { window.state.width = 370 })
  const cdp = await phone.context().newCDPSession(phone)
  await heldPressesOpen(phone, 10, async ({ x, y }) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await settled(phone, 80)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  })
  await cdp.detach()
  await phone.close()
})

// A press on the "…" of a block further down the text, the field scrolled
// down to it, while the text moves under the pointer: in thinginator3000 at
// 390 the field went back to its top during about one press in five, the
// press was let go over another line, and the block stayed shut. (A touch
// is let go on what it went down on, while that is still drawn.)
test('a held press on the "…" opens its block though the text moves under the pointer, at 390', { skip }, async () => {
  const narrow = await openPage('../fixtures/code-editor-page.mjs', { viewport: { width: 390, height: 844 } })
  await narrow.evaluate(() => { window.state.width = 370 })
  const long = Object.fromEntries(Array.from({ length: 14 }, (_, n) => [`page${n}`, { name: `Page ${n}`, place: `place:${n}`, cards: [n] }]))
  await heldPressesOpen(narrow, 20, async ({ x, y }) => {
    await narrow.mouse.move(x, y)
    await narrow.mouse.down()
    await narrow.evaluate(() => { document.querySelector('.cm-scroller').scrollTop = 0 })
    await settled(narrow, 80)
    await narrow.mouse.up()
  }, { full: `${JSON.stringify(long, null, 2)}\n`, key: 'page9' })
  await narrow.close()
})

// A field shown in a dialog that grows in (the Modal from half its size):
// CodeMirror reads its scale when it measures, and a transform that changes
// tells it nothing. Drawn half-way through the growth, the field went on
// placing presses as at that scale once the dialog stood still, and a press
// on a block's fold arrow folded another line, or none (thinginator3000's
// Edit all pages as JSON, about one opening in three on a busy machine).
test('in a box that grows in after the field is drawn, a press on a fold arrow folds its own block', { skip }, async () => {
  const grown = await openPage('../fixtures/code-editor-page.mjs')
  const long = Object.fromEntries(Array.from({ length: 4 }, (_, n) => [`page${n}`, { name: `Page ${n}` }]))
  const full = `${JSON.stringify(long, null, 2)}\n`
  await grown.evaluate(() => { window.state.zoom = 'scale(.5)' })
  await grown.evaluate((text) => { window.state.text = text }, full)
  await until(grown, () => !!document.querySelector('.cm-foldGutter .cm-gutterElement'), true)
  await settled(grown, 100)
  await grown.evaluate(() => Object.assign(window.state, { zoomIn: 'transform 120ms ease', zoom: 'none' }))
  await until(grown, () => getComputedStyle(document.querySelector('#app > div')).transform, 'none')
  await until(grown, () => document.getAnimations().length, 0)
  await settled(grown, 100)
  const shown = () => grown.evaluate(() => document.querySelector('.cm-content').textContent)
  assert.ok((await shown()).includes('"Page 2"'))
  // Where the arrow beside the line that opens page2 is drawn: on that line.
  const arrow = await grown.evaluate(() => {
    const line = [...document.querySelectorAll('.cm-line')].find(one => one.textContent.includes('"page2"'))
    const gutter = document.querySelector('.cm-foldGutter').getBoundingClientRect()
    const { top, height } = line.getBoundingClientRect()
    return { x: gutter.left + gutter.width / 2, y: top + height / 2 }
  })
  await grown.mouse.click(arrow.x, arrow.y)
  await settled(grown, 100)
  const after = await shown()
  assert.ok(!after.includes('"Page 2"'), 'the block of page2 still shows')
  assert.ok(after.includes('"Page 1"') && after.includes('"Page 3"'), 'another block folded')
  await grown.close()
})

test('Format lays the JSON out, keeps the caret in the value it was in, and is one step of Undo', { skip }, async () => {
  const compact = JSON.stringify(PAGE)
  await load(compact)
  // The caret after "Gar" of "Garage".
  const at = compact.indexOf('Garage') + 3
  await page.evaluate((at) => {
    const node = document.querySelector('.cm-line').firstChild
    window.editor().focus()
    // One line, one text run per token: find the run and the offset in it.
    const walker = document.createTreeWalker(document.querySelector('.cm-line'), NodeFilter.SHOW_TEXT)
    let left = at
    for (let run = walker.nextNode(); run; run = walker.nextNode()) {
      if (left <= run.textContent.length) { getSelection().collapse(run, left); return }
      left -= run.textContent.length
    }
    getSelection().collapse(node, 0)
  }, at)
  await settled(page, 50)
  assert.equal(await caret(), at)
  assert.equal(await page.evaluate(() => window.editor().format()), true)
  const formatted = `${JSON.stringify(PAGE, null, 2)}\n`
  assert.equal(await until(page, () => window.state.text, formatted), formatted)
  await settled(page, 50)
  assert.equal(await caret(), formatted.indexOf('Garage') + 3)
  await page.keyboard.press('Control+z')
  assert.equal(await until(page, () => window.state.text, compact), compact)
})

test('Format leaves text that is not JSON, or that laying out would change, as it is', { skip }, async () => {
  for (const given of [
    '{ "name": "Garage", }',
    // A key twice: the last one would stay.
    '{"a": 1, "a": 2}',
    // Past 2^53: 12345678901234567000.
    '{"id": 12345678901234567890}',
    '{"n": 1.50}',
    '{"s": "A\\/"}',
  ]) {
    await load(given)
    assert.equal(await page.evaluate(() => window.editor().format()), false, given)
    assert.equal(await text(), given)
  }
})

test('typing goes to v-model; a new text from outside replaces what is there', { skip }, async () => {
  await load('{}')
  await page.evaluate(() => window.editor().focus())
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type('"a": 1')
  assert.equal(await until(page, () => window.state.text, '{"a": 1}'), '{"a": 1}')
  await page.evaluate(() => { window.state.text = '[2]' })
  await until(page, () => document.querySelector('.cm-content').textContent, '[2]')
  // Undo goes no further back than the new text: not to what it replaced,
  // nor to the typing before.
  await page.evaluate(() => window.editor().focus())
  await page.keyboard.press('Control+z')
  await settled(page, 50)
  assert.equal(await text(), '[2]')
})

test('a new label names the field', { skip }, async () => {
  await load('[]')
  await page.evaluate(() => { window.state.label = 'All pages as JSON' })
  assert.equal(await until(page, () => document.querySelector('.cm-content').getAttribute('aria-label'), 'All pages as JSON'), 'All pages as JSON')
  await page.evaluate(() => { window.state.label = 'Page as JSON' })
})

test('read-only takes no typing', { skip }, async () => {
  await load('[1]')
  await page.evaluate(() => { window.state.readonly = true })
  await settled(page, 0)
  await page.click('.cm-content')
  await page.keyboard.type('xyz')
  await settled(page, 50)
  assert.equal(await text(), '[1]')
})

test('a long line in a narrow box scrolls inside the field, not the page', { skip }, async () => {
  await load(JSON.stringify({ query: 'list:"Tools" '.repeat(40) }), 300)
  const widths = await page.evaluate(() => {
    const scroller = document.querySelector('.cm-scroller')
    return {
      page: document.documentElement.scrollWidth,
      window: innerWidth,
      editor: document.querySelector('.cm-editor').getBoundingClientRect().width,
      inside: scroller.scrollWidth > scroller.clientWidth,
    }
  })
  assert.ok(widths.page <= widths.window, JSON.stringify(widths))
  assert.ok(widths.editor <= 300, JSON.stringify(widths))
  assert.ok(widths.inside, JSON.stringify(widths))
})

const YAML = `# The garage
name: Garage
cards:
  - kind: query
    title: '1.10'
    top_n: 8
    hidden: true
    field: null
    reply: no
    build: 2.50
`

test('YAML: a key, a string, a number, a literal and a comment are each drawn in a colour of their own', { skip }, async () => {
  await load(YAML, 600, 'yaml')
  const colours = await Promise.all(['name', 'Garage', '8', 'true', '# The garage'].map(colour))
  assert.ok(colours.every(Boolean), JSON.stringify(colours))
  assert.equal(new Set(colours).size, 5, JSON.stringify(colours))
  // Drawn as it reads: `no` and '1.10' are text, as "Garage" is; null a literal, as true.
  assert.equal(await colour('no'), colours[1])
  assert.equal(await colour("'1.10'"), colours[1])
  assert.equal(await colour('2.50'), colours[1])
  assert.equal(await colour('null'), colours[3])
})

test('YAML: a block folds from the gutter by its indentation and opens again; the text stays whole', { skip }, async () => {
  await load(YAML, 600, 'yaml')
  const shown = () => page.evaluate(() => document.querySelector('.cm-content').textContent)
  const marker = await markerOf(page)
  await page.mouse.click(marker.x, marker.y)
  await until(page, () => !!document.querySelector('.cm-foldPlaceholder'), true)
  assert.ok(!(await shown()).includes('top_n'), 'the folded list still shows')
  assert.ok((await shown()).includes('cards:'), 'the key stays')
  assert.ok((await shown()).includes('name: Garage'), 'what is outside the block shows')
  assert.equal(await text(), YAML)
  await page.click('.cm-foldPlaceholder')
  await until(page, () => !document.querySelector('.cm-foldPlaceholder'), true)
  assert.ok((await shown()).includes('top_n'))
})

test('YAML: Format writes the data out anew as one step of Undo, and leaves text with a comment or that does not read as it is', { skip }, async () => {
  const loose = 'name:    Garage\ncards: [ {kind: query, top_n: 8} ]\n'
  await load(loose, 600, 'yaml')
  await page.evaluate(() => window.editor().focus())
  assert.equal(await page.evaluate(() => window.editor().format()), true)
  const formatted = 'name: Garage\ncards:\n  - kind: query\n    top_n: 8\n'
  assert.equal(await until(page, () => window.state.text, formatted), formatted)
  await page.keyboard.press('Control+z')
  assert.equal(await until(page, () => window.state.text, loose), loose)
  for (const given of [YAML, 'name: Garage # the garage\n', 'cards: [\n']) {
    await load(given, 600, 'yaml')
    assert.equal(await page.evaluate(() => window.editor().format()), false, given)
    assert.equal(await text(), given)
  }
  // A '#' inside a string is no comment.
  await load("title: 'A #1'\n", 600, 'yaml')
  assert.equal(await page.evaluate(() => window.editor().format()), true)
})

test('the language changes with its prop, the text staying', { skip }, async () => {
  await load('{"name": "Garage"}', 600, 'json')
  const key = await colour('"name"')
  await load('name: Garage\n', 600, 'json')
  assert.notEqual(await colour('name'), key, 'read as JSON, name is no key')
  await page.evaluate(() => { window.state.language = 'yaml' })
  const drawn = () => {
    const walker = document.createTreeWalker(document.querySelector('.cm-content'), NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent.includes('name')) return getComputedStyle(node.parentElement).color
    }
    return null
  }
  assert.equal(await until(page, drawn, key), key)
  assert.equal(await text(), 'name: Garage\n')
  assert.equal(await page.evaluate(() => window.editor().format()), true)
  await page.evaluate(() => { window.state.language = 'json' })
})

import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The global search with a source that suggests (`suggest`), one that answers
// the empty text (`empty`) and pages kept to their scope while the field is
// empty (`navSearchSource` `empty: 'scope'`, `words`): the empty field opens
// on saved searches with the language's chips and no pages, a page is still
// found by name, suggestions go into the field without opening anything, a
// typed word is never taken away by one, and a query with operators still
// asks every source.
let page
before(async () => {
  if (skip) return
  page = await openRoutedPage('../fixtures/global-search-hints-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const dialog = () => page.locator('dialog.ik-gsearch[open]')
const field = () => page.locator('.ik-gsearch__input')
const headings = () => page.locator('.ik-gsearch__heading > span:first-child').allTextContents()
const groupTitles = (label) => page.locator('.ik-gsearch__group').filter({ has: page.locator('.ik-gsearch__heading', { hasText: label }) })
  .locator('.ik-gsearch__row .ik-gsearch__title').allTextContents()
const caret = () => page.evaluate(() => document.querySelector('.ik-gsearch__input').selectionStart)
const focusedInField = () => page.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input'))

async function open() {
  // An empty spot of the page, whatever the width.
  await page.locator('body').click({ position: { x: Math.min(900, page.viewportSize().width - 40), y: 600 } })
  await page.keyboard.press('/')
  await dialog().waitFor()
  await page.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
}
async function settled(text) {
  await page.waitForFunction(t => document.querySelector('.ik-gsearch__input')?.value === t
    && document.querySelector('.ik-gsearch__results')?.getAttribute('aria-busy') === 'false', text)
  await page.waitForTimeout(60)
}

beforeEach(async () => {
  if (skip) return
  await page.evaluate(() => { window.calls.length = 0; window.savedCalls.length = 0; localStorage.clear() })
  if (await dialog().count()) {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('dialog.ik-gsearch[open]'))
  }
  await page.evaluate(() => { location.hash = '#/start' })
})

test('the empty field in All shows the saved searches and the chips, no pages; the Pages scope lists them', { skip }, async () => {
  await open()
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__heading'))
  assert.deepEqual(await headings(), ['Saved searches'])
  assert.deepEqual(await page.locator('.ik-gsearch__hint').allTextContents(), ['class:', 'tag:', 'status:'])
  assert.deepEqual(await page.evaluate(() => window.calls), [], 'the empty text asks the remote search nothing')

  await page.locator('.ik-gsearch__scope', { hasText: 'Pages' }).click()
  await page.waitForFunction(() => [...document.querySelectorAll('.ik-gsearch__heading')].some(one => one.textContent.includes('Pages')))
  assert.deepEqual(await groupTitles('Pages'), ['Dashboard', 'Things', 'Lists', 'Settings'])
  assert.equal(await page.locator('.ik-gsearch__hint').count(), 0, 'the Things language has nothing to say about pages')
})

// The hint chips' row is a sideways scroller like the scope chips': with more
// rows than a short panel holds it must keep its height, or it cuts its chips.
test('the hint chips stay whole when the results overflow a short panel', { skip }, async () => {
  const before = page.viewportSize()
  await open()
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__hint'))
  await page.setViewportSize({ width: 1280, height: 300 })
  try {
    await page.waitForFunction(() => document.querySelector('.ik-gsearch__panel').getBoundingClientRect().height < 300)
    const sizes = await page.evaluate(() => {
      const results = document.querySelector('.ik-gsearch__results')
      const row = document.querySelector('.ik-gsearch__hints')
      const box = row.getBoundingClientRect()
      return {
        overflowing: results.scrollHeight > results.clientHeight,
        cut: row.scrollHeight - row.clientHeight,
        outside: [...row.querySelectorAll('.ik-gsearch__hint')]
          .map(chip => chip.getBoundingClientRect())
          .filter(chip => chip.top < box.top || chip.bottom > box.top + row.clientHeight).length,
      }
    })
    assert.ok(sizes.overflowing, 'the results overflow the panel (else this proves nothing)')
    assert.equal(sizes.cut, 0, 'the hint row is as tall as its chips')
    assert.equal(sizes.outside, 0, 'no hint chip reaches past its row')
  } finally {
    await page.setViewportSize(before)
  }
})

test('a page is found by its name', { skip }, async () => {
  await open()
  await page.keyboard.type('set')
  await settled('set')
  assert.deepEqual(await groupTitles('Pages'), ['Settings'])
})

test('a key prefix suggests the key; Tab takes it into the field and opens nothing', { skip }, async () => {
  await open()
  await page.keyboard.type('cla')
  await settled('cla')
  assert.equal((await headings())[0], 'Suggestions')
  assert.deepEqual(await groupTitles('Suggestions'), ['class:'])
  await page.keyboard.press('Tab')
  assert.equal(await field().inputValue(), 'class:')
  assert.equal(await caret(), 6)
  assert.ok(await focusedInField(), 'the focus stays in the field')
  assert.equal(await dialog().count(), 1)
  assert.equal(await page.evaluate(() => window.route()), '/start')
})

test('with completions and scope chips, Tab completes and leaves the scope as it was', { skip }, async () => {
  const scoped = await openRoutedPage('../fixtures/global-search-hints-page.mjs', '/?scopes=2')
  try {
    await scoped.evaluate(() => window.ready)
    await scoped.locator('body').click({ position: { x: 900, y: 600 } })
    await scoped.keyboard.press('/')
    await scoped.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
    const checked = () => scoped.locator('.ik-gsearch__scope[aria-checked="true"]').textContent()
    assert.equal(await checked(), 'All')
    await scoped.keyboard.type('cla')
    await scoped.waitForFunction(() => document.querySelector('.ik-gsearch__row--hint'))
    await scoped.keyboard.press('Tab')
    assert.equal(await scoped.locator('.ik-gsearch__input').inputValue(), 'class:')
    assert.equal(await checked(), 'All', 'the scope is the one before Tab')
    assert.equal(await scoped.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input')), true)
  } finally {
    await scoped.close()
  }
})

test('from the keyboard alone: Tab takes a scope and says so, → past the text reaches the chips, Enter takes one', { skip }, async () => {
  const scoped = await openRoutedPage('../fixtures/global-search-hints-page.mjs', '/?scopes=2')
  try {
    await scoped.evaluate(() => window.ready)
    await scoped.locator('body').click({ position: { x: 900, y: 600 } })
    await scoped.keyboard.press('/')
    await scoped.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
    await scoped.waitForFunction(() => document.querySelector('.ik-gsearch__hint'))
    const focused = () => scoped.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input') ? 'field' : document.activeElement?.textContent)
    await scoped.keyboard.press('Tab')
    assert.equal(await scoped.locator('.ik-gsearch__scope[aria-checked="true"]').textContent(), 'Things')
    assert.equal(await scoped.getByRole('status').filter({ hasText: 'Search in' }).textContent(), 'Search in: Things', 'a screen reader hears the scope')
    await scoped.keyboard.press('ArrowRight')
    assert.equal(await focused(), 'class:', '→ past the text is the first chip')
    await scoped.keyboard.press('ArrowRight')
    assert.equal(await focused(), 'tag:')
    await scoped.keyboard.press('ArrowLeft')
    await scoped.keyboard.press('ArrowLeft')
    assert.equal(await focused(), 'field', '← from the first chip is the field')
    await scoped.keyboard.press('ArrowRight')
    await scoped.keyboard.press('Escape')
    assert.equal(await focused(), 'field', 'Escape on a chip is the field')
    assert.equal(await scoped.locator('dialog.ik-gsearch[open]').count(), 1, 'and the search stays open')
    await scoped.keyboard.press('ArrowRight')
    await scoped.keyboard.press('ArrowRight')
    await scoped.keyboard.press('Enter')
    assert.equal(await scoped.locator('.ik-gsearch__input').inputValue(), 'tag:')
    assert.equal(await focused(), 'field')
  } finally {
    await scoped.close()
  }
})

test('a scope taken by a click or the arrows clears what Tab said, so the next Tab to the same scope is said again', { skip }, async () => {
  const scoped = await openRoutedPage('../fixtures/global-search-hints-page.mjs', '/?scopes=2')
  try {
    await scoped.evaluate(() => window.ready)
    await scoped.locator('body').click({ position: { x: 900, y: 600 } })
    await scoped.keyboard.press('/')
    await scoped.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
    const said = () => scoped.locator('.ik-gsearch__announce').textContent()
    await scoped.keyboard.press('Tab')
    assert.equal(await said(), 'Search in: Things')
    await scoped.locator('.ik-gsearch__scope', { hasText: 'All' }).click()
    assert.equal(await said(), '', 'a click clears it')
    await scoped.keyboard.press('Tab')
    assert.equal(await said(), 'Search in: Things')
    await scoped.locator('.ik-gsearch__scope[aria-checked="true"]').focus()
    await scoped.keyboard.press('ArrowLeft')
    assert.equal(await said(), '', 'an arrow on a chip clears it')
  } finally {
    await scoped.close()
  }
})

test('after class: its values are suggested; the arrows choose one and Enter puts it in the field', { skip }, async () => {
  await open()
  await page.keyboard.type('hulk class:')
  await settled('hulk class:')
  assert.deepEqual(await groupTitles('Suggestions'), ['server', 'disk', 'network_switch'])
  // A result (hulk) is there: nothing chosen yet, Enter would open it, not a value.
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'hulk')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'disk')
  await page.keyboard.press('Enter')
  assert.equal(await field().inputValue(), 'hulk class:disk ')
  assert.equal(await caret(), 'hulk class:disk '.length)
  assert.ok(await focusedInField())
  assert.equal(await dialog().count(), 1, 'taking a value opens nothing')
  assert.equal(await page.evaluate(() => window.route()), '/start')
})

test('a value completes the word at the caret, the rest of the text kept', { skip }, async () => {
  await open()
  await page.keyboard.type('class:se hulk')
  for (let i = 0; i < ' hulk'.length; i += 1) await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__row--hint'))
  assert.deepEqual(await groupTitles('Suggestions'), ['server'])
  await page.keyboard.press('Tab')
  assert.equal(await field().inputValue(), 'class:server  hulk')
  assert.equal(await caret(), 'class:server '.length)
})

test('a chip goes into the field and its values follow', { skip }, async () => {
  await open()
  await page.locator('.ik-gsearch__hint', { hasText: 'class:' }).click()
  assert.equal(await field().inputValue(), 'class:')
  assert.ok(await focusedInField())
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__row--hint'))
  assert.deepEqual(await groupTitles('Suggestions'), ['server', 'disk', 'network_switch'])
  assert.equal(await page.locator('.ik-gsearch__hint').count(), 0, 'the chips are for the empty field')
})

test('a typed word keeps Enter: it opens the first result, not the key it begins', { skip }, async () => {
  await open()
  await page.keyboard.type('st')
  await settled('st')
  assert.deepEqual(await groupTitles('Suggestions'), ['status:'])
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !document.querySelector('dialog.ik-gsearch[open]'))
  assert.equal(await page.evaluate(() => window.route()), '/things/stand')
})

test('a query with operators in All still asks every source; the pages match its free words', { skip }, async () => {
  await open()
  await page.keyboard.type('class:server list')
  await settled('class:server list')
  assert.deepEqual(await page.evaluate(() => window.calls.map(one => one.text)), ['class:server list'], 'the remote search gets the whole text')
  assert.deepEqual(await groupTitles('Pages'), ['Lists'])
  await page.keyboard.press('Escape')
  await page.keyboard.type('class:server')
  await settled('class:server')
  assert.ok(!(await headings()).includes('Pages'), 'no free words: no page')
})

test("while suggestions show, a group with nothing but a notice is left out; without them its notice shows", { skip }, async () => {
  await open()
  await page.keyboard.type('class:')
  await settled('class:')
  assert.deepEqual(await headings(), ['Suggestions'])
  assert.equal(await page.locator('.ik-gsearch__note').count(), 0)
  await page.keyboard.press('Escape')
  await page.keyboard.type('zz:')
  await settled('zz:')
  assert.deepEqual(await headings(), ['Things'])
  assert.equal(await page.locator('.ik-gsearch__note').first().textContent(), 'Read as plain text')
})

// The painted field: what the overlay shows, piece by piece, with each piece's class and colour.
const painted = () => page.locator('[data-testid="gsearch-paint"] .ik-gsearch__paint-line > span').evaluateAll(spans =>
  spans.map(span => ({ text: span.textContent, className: span.className, color: getComputedStyle(span).color })))

test('a source\'s highlight colours the field: class:server as key, colon and value; plain words stay plain', { skip }, async () => {
  await open()
  await page.keyboard.type('class:server')
  await settled('class:server')
  const pieces = await painted()
  assert.deepEqual(pieces.map(one => [one.text, one.className]), [['class', 'tok-key'], [':', 'tok-op'], ['server', 'tok-value']])
  assert.equal(new Set(pieces.map(one => one.color)).size, 3, 'key, colon and value in their own colours')
  assert.equal(await field().evaluate(el => getComputedStyle(el).color), 'rgba(0, 0, 0, 0)', 'the input\'s own text is transparent')

  await page.keyboard.press('Escape')
  await page.keyboard.type('hulk stand')
  await settled('hulk stand')
  assert.deepEqual(await painted(), [{ text: 'hulk stand', className: '', color: (await painted())[0].color }], 'plain text: one uncoloured piece')
})

test('the painted text sits where the input draws it: typing in the middle, the caret and the glyphs agree', { skip }, async () => {
  await open()
  await page.keyboard.type('class:server')
  for (let i = 0; i < 'server'.length; i += 1) await page.keyboard.press('ArrowLeft')
  await page.keyboard.type('x')
  await settled('class:xserver')
  const geometry = await page.evaluate(() => {
    const input = document.querySelector('.ik-gsearch__input')
    const line = document.querySelector('.ik-gsearch__paint-line')
    // The overlay's width of the text before the caret, and the input's, measured with its own font.
    const range = document.createRange()
    let left = 0
    let count = input.selectionStart
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    range.setStart(line, 0)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (count <= node.length) { range.setEnd(node, count); break }
      count -= node.length
    }
    left = range.getBoundingClientRect().right - line.getBoundingClientRect().left
    const canvas = document.createElement('canvas').getContext('2d')
    const style = getComputedStyle(input)
    canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    return {
      value: input.value,
      caret: input.selectionStart,
      paint: line.textContent,
      overlay: left,
      input: canvas.measureText(input.value.slice(0, input.selectionStart)).width,
      start: line.getBoundingClientRect().left - input.getBoundingClientRect().left,
    }
  })
  assert.equal(geometry.value, 'class:xserver')
  assert.equal(geometry.caret, 7)
  assert.equal(geometry.paint, geometry.value)
  assert.ok(Math.abs(geometry.start) <= 0.5, `the painted line starts ${geometry.start}px off the input`)
  assert.ok(Math.abs(geometry.overlay - geometry.input) <= 1, `before the caret: painted ${geometry.overlay}px, input ${geometry.input}px`)
})

test('a long text scrolls the painted copy with the input', { skip }, async () => {
  await open()
  await field().fill(`class:${'a'.repeat(150)}`)
  await page.keyboard.press('End')
  await page.waitForTimeout(100)
  const [scroll, shift] = await page.evaluate(() => [
    document.querySelector('.ik-gsearch__input').scrollLeft,
    new DOMMatrix(getComputedStyle(document.querySelector('.ik-gsearch__paint-line')).transform).m41,
  ])
  assert.ok(scroll > 100, `the input scrolled ${scroll}px`)
  assert.ok(Math.abs(shift + scroll) <= 0.5, `painted line moved ${shift}px for an input scrolled ${scroll}px`)
  await page.keyboard.press('Home')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.ik-gsearch__paint-line')).transform).m41), 0)
})

test('what an IME is composing is painted as it is composed', { skip }, async () => {
  await open()
  await page.keyboard.type('class:')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.imeSetComposition', { text: 'サ', selectionStart: 1, selectionEnd: 1 })
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__paint-line')?.textContent === 'class:サ')
  await cdp.send('Input.insertText', { text: 'サーバ' })
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__paint-line')?.textContent === 'class:サーバ')
  assert.equal(await field().inputValue(), 'class:サーバ')
})

for (const width of [1280, 390]) test(`the painted copy covers the input's own glyphs pixel for pixel at ${width}px`, { skip }, async () => {
  const before = page.viewportSize()
  await page.setViewportSize({ width, height: 844 })
  await open()
  await page.keyboard.type('class:server nas')
  await settled('class:server nas')
  const box = await page.locator('.ik-gsearch__field').boundingBox()
  const shot = async (css) => {
    const tag = await page.addStyleTag({ content: `.ik-gsearch__input { caret-color: transparent !important } ${css}` })
    await page.waitForTimeout(50)
    const png = await page.screenshot({ clip: box })
    await tag.evaluate(el => el.remove())
    return png.toString('base64')
  }
  // The input alone, its text white; then the painted copy alone, all white.
  const input = await shot('.ik-gsearch__paint { visibility: hidden } .ik-gsearch__input--painted { color: #fff !important }')
  const paint = await shot('.ik-gsearch__paint, .ik-gsearch__paint * { color: #fff !important }')
  const differing = await page.evaluate(async ([a, b]) => {
    const load = src => new Promise(resolve => { const img = new Image(); img.onload = () => resolve(img); img.src = `data:image/png;base64,${src}` })
    const [one, two] = await Promise.all([load(a), load(b)])
    const pixels = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data }
    const x = pixels(one)
    const y = pixels(two)
    const w = one.width
    const h = one.height
    // Differing lit pixels with the painted copy moved by (dx, dy): the best move says how far off it is.
    const compare = (dx, dy) => {
      let lit = 0
      let off = 0
      for (let row = 4; row < h - 4; row += 1) {
        for (let col = 4; col < w - 4; col += 1) {
          const a = x[(row * w + col) * 4]
          const b = y[((row + dy) * w + col + dx) * 4]
          if (Math.max(a, b) > 128) lit += 1
          if (Math.abs(a - b) > 64) off += 1
        }
      }
      return { lit, off, dx, dy }
    }
    let best = compare(0, 0)
    const here = best
    let nearest = Infinity
    for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) {
      const one = compare(dx, dy)
      if (one.off < best.off) best = one
      if ((dx || dy) && Math.abs(dx) <= 1 && Math.abs(dy) <= 1) nearest = Math.min(nearest, one.off)
    }
    here.nearest = nearest
    const rows = data => { let top = -1; let bottom = -1; for (let row = 0; row < h; row += 1) for (let col = 0; col < w; col += 1) if (data[(row * w + col) * 4] > 128) { if (top < 0) top = row; bottom = row } return `${top}..${bottom}` }
    return { ...here, nearest, best: `${best.dx},${best.dy} (${best.off} differ); lit rows: input ${rows(x)}, copy ${rows(y)} of ${h}` }
  }, [input, paint])
  assert.ok(differing.lit > 200, `the text lights ${differing.lit} pixels`)
  // Aligned: no shift matches better, a pixel's shift is far worse; what still differs is antialiasing
  // (an input and a span may smooth the same glyphs a little differently).
  assert.ok(differing.best.startsWith('0,0 ') && differing.off * 2 < differing.nearest && differing.off <= differing.lit * 0.25, `${differing.off} of ${differing.lit} lit pixels differ; the best match is the copy moved ${differing.best}`)
  await page.setViewportSize(before)
})

test('a held key that repeats keeps the painted copy on the input\'s scroll, with no keyup', { skip }, async () => {
  await open()
  await page.keyboard.type('class:')
  for (let round = 0; round < 3; round += 1) {
    for (let i = 0; i < 60; i += 1) await page.keyboard.down('a')
    await page.waitForTimeout(150)
    const [scroll, shift] = await page.evaluate(() => [
      document.querySelector('.ik-gsearch__input').scrollLeft,
      new DOMMatrix(getComputedStyle(document.querySelector('.ik-gsearch__paint-line')).transform).m41,
    ])
    assert.ok(scroll > 0, 'the field scrolled')
    assert.ok(Math.abs(shift + scroll) <= 0.5, `round ${round}: copy at ${shift}px for an input scrolled ${scroll}px, the key still down`)
  }
  await page.keyboard.up('a')
})

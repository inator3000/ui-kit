import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// The kit's glyphs replace Ionicons in place: an application swaps
// `<AddOutline />` for `<icons.add />` and nothing around it moves, since a
// glyph, like the component it replaces, has no width or height of its own
// and fills the box its context gives it. Layout, so a real browser.
after(closeBrowser)

let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', {
    entry: '../fixtures/v2-icons-page.mjs',
  })
  await page.evaluate(() => document.fonts.ready)
})
after(() => page?.close())

const rect = (selector) => page.evaluate((selector) => {
  const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect()
  return { x, y, width, height }
}, selector)

/** The glyph's box and its case's, relative to the case. */
async function layout(id) {
  const box = await rect(`#${id}`)
  const svg = await rect(`#${id} svg`)
  return { case: { width: box.width, height: box.height }, svg: { ...svg, x: svg.x - box.x, y: svg.y - box.y } }
}

const contexts = {
  block: 'an unsized block',
  flex: 'a 16px inline-flex box',
  row: 'a row beside its label',
  button: "a button's icon slot",
  iconOnly: 'an icon-only button',
}
for (const [context, where] of Object.entries(contexts))
  test(`in ${where} a glyph takes the box an Ionicons <svg> takes there`, { skip }, async () => {
    assert.deepEqual(await layout(`${context}-kit`), await layout(`${context}-reference`))
  })

test('an Icon by name is 1em of its text, or size px', { skip }, async () => {
  const inline = await rect('#inline svg')
  assert.deepEqual([inline.width, inline.height], [14, 14])
  const sized = await rect('#sized svg')
  assert.deepEqual([sized.width, sized.height], [20, 20])
  // Without a name it still wraps the <svg> in its slot.
  assert.equal(await page.locator('#slotted svg').getAttribute('viewBox'), '0 0 512 512')
})

// The "on" state of an outline meaning (2.67.0): its shapes painted in, still stroked.
const FILLED = new Set(['hearted', 'favourited'])

test('every glyph is a stroke in the current colour, its shapes unfilled inside an Icon (the filled "on" ones painted in)', { skip }, async () => {
  const drawn = await page.$$eval('#every [data-name]', (icons) => icons.map((icon) => {
    const svg = icon.querySelector('svg')
    const shapes = [...svg.children]
    return {
      name: icon.dataset.name,
      shapes: shapes.length,
      // Icon's sheet fills an <svg> with currentColor, for Ionicons' filled
      // parts; only a shape Lucide fills itself (a key's or a tag's dot) is.
      filled: shapes.filter((shape) => shape.getAttribute('fill') === 'none' && getComputedStyle(shape).fill !== 'none').length,
      outlined: shapes.some((shape) => getComputedStyle(shape).fill === 'none'),
      stroke: getComputedStyle(shapes[0]).stroke === getComputedStyle(icon).color,
    }
  }))
  assert.ok(drawn.length > 80, `${drawn.length} glyphs`)
  assert.deepEqual(drawn.filter((glyph) => !FILLED.has(glyph.name) && (!glyph.shapes || glyph.filled || !glyph.outlined || !glyph.stroke)), [])
  const painted = drawn.filter((glyph) => FILLED.has(glyph.name))
  assert.equal(painted.length, FILLED.size)
  assert.deepEqual(painted.filter((glyph) => !glyph.shapes || glyph.outlined || !glyph.stroke), [], 'painted in and stroked')
})

test('a glyph is decorative unless named, then an image', { skip }, async () => {
  assert.equal(await page.locator('#inline svg').getAttribute('aria-hidden'), 'true')
  const named = page.locator('#labelled svg')
  assert.equal(await named.getAttribute('aria-hidden'), null)
  assert.equal(await named.getAttribute('role'), 'img')
  assert.equal(await named.getAttribute('aria-label'), 'Close')
})

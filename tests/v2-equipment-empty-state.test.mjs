import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The Equipment empty state fits the box it is given: in a page's width the
// glyph stands beside the words; in a card's side column (340px) or any box
// under 560px the glyph goes above them and nothing is cut off at the
// right, on a desktop viewport as on a phone. Before, the stacking followed
// the viewport, so a 340px box on a 1280px screen kept the two columns
// (540px at the least) and clipped the words. As a container it has no
// width of its own, so a parent that sizes it to its content (a flex row)
// must still get the whole row, not a 2px border. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-equipment-empty-page.mjs')
})
after(closeBrowser)

/** The box's rect, its two parts' rects, and the right edge of whatever reaches furthest inside it. */
const measure = id => page.evaluate(id => {
  const box = element => element.getBoundingClientRect().toJSON()
  const root = document.querySelector(`#${id}`)
  const furthest = Math.max(...[...root.querySelectorAll('.ik-equipment-empty__content *')].map(element => element.getBoundingClientRect().right))
  return {
    box: box(root),
    visual: box(root.querySelector('.ik-equipment-empty__visual')),
    content: box(root.querySelector('.ik-equipment-empty__content')),
    button: box(root.querySelector('.ik-equipment-empty button')),
    furthest,
  }
}, id)

test('in a page the glyph stands beside the words', { skip }, async () => {
  const { box, visual, content } = await measure('page')
  assert.ok(content.left >= visual.right - 1, `the words start where the visual ends (${visual.right} → ${content.left})`)
  assert.ok(Math.abs(visual.top - content.top) < visual.height, 'the two share the row')
  assert.ok(content.right <= box.right + 1, 'nothing past the box')
})

for (const [id, width] of [['column', 340], ['narrow', 520]]) {
  test(`in a ${width}px box the glyph goes above the words and nothing is cut off`, { skip }, async () => {
    const { box, visual, content, button, furthest } = await measure(id)
    assert.equal(Math.round(box.width), width)
    assert.ok(content.top >= visual.bottom - 1, `the words start under the visual (${visual.bottom} → ${content.top})`)
    assert.ok(Math.abs(content.left - visual.left) < 2, 'both start at the box’s left edge')
    assert.ok(furthest <= box.right + 1, `the words’ right edge ${furthest} is inside the box’s ${box.right}`)
    assert.ok(button.right <= box.right + 1 && button.width > 100, 'the Add button is whole')
  })
}

for (const [id, parent] of [['row', 'a flex row'], ['centred', 'a centring flex column']]) {
  test(`in ${parent} it takes the parent's width instead of collapsing`, { skip }, async () => {
    const { box, visual, content } = await measure(id)
    const section = await page.evaluate(id => document.querySelector(`#${id} .ik-equipment-empty`).getBoundingClientRect().width, id)
    assert.equal(Math.round(section), Math.round(box.width), `the state is as wide as its ${box.width}px parent`)
    assert.ok(content.left >= visual.right - 1, 'and lays out as a page')
  })
}

test('the layout follows the box, not the viewport: a phone-sized viewport changes nothing in a 340px box', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const { box, visual, content, furthest } = await measure('column')
  assert.ok(content.top >= visual.bottom - 1)
  assert.ok(furthest <= box.right + 1)
})

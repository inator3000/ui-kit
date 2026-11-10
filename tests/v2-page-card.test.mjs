import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// An application leaving the root for v2 (thinginator3000: its search card,
// its FilterToolbar card, its form card, its heading over the class cards)
// sees the same page: the v2 `Card` + `CardContent` `padding` and the v2
// `SectionHeader` draw what the root `PageCard` (plain and `compact`) and
// `SectionHeader` drew, to the pixel, on a desktop, between the two
// breakpoints and on a phone.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-page-card-page.mjs')
})
after(closeBrowser)

/** Every element's box in each side, relative to the side's own corner. */
const boxes = () => page.evaluate(() => {
  const out = {}
  for (const pair of document.querySelectorAll('.pair')) {
    const sides = {}
    for (const side of pair.querySelectorAll('.side')) {
      const origin = side.getBoundingClientRect()
      sides[side.classList.contains('v2') ? 'v2' : 'root'] = [...side.querySelectorAll('*')]
        .filter(element => element.getBoundingClientRect().width > 0)
        .map(element => {
          const box = element.getBoundingClientRect()
          const text = element.children.length === 0 ? element.textContent.trim() : ''
          return `${element.tagName.toLowerCase()} ${text} ${Math.round(box.left - origin.left)},${Math.round(box.top - origin.top)} ${Math.round(box.width)}×${Math.round(box.height)}`
        })
    }
    out[pair.dataset.pair] = sides
  }
  return out
})

const style = (selector) => page.evaluate((selector) => {
  const element = document.querySelector(selector)
  const css = getComputedStyle(element)
  return { padding: css.padding, border: css.border, radius: css.borderRadius, background: css.backgroundColor, font: css.font, color: css.color }
}, selector)

for (const width of [1280, 600, 390]) {
  test(`at ${width}px the v2 cards and heading lay out as the root's`, { skip }, async () => {
    await page.setViewportSize({ width, height: 900 })
    const seen = await boxes()
    for (const [key, sides] of Object.entries(seen)) {
      // The v2 card is a frame and a content where the root's was one box:
      // compare what is inside, from the first element the two have in common.
      const inner = (list) => key === 'heading' ? list : list.slice(list.findIndex(line => !/^(section|div) /.test(line)))
      assert.ok(sides.root.length > 2, `${key}: the root side rendered`)
      assert.deepEqual(inner(sides.v2), inner(sides.root), `${key} at ${width}px`)
      // The frames: the outer box of each side.
      assert.equal(sides.v2[0].split(' ').at(-1), sides.root[0].split(' ').at(-1), `${key}: the frame's size at ${width}px`)
    }
  })
}

test('the v2 card is painted as the root PageCard and the heading as the root SectionHeader', { skip }, async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const root = await style('[data-pair="form"] .root .inator-page-card')
  const v2 = await style('[data-pair="form"] .v2 .ik-card')
  assert.deepEqual({ ...v2, padding: null }, { ...root, padding: null })
  for (const part of ['__title', '__hint']) {
    assert.deepEqual(
      await style(`[data-pair="heading"] .v2 .ik-section-header${part}`),
      await style(`[data-pair="heading"] .root .inator-section-header${part}`),
      part,
    )
  }
})

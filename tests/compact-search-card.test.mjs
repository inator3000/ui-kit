import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// ui-kit#50: a search row in its own card (a search, maybe Filters, and a
// "matching / total" count) is a compact PageCard and a FilterToolbar, with
// no padding override in the application. Where the page header shows its
// #mobile-actions (<=767px) the count leaves the row, so it is shown once.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/compact-search-card-page.mjs')
})
after(closeBrowser)

const look = () => page.evaluate(() => {
  const card = (name) => {
    const element = document.querySelector(`.${name}`)
    const style = getComputedStyle(element)
    const count = element.querySelector('.count')
    const search = element.querySelector('.inator-search-input')
    return {
      padding: `${style.paddingTop} ${style.paddingRight} ${style.paddingBottom} ${style.paddingLeft}`,
      count: count && count.getBoundingClientRect().width > 0 ? count.getBoundingClientRect() : null,
      search: search?.getBoundingClientRect(),
      filters: Boolean(element.querySelector('.inator-filter-popover__trigger')),
    }
  }
  const header = document.querySelector('.header-count')
  return {
    withFilters: card('with-filters'),
    searchOnly: card('search-only'),
    regular: card('regular'),
    headerCount: header.getBoundingClientRect().width > 0,
  }
})

test('on a desktop a compact card is 10 px by 14 px and the count ends the search row', { skip }, async () => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const seen = await look()

  assert.equal(seen.withFilters.padding, '10px 14px 10px 14px')
  assert.equal(seen.searchOnly.padding, '10px 14px 10px 14px')
  assert.equal(seen.regular.padding, '20px 20px 20px 20px', 'a card without `compact` keeps its padding')
  for (const card of [seen.withFilters, seen.searchOnly]) {
    assert.ok(card.count, 'the count is shown')
    assert.ok(card.count.left > card.search.right, 'the count is right of the search')
    assert.ok(Math.abs((card.count.top + card.count.height / 2) - (card.search.top + card.search.height / 2)) < 2,
      'the count is on the search line')
  }
  assert.ok(seen.withFilters.filters)
  assert.equal(seen.searchOnly.filters, false)
  assert.equal(seen.headerCount, false, 'the header shows no count of its own')
})

test('at 768 px, just above the header breakpoint, the count is shown once, in the row', { skip }, async () => {
  await page.setViewportSize({ width: 768, height: 740 })
  const seen = await look()

  assert.equal(seen.headerCount, false)
  assert.ok(seen.withFilters.count, 'the row shows the count')
  assert.ok(seen.searchOnly.count, 'the row shows the count')
})

for (const width of [767, 640, 561]) {
  test(`at ${width} px the count is shown once, in the page header`, { skip }, async () => {
    await page.setViewportSize({ width, height: 740 })
    const seen = await look()

    assert.equal(seen.headerCount, true)
    assert.equal(seen.withFilters.count, null)
    assert.equal(seen.searchOnly.count, null)
    assert.equal(seen.searchOnly.padding, '10px 14px 10px 14px', 'the padding stays until 560 px')
  })
}

test('at 390 px a compact card is 8 px by 10 px and the count leaves the row', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 740 })
  const seen = await look()

  assert.equal(seen.withFilters.padding, '8px 10px 8px 10px')
  assert.equal(seen.searchOnly.padding, '8px 10px 8px 10px')
  assert.equal(seen.withFilters.count, null)
  assert.equal(seen.searchOnly.count, null)
  assert.equal(seen.headerCount, true)
  // The search alone fills the card's width.
  const cardWidth = await page.evaluate(() => document.querySelector('.search-only').clientWidth)
  assert.ok(Math.abs(seen.searchOnly.search.width - (cardWidth - 2 * 10)) < 1, `the search spans the row: ${seen.searchOnly.search.width} of ${cardWidth}`)
})

import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// ui-kit#50: a search row in its own card (a search, maybe Filters, and a
// "matching / total" count) is a compact PageCard and a FilterToolbar, with
// no padding override in the application. On a phone the count leaves the
// row: the page header's #mobile-actions shows it there.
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
  return { withFilters: card('with-filters'), searchOnly: card('search-only'), regular: card('regular') }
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
})

test('at 390 px a compact card is 8 px by 10 px and the count leaves the row', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 740 })
  const seen = await look()

  assert.equal(seen.withFilters.padding, '8px 10px 8px 10px')
  assert.equal(seen.searchOnly.padding, '8px 10px 8px 10px')
  assert.equal(seen.withFilters.count, null)
  assert.equal(seen.searchOnly.count, null)
  // The search alone fills the card's width.
  const cardWidth = await page.evaluate(() => document.querySelector('.search-only').clientWidth)
  assert.ok(Math.abs(seen.searchOnly.search.width - (cardWidth - 2 * 10)) < 1, `the search spans the row: ${seen.searchOnly.search.width} of ${cardWidth}`)
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 metric trio's geometry is its contract. The grid: its cards one
// card step apart (the page's own gap, so a grid of metrics is one of the
// page's rows), four across on a desktop pane and two on a phone, capped
// by `columns`, one when a phone is too narrow for two of `min`. The card:
// the Card's step above and below and its inset at the sides, the parts
// 8px apart, the figure 24px (28, 36) on a 1.1 line; compact 12px, 4px
// less at the sides, 6px apart. The row: the bar as long as value is of
// max on an 8px rail, name, rail and figure on one line on a desktop, the
// rail on its own line under them on a phone, rows 10px apart. Layout, so
// Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-metrics-page.mjs')
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 800 }

async function show(viewport, state = {}) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (state) => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await window.show(state)
    await document.fonts.ready
  }, state)
}

async function geometry() {
  return page.evaluate(() => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const grid = document.querySelector('#grid')
    const gridStyle = getComputedStyle(grid)
    const cards = [...grid.querySelectorAll('.ik-metric')].map((card) => {
      const r = rect(card)
      const label = card.querySelector('.ik-metric__label')
      const value = card.querySelector('.ik-metric__value')
      const meta = card.querySelector('.ik-metric__meta')
      return {
        ...r,
        tag: card.tagName,
        label: rect(label),
        value: { ...rect(value), fontSize: getComputedStyle(value).fontSize, lineHeight: getComputedStyle(value).lineHeight, numeric: getComputedStyle(value).fontVariantNumeric },
        meta: rect(meta),
      }
    })
    const bar = (id) => {
      const row = document.querySelector(`#${id}`)
      const rail = row.querySelector('.ik-ranked-bar__rail')
      return {
        ...rect(row),
        tag: row.tagName,
        label: rect(row.querySelector('.ik-ranked-bar__label')),
        leading: rect(row.querySelector('.ik-ranked-bar__leading')),
        rail: rect(rail),
        fill: rect(rail.querySelector('.ik-ranked-bar__bar')),
        value: rect(row.querySelector('.ik-ranked-bar__value')),
      }
    }
    const styleOf = (selector, property) => {
      const element = document.querySelector(selector)
      return element && getComputedStyle(element)[property]
    }
    return {
      brand: getComputedStyle(document.querySelector('#frame')).getPropertyValue('--color-brand').trim(),
      rootBrand: getComputedStyle(document.documentElement).getPropertyValue('--color-brand').trim(),
      brandFigure: styleOf('#card-3 .ik-metric__value', 'color'),
      neutralFigure: styleOf('#card-1 .ik-metric__value', 'color'),
      brandBar: styleOf('#bar-1 .ik-ranked-bar__bar', 'backgroundColor'),
      successBar: styleOf('#bar-2 .ik-ranked-bar__bar', 'backgroundColor'),
      step: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ik-card-step')),
      inset: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ik-card-inset')),
      header: rect(document.querySelector('#header')),
      grid: { ...rect(grid), columnGap: parseFloat(gridStyle.columnGap), rowGap: parseFloat(gridStyle.rowGap), columns: gridStyle.gridTemplateColumns.split(' ').length },
      cards,
      card: rect(document.querySelector('#card')),
      bars: [bar('bar-1'), bar('bar-2'), bar('bar-3')],
    }
  })
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const middle = rect => (rect.top + rect.bottom) / 2
const columnsOf = cards => new Set(cards.map(card => Math.round(card.left))).size
const rowsOf = cards => new Set(cards.map(card => Math.round(card.top))).size

test('on a desktop the grid\'s gap is the card step, four cards are four columns, and the grid is one of the page\'s rows', { skip }, async () => {
  await show(DESKTOP)
  const g = await geometry()
  near(g.step, 16, 'the step')
  near(g.grid.columnGap, g.step, 'the column gap is the step')
  near(g.grid.rowGap, g.step, 'the row gap too')
  assert.equal(columnsOf(g.cards), 4, 'four columns')
  assert.equal(rowsOf(g.cards), 1, 'one row')
  near(g.cards[1].left - g.cards[0].right, g.step, 'a step between cards')
  near(g.cards[0].width, g.cards[3].width, 'equal columns')
  near(g.cards[0].left, g.grid.left, 'the first on the grid\'s left')
  near(g.cards[3].right, g.grid.right, 'the last on its right')
  near(g.grid.left, g.header.left, 'the grid as wide as the page\'s header')
  near(g.grid.right, g.header.right, 'at both ends')
  near(g.grid.top - g.header.bottom, g.step, 'one step under the header')
  near(g.card.top - g.grid.bottom, g.step, 'the card one step under the grid')
})

test('columns caps the row: six cards in two rows of three, a step apart; without a cap six are one row', { skip }, async () => {
  await show(DESKTOP, { count: 6, columns: 3 })
  let g = await geometry()
  assert.equal(columnsOf(g.cards), 3, 'three columns')
  assert.equal(rowsOf(g.cards), 2, 'two rows')
  near(g.cards[3].top - g.cards[0].bottom, g.step, 'a step between the rows')
  near(g.cards[2].right, g.grid.right, 'the row is filled')
  await show(DESKTOP, { count: 6 })
  g = await geometry()
  assert.equal(columnsOf(g.cards), 6, 'six columns')
  assert.equal(rowsOf(g.cards), 1, 'one row')
  await show(DESKTOP, { count: 2, columns: 4 })
  g = await geometry()
  assert.equal(columnsOf(g.cards), 2, 'two cards under a cap of four')
  near(g.cards[1].right, g.grid.right, 'stretch to fill the row')
})

test('on a phone the gap is still the step and four cards are two by two; a wider min makes one column', { skip }, async () => {
  await show(PHONE)
  let g = await geometry()
  near(g.grid.columnGap, g.step, 'the column gap is the step')
  near(g.grid.rowGap, g.step, 'the row gap too')
  assert.equal(columnsOf(g.cards), 2, 'two columns')
  assert.equal(rowsOf(g.cards), 2, 'two rows')
  near(g.cards[1].left - g.cards[0].right, g.step, 'a step between cards')
  near(g.cards[2].top - g.cards[0].bottom, g.step, 'and between rows')
  near(g.cards[0].width, g.cards[1].width, 'equal columns')
  near(g.cards[1].right, g.grid.right, 'the row is filled')
  await show(PHONE, { columns: 4 })
  g = await geometry()
  assert.equal(columnsOf(g.cards), 2, 'a cap of four is still two on a phone')
  await show(PHONE, { min: 200 })
  g = await geometry()
  assert.equal(columnsOf(g.cards), 1, 'one column when two of min do not fit')
  near(g.cards[0].right, g.grid.right, 'as wide as the grid')
})

test('a card: the step above and below, the inset at the sides, the parts 8px apart, the figure 24px with even digits; compact 12px, 4px less, 6px apart', { skip }, async () => {
  await show(DESKTOP)
  let g = await geometry()
  let c = g.cards[0]
  near(c.label.top - c.top - 1, g.step, 'the step above the label (inside the frame)')
  near(c.label.left - c.left - 1, g.inset, 'the inset at the left')
  near(c.value.top - c.label.bottom, 8, 'the figure 8px under the label')
  near(c.meta.top - c.value.bottom, 8, 'the meta 8px under the figure')
  near(c.bottom - 1 - c.meta.bottom, g.step, 'the step under the meta')
  assert.equal(c.value.fontSize, '24px')
  assert.equal(c.value.numeric, 'tabular-nums')
  near(parseFloat(c.value.lineHeight), 26.4, 'a 1.1 line')
  assert.equal(c.tag, 'DIV')

  await show(DESKTOP, { compact: true, valueSize: 'large' })
  g = await geometry()
  c = g.cards[0]
  near(c.label.top - c.top - 1, 12, '12px above')
  near(c.label.left - c.left - 1, g.inset - 4, '4px less at the sides')
  near(c.value.top - c.label.bottom, 6, '6px apart')
  near(c.bottom - 1 - c.meta.bottom, 12, '12px below')
  assert.equal(c.value.fontSize, '36px')

  await show(DESKTOP, { valueSize: 'medium', link: true })
  g = await geometry()
  c = g.cards[0]
  assert.equal(c.value.fontSize, '28px')
  assert.equal(c.tag, 'A', 'a link with to')
  near(c.label.top - c.top - 1, g.step, 'a link keeps the geometry')
  near(c.label.left - c.left - 1, g.inset, 'and the inset')
})

test('on a phone a card\'s inset is the Card\'s 16px, 12px compact', { skip }, async () => {
  await show(PHONE)
  let g = await geometry()
  near(g.inset, 16, 'the Card\'s inset on a phone')
  near(g.cards[0].label.left - g.cards[0].left - 1, 16, 'the inset')
  await show(PHONE, { compact: true })
  g = await geometry()
  near(g.cards[0].label.left - g.cards[0].left - 1, 12, 'compact')
})

test('a row\'s bar is as long as value is of max on an 8px rail; name, rail and figure on one line, rows 10px apart', { skip }, async () => {
  await show(DESKTOP)
  const g = await geometry()
  const [half, full, link] = g.bars
  near(half.rail.height, 8, 'the rail')
  assert.ok(Math.abs(half.fill.width / half.rail.width - 0.5) < 0.01, `half the rail: ${half.fill.width} of ${half.rail.width}`)
  near(full.fill.width, full.rail.width, 'the top row fills it')
  assert.ok(Math.abs(link.fill.width / link.rail.width - 0.25) < 0.01, `a quarter: ${link.fill.width} of ${link.rail.width}`)
  near(half.fill.left, half.rail.left, 'from the rail\'s left')
  near(middle(half.rail), middle(half.label), 'the rail on the name\'s line')
  near(middle(half.value), middle(half.label), 'the figure too')
  assert.ok(half.rail.left > half.label.right && half.value.left > half.rail.right, 'name, rail, figure in that order')
  near(half.rail.left - half.label.right, 12, '12px between')
  near(half.value.left - half.rail.right, 12, '12px between')
  near(full.top - half.bottom, 10, 'rows 10px apart')
  near(link.top - full.bottom, 10, 'and the next')
  near(full.leading.width, 18, 'the mark is 18px')
  assert.equal(link.tag, 'A', 'a link with to')
  near(half.rail.width, full.rail.width, 'the rails line up: the figure\'s column has a floor')
  near(half.rail.right, link.rail.right, 'at the right end too')
  assert.ok(half.value.width >= 72 - 1, `the figure's column is 72px at the least: ${half.value.width}`)
  near(half.left, half.label.left, 'the name on the row\'s left')
  near(half.value.right, half.right, 'the figure on its right')
})

// Rei's r1: the tone tokens were resolved on the root, so a `--color-brand`
// set below it (the fixture's, on `#frame`, as `inatorBrandCssVars` on a
// wrapper or an application's scoped override) never reached a figure or a
// bar: both came out muted. A tone is resolved on the element that shows it.
test('a brand colour set on a wrapper, not the root, colours the brand figure and the brand bar; a success bar is the kit\'s green', { skip }, async () => {
  await show(DESKTOP)
  const g = await geometry()
  assert.equal(g.rootBrand, '', 'the fixture sets no brand on the root')
  assert.equal(g.brand, '#ff7a1a', 'only on the frame')
  assert.equal(g.brandFigure, 'rgb(255, 122, 26)', 'the brand figure is the frame\'s brand')
  assert.equal(g.brandBar, 'rgb(255, 122, 26)', 'the default bar too')
  assert.notEqual(g.neutralFigure, g.brandFigure, 'a neutral figure is not')
  assert.equal(g.successBar, 'rgb(74, 222, 128)', 'the kit\'s success, with no --color-success anywhere')
})

test('on a phone the name and the figure share the first line and the rail runs the full width under them', { skip }, async () => {
  await show(PHONE)
  const g = await geometry()
  const [half] = g.bars
  near(middle(half.value), middle(half.label), 'name and figure on one line')
  assert.ok(half.rail.top >= half.label.bottom + 5, `the rail under them: ${half.rail.top} vs ${half.label.bottom}`)
  near(half.rail.left, half.left, 'from the row\'s left')
  near(half.rail.right, half.right, 'to its right')
  assert.ok(Math.abs(half.fill.width / half.rail.width - 0.5) < 0.01, 'still half')
})

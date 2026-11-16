import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A ComboBox as a FilterToolbar's first filter (cookinator's Recipes: Tag,
// then Status). Its list stays up and takes a pick when the toolbar stands
// in a clipping card, since the panel (a popover on a desktop, a sheet on a
// phone) is on the top layer and the card does not clip it (ui-kit#186);
// and reaching it from the opened panel (Filters focuses the panel, Tab
// the first filter) does not open its list over the filters beside it: the
// list waits for the user (a press, typing, ArrowDown). Needs the top layer and a layout engine, so Chromium.
let desktop
let phone
before(async () => {
  if (skip) return
  desktop = await openPage('../fixtures/v2-combobox-filters-page.mjs')
  phone = await openPage('../fixtures/v2-combobox-filters-page.mjs', { hasTouch: true, viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

async function reset(page, inCard) {
  await page.keyboard.press('Escape')
  await page.evaluate(async (card) => {
    Object.assign(window.fixture, { inCard: card, search: '', showFilters: false, tag: null, status: null })
    await window.settle()
  }, inCard)
}

const listState = page => page.evaluate(() => {
  const input = document.querySelector('#tag input, input#tag') ?? document.querySelector('[role="combobox"]')
  const list = document.getElementById(input.getAttribute('aria-controls'))
  return { focused: document.activeElement === input, expanded: input.getAttribute('aria-expanded'), shown: list.matches(':popover-open') }
})

// The one option with these words in the Tag list (a closed list keeps its rows in the DOM: scoped by aria-controls).
const option = (page, words) => page.locator('[role="combobox"]').evaluate((input, text) => {
  const row = [...document.getElementById(input.getAttribute('aria-controls')).querySelectorAll('[role="option"]')].find(node => node.textContent.trim() === text)
  const box = row.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}, words)

for (const [name, at] of [['on a desktop (the panel a popover under the card)', () => desktop], ['on a phone (the panel a sheet)', () => phone]]) {
  test(`${name}, inside a clipping Card the Tag list stays up and a click picks`, { skip }, async () => {
    const page = at()
    await reset(page, true)
    await page.click('.ik-filter-toolbar__button')
    await page.evaluate(() => window.settle())
    await page.click('[role="combobox"]')
    await page.evaluate(() => window.settle())
    const state = await listState(page)
    assert.equal(state.expanded, 'true', 'the list is open')
    assert.equal(state.shown, true, 'and on the top layer')
    const soup = await option(page, 'soup')
    await page.mouse.click(soup.x, soup.y)
    await page.evaluate(() => window.settle())
    assert.equal(await page.evaluate(() => window.fixture.tag), 'soup', 'picked')
    assert.equal((await listState(page)).shown, false, 'and the list closed')
  })
}

for (const inCard of [false, true]) {
  test(`on a desktop, ${inCard ? 'in a clipping Card' : 'on the page'}: Filters, then Tab, puts focus on Tag with its list shut, so Status is not covered; ArrowDown opens it`, { skip }, async () => {
    const page = desktop
    await reset(page, inCard)
    await page.click('.ik-filter-toolbar__button')
    await page.evaluate(() => window.settle())
    await page.keyboard.press('Tab')
    await page.evaluate(() => window.settle())
    let state = await listState(page)
    assert.equal(state.focused, true, 'focus on the first filter')
    assert.equal(state.expanded, 'false', 'its list shut')
    assert.equal(state.shown, false, 'nothing on the top layer for it')
    const statusOnTop = await page.evaluate(() => {
      const select = document.querySelector('#status')
      const box = select.getBoundingClientRect()
      return select.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
    })
    assert.equal(statusOnTop, true, 'Status can be reached under the pointer')
    await page.keyboard.press('ArrowDown')
    await page.evaluate(() => window.settle())
    state = await listState(page)
    assert.equal(state.shown, true, 'ArrowDown opens the list')
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.settle())
    state = await listState(page)
    assert.equal(state.shown, false, 'Escape closes the list')
    assert.equal(await page.evaluate(() => window.fixture.showFilters), true, 'and only the list')
  })
}

test('from the keyboard: Enter on Filters, then Tab, puts focus on Tag with its list shut; typing opens it filtered', { skip }, async () => {
  const page = desktop
  await reset(page, false)
  await page.focus('.ik-filter-toolbar__button')
  await page.keyboard.press('Enter')
  await page.evaluate(() => window.settle())
  await page.keyboard.press('Tab')
  await page.evaluate(() => window.settle())
  let state = await listState(page)
  assert.equal(state.focused, true)
  assert.equal(state.shown, false, 'the list shut')
  await page.keyboard.type('sou')
  await page.evaluate(() => window.settle())
  state = await listState(page)
  assert.equal(state.shown, true, 'typing opens it')
  await page.keyboard.press('Enter')
  await page.evaluate(() => window.settle())
  assert.equal(await page.evaluate(() => window.fixture.tag), 'soup', 'Enter picks the match')
})

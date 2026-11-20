import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// TextTabs (thinginator3000's Maintenance card, "Scheduled  History 2"):
// light text tabs with a brand underline on the open one, a muted count
// after a label, no 0 drawn with `hideZero`, and a tablist's keyboard.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/text-tabs-page.mjs')
  await page.waitForSelector('#card [role="tab"]')
})
after(closeBrowser)

const reset = () => page.evaluate(() => window.set({ card: 'scheduled', kind: 'a', scheduled: 0, history: 2, hideZero: true }))
const state = () => page.evaluate(() => ({ card: window.state.card, kind: window.state.kind }))
const card = name => page.locator('#card').getByRole('tab', { name, exact: true })
const kind = name => page.locator('#kinds').getByRole('tab', { name, exact: true })
const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent.trim())

test('a tablist of tabs named with their counts, the open one selected and controlling the panel', { skip }, async () => {
  await reset()
  assert.equal(await page.getByRole('tablist', { name: 'Maintenance' }).count(), 1)
  assert.equal(await card('Scheduled, 0').getAttribute('aria-selected'), 'true')
  assert.equal(await card('History, 2').getAttribute('aria-selected'), 'false')
  assert.equal(await card('History, 2').getAttribute('aria-controls'), 'card-panel')
  assert.equal(await kind('Alpha').count(), 1, 'a tab with no count is named by its label')
  await card('History, 2').click()
  await settled(page, 0)
  assert.deepEqual(await state(), { card: 'history', kind: 'a' })
  assert.equal(await card('History, 2').getAttribute('aria-selected'), 'true')
  assert.equal(await page.locator('#card-panel').textContent(), 'history')
})

test('a count is drawn after its label, dimmer and smaller; with hideZero a 0 is not drawn', { skip }, async () => {
  await reset()
  const drawn = () => page.evaluate(() => [...document.querySelectorAll('#card [role="tab"]')].map(tab => tab.textContent.trim()))
  assert.deepEqual(await drawn(), ['Scheduled', 'History2'])
  const look = await page.evaluate(() => {
    const tab = [...document.querySelectorAll('#card [role="tab"]')][1]
    const label = getComputedStyle(tab.firstElementChild), count = getComputedStyle(tab.lastElementChild)
    return { labelColor: label.color, countColor: count.color, labelSize: parseFloat(label.fontSize), countSize: parseFloat(count.fontSize), figures: count.fontVariantNumeric }
  })
  assert.notEqual(look.countColor, look.labelColor, 'the count is muted against its label')
  assert.ok(look.countSize < look.labelSize, `the count is smaller: ${look.countSize} vs ${look.labelSize}`)
  assert.match(look.figures, /tabular-nums/)
  await page.evaluate(() => window.set({ scheduled: 3, history: 0 }))
  await settled(page, 0)
  assert.deepEqual(await drawn(), ['Scheduled3', 'History'])
  assert.equal(await card('History, 0').count(), 1, 'the name keeps the 0')
  await page.evaluate(() => window.set({ hideZero: false }))
  await settled(page, 0)
  assert.deepEqual(await drawn(), ['Scheduled3', 'History0'], 'without hideZero a 0 is drawn')
})

test('the open tab stands on a 2px brand underline as wide as it; no tab has a box', { skip }, async () => {
  await reset()
  const seen = await page.evaluate(() => [...document.querySelectorAll('#card [role="tab"]')].map((tab) => {
    const style = getComputedStyle(tab), line = getComputedStyle(tab, '::after')
    const brand = getComputedStyle(document.documentElement).getPropertyValue('--color-brand').trim()
    const probe = document.createElement('span')
    probe.style.color = brand || '#f5a524'
    document.body.append(probe)
    const brandColor = getComputedStyle(probe).color
    probe.remove()
    return {
      selected: tab.getAttribute('aria-selected') === 'true',
      line: line.backgroundColor, brandColor, lineHeight: parseFloat(line.height), lineWidth: parseFloat(line.width), width: tab.getBoundingClientRect().width,
      background: style.backgroundColor, border: style.borderTopWidth, height: tab.getBoundingClientRect().height,
    }
  }))
  for (const tab of seen) {
    assert.equal(tab.background, 'rgba(0, 0, 0, 0)', 'no fill')
    assert.equal(tab.border, '0px', 'no frame')
    assert.equal(tab.height, 32)
    if (tab.selected) {
      assert.equal(tab.line, tab.brandColor, 'the open tab\'s underline is the brand colour')
      assert.equal(tab.lineHeight, 2)
      assert.ok(Math.abs(tab.lineWidth - tab.width) <= 0.5, `underline ${tab.lineWidth} as wide as the tab ${tab.width}`)
    } else {
      assert.equal(tab.line, 'rgba(0, 0, 0, 0)', 'a closed tab has no underline')
    }
  }
})

test('Tab reaches the open tab; arrows, Home and End open and focus the next one, wrapping past a disabled tab', { skip }, async () => {
  await reset()
  await page.mouse.click(2, 2)
  await page.keyboard.press('Tab')
  assert.equal(await focused(), 'Scheduled, 0', 'Tab lands on the open tab')
  const ring = await page.evaluate(() => { const style = getComputedStyle(document.activeElement); return { style: style.outlineStyle, width: style.outlineWidth } })
  assert.deepEqual(ring, { style: 'solid', width: '2px' }, 'a keyboard focus ring')
  await page.keyboard.press('ArrowRight')
  await settled(page, 0)
  assert.equal((await state()).card, 'history')
  assert.equal(await focused(), 'History, 2')
  await page.keyboard.press('ArrowRight')
  await settled(page, 0)
  assert.equal((await state()).card, 'scheduled', 'wraps to the first')
  await page.keyboard.press('ArrowLeft')
  await settled(page, 0)
  assert.equal((await state()).card, 'history', 'wraps to the last')
  await page.keyboard.press('Tab')
  assert.equal(await focused(), 'Alpha', 'one Tab stop per tablist')
  await page.keyboard.press('ArrowRight')
  await settled(page, 0)
  assert.deepEqual(await state(), { card: 'history', kind: 'c' }, 'the disabled tab is passed over')
  assert.equal(await focused(), 'Gamma')
  await page.keyboard.press('Home')
  await settled(page, 0)
  assert.equal((await state()).kind, 'a')
  await page.keyboard.press('End')
  await settled(page, 0)
  assert.equal((await state()).kind, 'c')
  await kind('Beta').click({ force: true })
  await settled(page, 0)
  assert.equal((await state()).kind, 'c', 'a disabled tab does not open')
})

test('on a 390px phone the tabs fit their card and a tab takes a press 4px above and below its line', { skip }, async () => {
  await reset()
  await page.setViewportSize({ width: 390, height: 720 })
  await settled(page, 0)
  const hit = await page.evaluate(() => {
    const tab = [...document.querySelectorAll('#card [role="tab"]')][1]
    const r = tab.getBoundingClientRect(), x = r.left + r.width / 2
    const at = y => document.elementFromPoint(x, y)?.closest('[role="tab"]') === tab
    return { above: at(r.top - 3), below: at(r.bottom + 3), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  })
  assert.deepEqual(hit, { above: true, below: true, overflow: 0 })
  await page.setViewportSize({ width: 1280, height: 720 })
})

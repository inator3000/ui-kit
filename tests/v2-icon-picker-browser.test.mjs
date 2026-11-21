import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage, settled, until } from './support/browser.mjs'

// IconPicker: a button with the icon a thing draws now and its name, that
// opens a panel of icons by name, an emoji field and Default. What a user
// meets: the picked value, where focus goes, which Escape closes what, the
// keyboard's way round the grid, where the panel lands, and an emoji as big
// as the glyphs beside it. Popover, top layer and layout: a real browser.
after(closeBrowser)

let page
before(async () => {
  if (skip) return
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', {
    entry: '../fixtures/v2-icon-picker-page.mjs',
  })
  await page.evaluate(() => document.fonts.ready)
})
after(() => page?.close())

beforeEach(async () => {
  if (skip) return
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.keyboard.press('Escape')
  await page.evaluate(() => { window.closeModal(); window.resetPlain() })
  await settled(page, 50)
})

const trigger = (scope = '#plain') => page.locator(`${scope} .ik-icon-picker__button`)
const panel = () => page.locator('.ik-icon-picker__panel')
const value = () => page.evaluate(() => JSON.parse(document.getElementById('value').textContent))
const focused = () => page.evaluate(() => {
  const el = document.activeElement
  return el?.dataset.name ?? el?.getAttribute('aria-label') ?? el?.tagName
})
const box = (locator) => locator.evaluate((el) => {
  const { left, top, right, bottom, width, height } = el.getBoundingClientRect()
  return { left, top, right, bottom, width, height }
})
const names = () => page.$$eval('.ik-icon-picker__cell', cells => cells.map(cell => cell.dataset.name))

async function openPlain() {
  await trigger().click()
  await until(page, () => !!document.querySelector('.ik-icon-picker__panel:popover-open'), true)
  await settled(page, 50)
}

test('closed, the button names the default and no panel is in the page; open, a named dialog under it with the search focused', { skip }, async () => {
  assert.equal(await trigger().getAttribute('aria-label'), 'Icon: Default')
  assert.equal(await trigger().getAttribute('aria-expanded'), 'false')
  assert.equal(await trigger().locator('.ik-icon-picker__current svg').count(), 1, 'the default icon is drawn')
  assert.equal(await page.locator('[role="dialog"]').count(), 0, 'no second dialog while closed')
  await openPlain()
  assert.equal(await trigger().getAttribute('aria-expanded'), 'true')
  assert.equal(await panel().getAttribute('role'), 'dialog')
  assert.equal(await panel().getAttribute('aria-label'), 'Icon')
  assert.equal(await trigger().getAttribute('aria-controls'), await panel().getAttribute('id'))
  assert.equal(await focused(), 'Find an icon')
  const [button, popup] = [await box(trigger()), await box(panel())]
  assert.ok(popup.top >= button.bottom, 'under the button')
  assert.ok(Math.abs(popup.left - button.left) <= 1, 'from its start')
})

test('the grid offers the suggested first, each drawing once, no controls; the search finds names and drawings', { skip }, async () => {
  await openPlain()
  const all = await names()
  assert.deepEqual(all.slice(0, 5), ['search', 'inventory', 'storage', 'maintenance', 'car'])
  for (const control of ['close', 'drag', 'edit', 'delete', 'menu']) assert.ok(!all.includes(control), `${control} is a control`)
  assert.equal(all.filter(name => name === 'home' || name === 'dashboard').length, 1, 'one house')
  for (const subject of ['laptop', 'tools', 'kitchen', 'gift', 'clothes', 'shipping', 'power', 'book', 'bike', 'monitor'])
    assert.ok(all.includes(subject), subject)
  await page.keyboard.type('wrench')
  await until(page, () => document.querySelectorAll('.ik-icon-picker__cell').length, 1)
  assert.deepEqual(await names(), ['maintenance'], 'by its drawing')
  await page.keyboard.press('Control+A')
  await page.keyboard.type('zzz')
  await until(page, () => document.querySelectorAll('.ik-icon-picker__cell').length, 0)
  assert.equal((await page.locator('.ik-icon-picker__nothing').textContent()).trim(), 'No icon is called that')
})

test('a pick closes the panel, gives focus back to the button, and is the value; Default goes back to null', { skip }, async () => {
  await openPlain()
  await page.locator('.ik-icon-picker__cell[data-name="camera"]').click()
  await until(page, () => !!document.querySelector('.ik-icon-picker__panel'), false)
  assert.equal(await value(), 'camera')
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('ik-icon-picker__button')), true)
  assert.equal(await trigger().getAttribute('aria-label'), 'Icon: Camera')
  await openPlain()
  assert.equal(await page.locator('.ik-icon-picker__cell[data-name="camera"]').getAttribute('aria-pressed'), 'true')
  await page.getByRole('button', { name: 'Default', exact: true }).click()
  await until(page, () => JSON.parse(document.getElementById('value').textContent), null)
  assert.equal(await trigger().getAttribute('aria-label'), 'Icon: Default')
  await openPlain()
  assert.equal(await page.getByRole('button', { name: 'Default', exact: true }).isDisabled(), true, 'already the default')
})

test('the grid is one Tab stop; arrows move by a cell and by a row, ArrowUp from the first row is the search, Enter picks', { skip }, async () => {
  await openPlain()
  await page.keyboard.press('ArrowDown')
  assert.equal(await focused(), 'search', 'ArrowDown from the search: the first cell')
  const all = await names()
  const columns = await page.$$eval('.ik-icon-picker__cell', cells => cells.filter(cell => cell.offsetTop === cells[0].offsetTop).length)
  assert.equal(columns, 8, '320px of 36px cells')
  await page.keyboard.press('ArrowRight')
  assert.equal(await focused(), all[1])
  await page.keyboard.press('ArrowDown')
  assert.equal(await focused(), all[1 + columns])
  await page.keyboard.press('ArrowLeft')
  assert.equal(await focused(), all[columns])
  await page.keyboard.press('End')
  assert.equal(await focused(), all.at(-1))
  await page.keyboard.press('Home')
  assert.equal(await focused(), all[0])
  await page.keyboard.press('ArrowUp')
  assert.equal(await focused(), 'Find an icon')
  await page.keyboard.press('Tab')
  assert.equal(await focused(), all[0], 'Tab from the search lands on the grid once')
  await page.keyboard.press('Tab')
  assert.equal(await focused(), 'Emoji', 'and the next Tab leaves it')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await until(page, () => JSON.parse(document.getElementById('value').textContent), all[1])
  assert.equal(await page.locator('.ik-icon-picker__panel').count(), 0)
})

test('an emoji applies once the field holds exactly one; anything else says so and changes nothing', { skip }, async () => {
  await openPlain()
  const field = page.getByRole('textbox', { name: 'Emoji' })
  await field.fill('ab')
  assert.equal((await page.locator('.ik-icon-picker__problem').textContent()).trim(), 'One emoji')
  assert.equal(await field.getAttribute('aria-invalid'), 'true')
  assert.equal(await value(), null)
  await field.fill('🔧🔧')
  assert.equal(await value(), null, 'two are not one')
  await field.fill('👨‍👩‍👧')
  await until(page, () => JSON.parse(document.getElementById('value').textContent), '👨‍👩‍👧')
  await field.fill('🇺🇦')
  await until(page, () => JSON.parse(document.getElementById('value').textContent), '🇺🇦')
  assert.equal(await page.locator('.ik-icon-picker__problem').count(), 0)
  await field.press('Enter')
  await until(page, () => !!document.querySelector('.ik-icon-picker__panel'), false)
  assert.equal(await trigger().getAttribute('aria-label'), 'Icon: Emoji')
  assert.equal(await trigger().locator('.ik-icon-emoji').textContent(), '🇺🇦')
})

test('in a Modal, Escape closes the panel and not the modal; the next Escape is the modal\'s', { skip }, async () => {
  await page.evaluate(() => window.reopenModal())
  await until(page, () => !!document.querySelector('dialog[open] #in-modal'), true)
  await settled(page, 100)
  await trigger('#in-modal').click()
  await until(page, () => !!document.querySelector('.ik-icon-picker__panel:popover-open'), true)
  await page.keyboard.press('Escape')
  await until(page, () => !!document.querySelector('.ik-icon-picker__panel'), false)
  assert.equal(await page.evaluate(() => document.getElementById('modal-open').textContent), 'true', 'the modal stays')
  assert.equal(await page.evaluate(() => document.activeElement?.closest('#in-modal') != null), true, 'focus on the picker\'s button')
  await page.keyboard.press('Escape')
  await until(page, () => document.getElementById('modal-open').textContent, 'false')
})

test('a press outside closes the panel and changes nothing', { skip }, async () => {
  await openPlain()
  await page.mouse.click(900, 600)
  await until(page, () => !!document.querySelector('.ik-icon-picker__panel'), false)
  assert.equal(await value(), null)
})

test('with no room under the button the panel opens above it, inside the screen, also on a phone', { skip }, async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 720 })
    await settled(page, 50)
    await trigger('#low').click()
    await until(page, () => !!document.querySelector('.ik-icon-picker__panel:popover-open'), true)
    await settled(page, 50)
    const [button, popup] = [await box(trigger('#low')), await box(panel())]
    assert.ok(popup.bottom <= button.top, `above the button at ${width}`)
    assert.ok(popup.top >= 0 && popup.left >= 0 && popup.right <= width, `inside the screen at ${width}`)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0)
    await page.keyboard.press('Escape')
    await until(page, () => !!document.querySelector('.ik-icon-picker__panel'), false)
  }
})

test('IconGlyph in a card header: a name fills the 17px box, an emoji is 14px in it, an unknown name draws the fallback', { skip }, async () => {
  const glyph = await box(page.locator('#head-name .ik-card__icon svg'))
  assert.deepEqual([glyph.width, glyph.height], [17, 17])
  const emoji = page.locator('#head-emoji .ik-card__icon .ik-icon-emoji')
  assert.deepEqual(Object.values(await box(emoji)).slice(4), [17, 17], 'the emoji takes the glyph\'s box')
  const size = await page.locator('#head-emoji .ik-icon-emoji__char').evaluate(el => parseFloat(getComputedStyle(el).fontSize))
  assert.ok(Math.abs(size - 14) < 0.5, `emoji at ${size}px`)
  assert.equal(await emoji.getAttribute('aria-hidden'), 'true')
  const drawing = selector => page.locator(selector).evaluate(el => el.innerHTML)
  assert.equal(await drawing('#head-unknown .ik-card__icon svg'), await drawing('#plain .ik-icon-picker__current svg'), 'the fallback (the magnifier), not nothing')
})

test('opened by a finger, focus goes to the chosen icon and not the search, so no keyboard covers the grid', { skip }, async () => {
  const phone = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', {
    entry: '../fixtures/v2-icon-picker-page.mjs',
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    assert.equal(await phone.evaluate(() => matchMedia('(pointer: coarse)').matches), true)
    await phone.locator('#low .ik-icon-picker__button').tap()
    await until(phone, () => !!document.querySelector('.ik-icon-picker__panel:popover-open'), true)
    await settled(phone, 50)
    assert.equal(await phone.evaluate(() => document.activeElement?.tagName), 'BUTTON')
    assert.equal(await phone.evaluate(() => document.activeElement?.classList.contains('ik-icon-picker__cell')), true)
    assert.equal(await phone.evaluate(() => document.activeElement?.dataset.name), await phone.evaluate(() => document.querySelector('.ik-icon-picker__cell').dataset.name), 'with an emoji chosen, the first icon')
    await phone.keyboard.press('Escape')
    await until(phone, () => !!document.querySelector('.ik-icon-picker__panel'), false)
    // A name chosen, not first in the grid: focus is on it.
    await phone.evaluate(() => window.setPlain('camera'))
    await phone.locator('#plain .ik-icon-picker__button').tap()
    await until(phone, () => !!document.querySelector('.ik-icon-picker__panel:popover-open'), true)
    await settled(phone, 50)
    assert.notEqual(await phone.evaluate(() => document.querySelector('.ik-icon-picker__cell').dataset.name), 'camera')
    assert.equal(await phone.evaluate(() => document.activeElement?.dataset.name), 'camera')
  } finally {
    await phone.close()
  }
})

test('beside a text field of its size, the button is the input\'s height and radius and both fields\' captions and controls line up, on a laptop and a phone', { skip }, async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 720 })
    await settled(page, 50)
    for (const [row, height] of [['#beside', 36], ['#beside-small', 30]]) {
      const [icon, title] = await page.locator(`${row} > .ik-field`).all()
      const button = await box(icon.locator('.ik-icon-picker__button'))
      const input = await box(title.locator('.ik-control'))
      const where = `${row} at ${width}`
      assert.equal(input.height, height, `${where}: the input`)
      assert.deepEqual([button.top, button.height], [input.top, input.height], `${where}: the button against the input`)
      const radius = locator => locator.evaluate(el => getComputedStyle(el).borderTopLeftRadius)
      assert.equal(await radius(icon.locator('.ik-icon-picker__button')), await radius(title.locator('.ik-control')), `${where}: the radius`)
      const captions = await Promise.all([icon, title].map(field => box(field.locator('.ik-field__label'))))
      assert.deepEqual([captions[0].top, captions[0].height], [captions[1].top, captions[1].height], `${where}: the captions`)
    }
  }
})

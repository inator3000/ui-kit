import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// A page header's ⋮ and icon buttons are quiet: no frame or fill at rest,
// the 32px box on the primary action's line, a fill under the pointer, a
// firmer one while the menu is open, the focus ring of any button. The ⋮ is
// the last action, after the primary one, wherever it was declared. A ⋮
// that asks for `soft`, a labelled menu and a ⋮ outside a header keep the
// soft frame.
after(closeBrowser)

const transparent = 'rgba(0, 0, 0, 0)'
const look = (page, selector) => page.evaluate((selector) => {
  const button = document.querySelector(selector)
  const style = getComputedStyle(button)
  const r = button.getBoundingClientRect()
  return {
    border: style.borderTopColor,
    background: style.backgroundColor,
    outline: `${style.outlineStyle} ${style.outlineWidth}`,
    width: Math.round(r.width),
    height: Math.round(r.height),
    middle: Math.round(r.top + r.height / 2),
  }
}, selector)
const trigger = name => `button[aria-label="${name}"]`

test('a header\'s ⋮ has no frame or fill at rest, a fill under the pointer and a firmer one while its menu is open', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-actions-page.mjs')
  await page.mouse.move(1200, 700)
  await settled(page, 50)
  const rest = await look(page, trigger('List actions'))
  assert.equal(rest.border, transparent, 'no frame at rest')
  assert.equal(rest.background, transparent, 'no fill at rest')
  assert.equal(`${rest.width}x${rest.height}`, '32x32', 'the 32px box kept')
  const primary = await look(page, '#list .ik-page-action')
  assert.equal(rest.middle, primary.middle, 'on the primary action\'s line')

  await page.hover(trigger('List actions'))
  await settled(page, 50)
  const hovered = await look(page, trigger('List actions'))
  assert.notEqual(hovered.background, transparent, 'a fill under the pointer')
  assert.equal(hovered.border, transparent, 'still no frame')

  await page.click(trigger('List actions'))
  await page.mouse.move(1200, 700)
  await settled(page, 50)
  assert.equal(await page.getAttribute(trigger('List actions'), 'aria-expanded'), 'true')
  const open = await look(page, trigger('List actions'))
  assert.notEqual(open.background, transparent, 'filled while open, the pointer elsewhere')
  const alpha = color => Number(color.match(/[\d.]+\)$/)?.[0].slice(0, -1) ?? 1)
  assert.ok(alpha(open.background) > alpha(hovered.background), `firmer than under the pointer: ${open.background} vs ${hovered.background}`)

  await page.keyboard.press('Escape')
  await page.mouse.move(1200, 700)
  await settled(page, 50)
  assert.equal((await look(page, trigger('List actions'))).background, transparent, 'nothing once closed')
  await page.close()
})

test('a Thing header\'s Move and Edit are quiet too; a ⋮ that asks for soft, a labelled menu and a ⋮ outside a header keep the frame', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-actions-page.mjs')
  await page.mouse.move(1200, 700)
  await settled(page, 50)
  for (const name of ['Move to', 'Edit', 'Thing actions']) {
    const seen = await look(page, trigger(name))
    assert.equal(`${seen.border} ${seen.background}`, `${transparent} ${transparent}`, `${name} quiet`)
  }
  for (const selector of [trigger('Soft actions'), '#asked .ik-action-menu__trigger:not([aria-label])', trigger('Card actions')]) {
    const seen = await look(page, selector)
    assert.notEqual(seen.border, transparent, `${selector} keeps its frame`)
    assert.notEqual(seen.background, transparent, `${selector} keeps its fill`)
  }
  await page.close()
})

test('the ⋮ is the last action, after the primary one, though declared before it; Tab reaches it last', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-actions-page.mjs')
  const order = await page.evaluate(() => [...document.querySelectorAll('#list .ik-page-header__actions > :not([hidden]), #thing .ik-page-header__actions > :not([hidden])')]
    .map(element => element.getAttribute('aria-label') ?? element.querySelector('[aria-label]')?.getAttribute('aria-label') ?? element.textContent.trim()))
  assert.deepEqual(order, ['Add things', 'List actions', 'Move to', 'Edit', 'Thing actions'])
  const right = selector => page.evaluate(selector => document.querySelector(selector).getBoundingClientRect().right, selector)
  assert.ok(await right(trigger('List actions')) > await right('#list .ik-page-action'), 'the ⋮ in the corner')
  await page.focus('#list .ik-page-action')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'List actions', 'Tab goes from the primary action to the ⋮')
  await page.close()
})

test('a header\'s ⋮ shows the focus ring of any button to the keyboard', { skip }, async () => {
  const page = await openPage('../fixtures/v2-page-header-actions-page.mjs')
  await page.focus('#list .ik-page-action')
  await page.keyboard.press('Tab')
  await settled(page, 50)
  const focused = await look(page, trigger('List actions'))
  assert.equal(focused.outline, 'solid 2px', 'the ring')
  await page.close()
})

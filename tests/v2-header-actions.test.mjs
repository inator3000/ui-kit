import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A SectionHeader and a CardHeader are as tall with their actions as
// without them: thinginator's "Parts & slots" shows a "+" and its cards a
// pencil only in edit mode, and the page under them must not move when they
// appear, nor one card's header be taller than the next for its controls.
// Whatever the action (a 28px CardAction, an icon-only Button, a 32px Button
// with a word), at each size, with the hint beside the title or (on a phone)
// under it, a card's description under its title; the action centred on the
// title's line. And a card's pencil looks like a page header's: a
// CardAction's glyph is as big as a quiet round icon-only Button's 14px
// pencil (thinginator's dashboard Customize), and like it a disc.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-header-actions-page.mjs')
})
after(closeBrowser)

const measure = () => page.evaluate(() => [...document.querySelectorAll('.case')].map((element) => {
  const header = element.querySelector('.ik-section-header, .ik-card__header').getBoundingClientRect()
  const title = element.querySelector('.ik-section-header__title, .ik-card__title').getBoundingClientRect()
  const action = element.querySelector('.ik-section-header__actions > *, .ik-card__actions > *')?.getBoundingClientRect()
  return {
    key: `${element.dataset.size} hint:${element.dataset.hint}`,
    kind: element.dataset.action,
    height: header.height,
    titleMiddle: (title.top + title.bottom) / 2 - header.top,
    actionMiddle: action ? (action.top + action.bottom) / 2 - header.top : null,
  }
}))

for (const width of [1280, 390]) {
  test(`at ${width}px a section or card header with an action is as tall as without one, the action on the title's line`, { skip }, async () => {
    await page.setViewportSize({ width, height: 900 })
    const cases = await measure()
    const bare = Object.fromEntries(cases.filter(c => c.kind === 'none').map(c => [c.key, c]))
    const off = cases.filter(c => c.kind !== 'none').flatMap((c) => {
      const problems = []
      if (Math.abs(c.height - bare[c.key].height) > 0.5) problems.push(`${c.key} ${c.kind}: ${c.height}px tall, ${bare[c.key].height}px without`)
      if (Math.abs(c.actionMiddle - c.titleMiddle) > 0.5) problems.push(`${c.key} ${c.kind}: the action's middle ${c.actionMiddle}, the title's ${c.titleMiddle}`)
      return problems
    })
    assert.deepEqual(off, [])
  })
}

test('a CardAction\'s glyph is as big as a page header\'s pencil, and like that button a disc', { skip }, async () => {
  const [card, header] = await page.evaluate(() => [...document.querySelectorAll('#glyphs > *')].map((button) => {
    const glyph = button.querySelector('svg').getBoundingClientRect()
    const box = button.getBoundingClientRect()
    return { glyph: `${glyph.width}×${glyph.height}`, round: parseFloat(getComputedStyle(button).borderTopLeftRadius) >= box.height / 2 }
  }))
  assert.deepEqual(card, header)
})

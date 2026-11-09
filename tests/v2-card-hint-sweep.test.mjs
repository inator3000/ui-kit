import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 CardHeader's hint keeps its words: beside an aside it is never cut
// (the aside goes under the title first, and the title gives way with its
// ellipsis only when it is alone on its line and still too long), and
// without one a hint that fits the line beside its title is not cut either;
// a long title still gives way to a short hint, and a hint longer than the
// line leaves the title something and sticks out of nothing. What wraps
// and what is cut depends on the width, and the hint used to be cut only in
// narrow bands just before the aside wrapped, so this is a sweep: every
// viewport width from 320 to 1920px in 10px steps, each on a page of its
// own (one long-lived page crashed a CI renderer elsewhere). Chromium.
const WIDTHS = Array.from({ length: (1920 - 320) / 10 + 1 }, (_, i) => 320 + i * 10)
const CARDS = ['today', 'long', 'range', 'long-plain', 'flood', 'half-today', 'half-long']

/** width -> card id -> geometry */
const sweep = new Map()
before(async () => {
  if (skip) return
  for (const width of WIDTHS) {
    const page = await openPage('../fixtures/v2-card-hint-page.mjs', { viewport: { width, height: 900 } })
    try {
      sweep.set(width, await page.evaluate((ids) => {
        const cut = element => element.scrollWidth > element.clientWidth
        const rect = element => element && element.getBoundingClientRect().toJSON()
        const out = {}
        for (const id of ids) {
          const card = document.querySelector(`#${id}`)
          const header = card.querySelector('.ik-card__header')
          const row = card.querySelector('.ik-card__title-row')
          const title = card.querySelector('.ik-card__title')
          const hint = card.querySelector('.ik-card__hint')
          const aside = card.querySelector('.ik-card__aside')
          out[id] = {
            overflow: header.scrollWidth > header.clientWidth,
            row: row.clientWidth,
            gap: parseFloat(getComputedStyle(row).columnGap),
            title: { ...rect(title), cut: cut(title), words: title.scrollWidth },
            hint: { ...rect(hint), cut: cut(hint), words: hint.scrollWidth },
            aside: aside && { ...rect(aside), cut: cut(aside), under: aside.getBoundingClientRect().top >= title.getBoundingClientRect().bottom - 6 },
          }
        }
        return { cards: out, sideways: document.documentElement.scrollWidth > window.innerWidth }
      }, CARDS))
    } finally {
      await page.close()
    }
  }
}, { timeout: 600_000 })
after(closeBrowser)

/** The widths at which `fails(geometry)` names a fault, as "320:what, 330:what". */
function faults(id, check) {
  const list = []
  for (const [width, { cards }] of sweep) {
    const what = check(cards[id], width)
    if (what) list.push(`${width}:${what}`)
  }
  return list
}
const none = (id, check) => {
  const list = faults(id, check)
  assert.deepEqual(list, [], `${id}: ${list.length} of ${WIDTHS.length} widths: ${list.slice(0, 12).join(' ')}${list.length > 12 ? ' …' : ''}`)
}

test('the sweep covers 320–1920px in 10px steps and the page never scrolls sideways', { skip }, () => {
  assert.equal(sweep.size, WIDTHS.length)
  const sideways = [...sweep].filter(([, g]) => g.sideways).map(([w]) => w)
  assert.deepEqual(sideways, [], `the page scrolls sideways at ${sideways.join(' ')}`)
})

test('the docs example: a short title, a date hint and a long aside; nothing is cut at any width', { skip }, () => {
  for (const id of ['today', 'half-today']) {
    none(id, g => g.overflow ? 'header overflows' : g.hint.cut ? 'hint cut' : g.aside.cut ? 'aside cut' : (g.title.cut && g.title.words + g.gap + g.hint.words <= g.row) ? 'title cut though it fits beside the hint' : null)
  }
})

test('a long title beside a hint and an aside: the hint keeps its words; the title is cut only once the aside is under it', { skip }, () => {
  for (const id of ['long', 'half-long']) {
    none(id, g => g.overflow ? 'header overflows' : g.hint.cut ? 'hint cut' : g.aside.cut ? 'aside cut' : (g.title.cut && !g.aside.under) ? 'title cut beside the aside' : null)
  }
  // The sweep reaches widths where the title shares its line with the aside and widths where it does not.
  const beside = faults('long', g => g.aside.under ? null : 'beside')
  assert.ok(beside.length > 0 && beside.length < WIDTHS.length, `the aside is beside the long title at ${beside.length} widths`)
})

test('without an aside, a short title and a hint that fits the line: neither is cut', { skip }, () => {
  none('range', g => (g.title.words + g.gap + g.hint.words > g.row) ? 'does not fit: the fixture is wrong' : g.title.cut ? 'title cut' : g.hint.cut ? 'hint cut' : null)
})

test('without an aside, a long title gives way to a short hint and never pushes it out of the line', { skip }, () => {
  none('long-plain', g => g.overflow ? 'header overflows' : g.hint.cut ? 'hint cut' : null)
  const cut = faults('long-plain', g => g.title.cut ? null : 'whole')
  assert.ok(cut.length > 0, 'the long title is cut at the narrow widths')
})

test('a hint longer than the line leaves the title something and sticks out of nothing', { skip }, () => {
  none('flood', g => g.overflow ? 'header overflows' : g.title.width < 20 ? `title ${g.title.width}px` : g.hint.right > g.title.left + g.row + 0.5 ? 'hint past the line' : null)
})

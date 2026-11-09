import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A v2 CardHeader's hint keeps its words: beside an aside it is never cut
// (the aside goes under the title first, and the title gives way with its
// ellipsis only when it is alone on its line and still too long), and
// without one a hint that fits the line beside its title is not cut either;
// a long title still gives way to a short hint. A hint longer than the line
// is the one that is cut: the title keeps two letters and its ellipsis, a
// badge beside the hint keeps its words, and nothing sticks out of the row.
// What wraps and what is cut depends on the width, and the hint used to be
// cut only in narrow bands just before the aside wrapped, so this is a
// sweep: every viewport width from 320 to 1920px in 10px steps, each on a
// page of its own (one long-lived page crashed a CI renderer elsewhere).
// Chromium.
const WIDTHS = Array.from({ length: (1920 - 320) / 10 + 1 }, (_, i) => 320 + i * 10)
const CARDS = ['today', 'long', 'range', 'long-plain', 'flood', 'badge-range', 'badge-flood', 'aside-flood', 'tea', 'go', 'half-today', 'half-long']
/** What the title keeps of its line beside a hint longer than the line: two letters and its ellipsis. */
const FLOOR = 30

/** width -> { cards: id -> geometry, sideways } */
const sweep = new Map()
/** The same, at every 1px width up to where each of `FINE`'s aside first comes beside its title on the grid. */
const fine = new Map()
const FINE = ['tea', 'today', 'go']
/** id -> the 1px widths measured for it */
const windows = new Map()

async function measure(width) {
  const page = await openPage('../fixtures/v2-card-hint-page.mjs', { viewport: { width, height: 1200 } })
  try {
    return await page.evaluate((ids) => {
        const cut = element => element.scrollWidth > element.clientWidth
        const rect = element => element && element.getBoundingClientRect().toJSON()
        // The width of an element's words on one line, however it is laid out now (a title's
        // scrollWidth is its box when the box is wider than the words).
        const words = (element) => {
          const probe = element.cloneNode(true)
          probe.style.cssText = 'position:absolute;white-space:nowrap;visibility:hidden;max-width:none;min-width:0'
          element.parentNode.appendChild(probe)
          const width = probe.getBoundingClientRect().width
          probe.remove()
          return width
        }
        const out = {}
        for (const id of ids) {
          const card = document.querySelector(`#${id}`)
          const header = card.querySelector('.ik-card__header')
          const heading = card.querySelector('.ik-card__heading')
          const row = card.querySelector('.ik-card__title-row')
          const title = card.querySelector('.ik-card__title')
          const hint = card.querySelector('.ik-card__hint')
          const badge = card.querySelector('.ik-card__badge')
          const aside = card.querySelector('.ik-card__aside')
          out[id] = {
            overflow: header.scrollWidth > header.clientWidth,
            line: heading.getBoundingClientRect().width,
            row: { ...rect(row), width: row.clientWidth },
            gap: parseFloat(getComputedStyle(row).columnGap),
            title: { ...rect(title), cut: cut(title), words: words(title) },
            hint: hint && { ...rect(hint), cut: cut(hint), words: hint.scrollWidth },
            badge: badge && { ...rect(badge), cut: cut(badge), words: badge.scrollWidth },
            aside: aside && { ...rect(aside), cut: cut(aside), words: words(aside), under: aside.getBoundingClientRect().top >= title.getBoundingClientRect().bottom - 6 },
          }
        }
      return { cards: out, sideways: document.documentElement.scrollWidth > window.innerWidth }
    }, CARDS)
  } finally {
    await page.close()
  }
}

before(async () => {
  if (skip) return
  for (const width of WIDTHS) sweep.set(width, await measure(width))
  // The hint was cut at the narrowest widths where the titles and the aside share the line, a band
  // narrower than 10px for a short title: the 1px widths from the last on the grid where the aside
  // is under the title to the first where it is beside; the narrowest shared line is among them.
  for (const id of FINE) {
    const first = WIDTHS.find(width => !sweep.get(width).cards[id].aside.under)
    windows.set(id, first ? Array.from({ length: 10 }, (_, i) => first - 9 + i) : [])
  }
  for (const width of [...new Set([...windows.values()].flat())].sort((a, b) => a - b)) fine.set(width, await measure(width))
}, { timeout: 600_000 })
after(closeBrowser)

/** The widths at which `check(geometry)` names a fault, as "320:what". */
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
/** Title, gap, hint (and gap, badge) are no wider than the line. */
const fits = g => g.title.words + g.gap + g.hint.words + (g.badge ? g.gap + g.badge.words : 0) <= g.row.width + 0.5
const inRow = (g, part) => part.left >= g.row.left - 0.5 && part.right <= g.row.right + 0.5
/** Whether the title alone (nothing beside it), the heading's 10px gap and the aside's words fit the heading's line: true, false, or null within 1px of it. */
const shareLine = (g) => {
  const spare = g.line - (g.title.words + 10 + g.aside.words)
  return spare > 1 ? true : spare < -1 ? false : null
}
/** The aside is under the title only when the two do not fit the line, and beside it only when they do. */
const wrapsRight = (g) => {
  const fit = shareLine(g)
  return (g.aside.under && fit === true) ? `aside under though ${g.title.words} + 10 + ${g.aside.words.toFixed(1)} fit ${g.line.toFixed(1)}` : (!g.aside.under && fit === false) ? 'aside beside though they do not fit' : null
}

test('the sweep covers 320–1920px in 10px steps and the page never scrolls sideways', { skip }, () => {
  assert.equal(sweep.size, WIDTHS.length)
  const sideways = [...sweep].filter(([, g]) => g.sideways).map(([w]) => w)
  assert.deepEqual(sideways, [], `the page scrolls sideways at ${sideways.join(' ')}`)
})

test('the docs example: a short title, a date hint and a long aside; nothing is cut at any width', { skip }, () => {
  for (const id of ['today', 'half-today']) {
    none(id, g => g.overflow ? 'header overflows' : g.hint.cut ? 'hint cut' : g.aside.cut ? 'aside cut' : (g.title.cut && fits(g)) ? 'title cut though it fits beside the hint' : null)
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

test('a title narrower than two letters and an ellipsis ("Tea") beside the date and an aside: the hint keeps its words', { skip }, () => {
  none('tea', g => g.overflow ? 'header overflows' : g.hint.cut ? 'hint cut' : g.aside.cut ? 'aside cut' : g.title.cut ? 'title cut' : null)
})

test('a two-letter title with an aside and nothing beside it: the aside goes under exactly when the two do not fit the line, as on main', { skip }, () => {
  none('go', g => g.overflow ? 'header overflows' : g.aside.cut ? 'aside cut' : g.title.cut ? 'title cut' : wrapsRight(g))
})

test('at every 1px width where the aside first comes beside "Tea", "Today" or "Go", the hint keeps its words and the aside wraps only when it must', { skip }, () => {
  for (const id of FINE) {
    const widths = windows.get(id)
    assert.equal(widths.length, 10, `${id}: the sweep found where the aside comes beside the title`)
    const list = []
    for (const width of widths) {
      const g = fine.get(width).cards[id]
      const what = g.overflow ? 'header overflows' : g.hint?.cut ? `hint cut (${g.hint.words} in ${g.hint.width.toFixed(1)}px)` : g.aside.cut ? 'aside cut' : g.title.cut ? 'title cut' : (g.hint || g.badge) ? null : wrapsRight(g)
      if (what) list.push(`${width}:${what}${g.aside.under ? ' (aside under)' : ' (beside)'}`)
    }
    assert.deepEqual(list, [], `${id}: ${list.join(' ')}`)
  }
})

test('without an aside, a short title and a range hint that fits the line: neither is cut; a badge beside them keeps its words and the title gives way', { skip }, () => {
  none('range', g => !fits(g) ? 'does not fit: the fixture is wrong' : g.title.cut ? 'title cut' : g.hint.cut ? 'hint cut' : null)
  // With the badge the three do not fit a phone's narrowest lines: there the title gives way first, down to its floor, and
  // only then the hint; the badge keeps its words throughout.
  none('badge-range', g => g.overflow ? 'header overflows' : (g.hint.cut && g.title.width > FLOOR + 0.5) ? `hint cut beside a ${g.title.width.toFixed(1)}px title` : g.badge.cut ? 'badge cut' : !inRow(g, g.badge) ? 'badge out of the row' : (g.title.cut && fits(g)) ? 'title cut though all fit' : (!g.title.cut && !fits(g)) ? 'title whole though all do not fit' : null)
  const tight = faults('badge-range', g => fits(g) ? null : 'tight')
  assert.ok(tight.length > 0 && tight.length < WIDTHS.length, `the badge row is too tight at ${tight.length} widths`)
})

test('without an aside, a long title gives way to a short hint and never pushes it out of the line', { skip }, () => {
  none('long-plain', g => g.overflow ? 'header overflows' : g.hint.cut ? 'hint cut' : null)
  const cut = faults('long-plain', g => g.title.cut ? null : 'whole')
  assert.ok(cut.length > 0, 'the long title is cut at the narrow widths')
})

test('a hint longer than the line: the title keeps two letters and its ellipsis, a badge or an aside keeps its words, nothing sticks out', { skip }, () => {
  const floor = g => g.title.width < FLOOR - 0.5 ? `title ${g.title.width.toFixed(1)}px` : null
  none('flood', g => g.overflow ? 'header overflows' : floor(g) ?? (!inRow(g, g.hint) ? 'hint out of the row' : null))
  none('badge-flood', g => g.overflow ? 'header overflows' : floor(g) ?? (g.badge.cut ? 'badge cut' : !inRow(g, g.badge) ? 'badge out of the row' : g.hint.right > g.badge.left + 0.5 ? 'hint under the badge' : null))
  none('aside-flood', g => g.overflow ? 'header overflows' : floor(g) ?? (g.aside.cut ? 'aside cut' : !inRow(g, g.hint) ? 'hint out of the row' : null))
  // The flood fits a wide desktop's line and is cut on narrower ones.
  const cut = faults('flood', g => g.hint.cut ? 'cut' : null)
  assert.ok(cut.length > 0 && cut.length < WIDTHS.length, `the flood is cut at ${cut.length} widths`)
})

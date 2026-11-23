import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, until } from './support/browser.mjs'

// The floating tab bar and its More panel are solid: no backdrop filter, an
// opaque surface, so a busy list under them does not show through; a subtle
// edge, and one soft low shadow, the same on both (glass with a 40px shadow
// rising off the panel read as a smear over the page). The panel stands on
// the bar's edges, and the corners inside them are concentric: a card's
// radius is the panel's less its inset, its pills' the card's less theirs,
// the tabs' the bar's less theirs.
after(closeBrowser)

const entry = '../fixtures/v2-phone-more-page.mjs'

async function openMore(width, path = '/') {
  const page = await openRoutedPage(entry, path, { viewport: { width, height: 844 }, reducedMotion: 'reduce' })
  await page.click('.ik-app-tabs button[aria-haspopup="dialog"]')
  await until(page, () => document.querySelector('dialog.ik-app-sheet')?.matches('[open].ik-app-sheet--open') ?? false, true)
  // The panel's spring in, over.
  await page.waitForTimeout(400)
  return page
}

const surfaces = page => page.evaluate(() => {
  const read = (element) => {
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    // `rgb(…)`, `rgba(…)` or `color(srgb … / a)`: the alpha, 1 when none is given.
    const alpha = (() => {
      const color = style.backgroundColor
      const slash = /\/\s*([\d.]+)\s*\)$/.exec(color)
      if (slash) return Number(slash[1])
      const parts = /rgba?\(([^)]+)\)/.exec(color)?.[1].split(',')
      return parts?.length === 4 ? Number(parts[3]) : 1
    })()
    return {
      filter: style.backdropFilter, webkitFilter: style.webkitBackdropFilter ?? 'none', alpha,
      shadow: style.boxShadow, border: style.borderTopWidth,
      left: rect.left, right: rect.right,
    }
  }
  return { bar: read(document.querySelector('.ik-app-tabs')), panel: read(document.querySelector('.ik-app-sheet__panel')) }
})

test('the floating bar and the More panel are solid, with a subtle edge and the same soft low shadow', { skip }, async () => {
  for (const width of [390, 360]) {
    const page = await openMore(width)
    const { bar, panel } = await surfaces(page)
    for (const [name, seen] of Object.entries({ bar, panel })) {
      const at = `${name} at ${width}`
      assert.equal(seen.filter, 'none', `${at}: no backdrop filter`)
      assert.equal(seen.webkitFilter, 'none', `${at}: no -webkit- one either`)
      assert.equal(seen.alpha, 1, `${at}: an opaque background`)
      assert.equal(seen.border, '1px', `${at}: its edge`)
      // One shadow, falling below it, soft and close: y ≥ 0, a blur of 16px at most, under half black.
      const shadow = /^rgba\(0, 0, 0, ([\d.]+)\) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/.exec(seen.shadow)
      assert.ok(shadow && !seen.shadow.includes('),'), `${at}: one shadow (${seen.shadow})`)
      const [, opacity, , y, blur] = shadow.map(Number)
      assert.ok(y >= 0 && y <= 6 && blur <= 16 && opacity <= 0.4, `${at}: soft and low (${seen.shadow})`)
    }
    assert.equal(panel.shadow, bar.shadow, `${width}: the same shadow`)
    await page.close()
  }
})

test('the More panel stands on the bar\'s edges, at a phone\'s widths and past the bar\'s widest', { skip }, async () => {
  for (const width of [390, 360, 600]) {
    const page = await openMore(width)
    const { bar, panel } = await surfaces(page)
    assert.deepEqual([panel.left, panel.right].map(Math.round), [bar.left, bar.right].map(Math.round), `${width}: the same left and right`)
    await page.close()
  }
})

test('concentric corners: the cards, their pills and the tabs, each its frame\'s radius less its inset', { skip }, async () => {
  for (const width of [390, 360]) {
    const page = await openMore(width)
    await page.keyboard.press('Tab')
    const seen = await page.evaluate(() => {
      const box = element => element.getBoundingClientRect()
      const radius = (element, pseudo) => parseFloat(getComputedStyle(element, pseudo).borderTopLeftRadius)
      // A stadium's radius is half its height whatever it asks for.
      const stadium = element => Math.min(radius(element), box(element).height / 2)
      const panel = document.querySelector('.ik-app-sheet__panel')
      const card = document.querySelector('.ik-more__card')
      const row = document.querySelector('.ik-more__card .ik-more__row')
      const pill = getComputedStyle(row, '::before')
      const ring = getComputedStyle(document.activeElement, '::after')
      const bar = document.querySelector('.ik-app-tabs')
      const tab = document.querySelector('.ik-app-tabs__tab')
      const indicator = document.querySelector('.ik-app-tabs__indicator')
      return {
        panel: radius(panel), cardInset: box(card).left - box(panel).left, cardTop: box(card).top - box(panel).top, card: radius(card),
        pillInset: parseFloat(pill.top), pill: radius(row, '::before'),
        ringInset: parseFloat(ring.top), ring: parseFloat(ring.borderTopLeftRadius), ringOn: document.activeElement.closest('.ik-more__card') !== null,
        bar: stadium(bar), tabInset: [box(tab).left - box(bar).left, box(tab).top - box(bar).top], tab: stadium(tab), indicator: radius(indicator),
      }
    })
    const at = String(width)
    assert.equal(seen.cardInset, seen.cardTop, `${at}: the cards as far in from the side as from the top`)
    assert.equal(seen.card, seen.panel - seen.cardInset, `${at}: a card's radius (${seen.card}) the panel's ${seen.panel} less ${seen.cardInset}`)
    assert.equal(seen.pill, seen.card - seen.pillInset, `${at}: a row's pill (${seen.pill}) the card's less ${seen.pillInset}`)
    assert.equal(seen.ringOn, true, `${at}: Tab is on a row of a card`)
    assert.equal(seen.ring, seen.card - seen.ringInset, `${at}: the keyboard ring (${seen.ring}) the card's less ${seen.ringInset}`)
    assert.equal(seen.tabInset[0], seen.tabInset[1], `${at}: the first tab as far in from the end as from the top (${seen.tabInset})`)
    assert.equal(seen.tab, seen.bar - seen.tabInset[1], `${at}: a tab's radius (${seen.tab}) the bar's ${seen.bar} less ${seen.tabInset[1]}`)
    assert.equal(seen.indicator, seen.tab, `${at}: the current tab's pill the tab's`)
    await page.close()
  }
})

// A More card is a form's ToggleField box: one solid colour, so the card on
// the panel and the box on the page (or on a modal, or a card) are the same
// colour, not white washes that come out lighter or darker with what is
// under them.
test('a More card is the colour of a ToggleField\'s box, and opaque', { skip }, async () => {
  const page = await openMore(390, '/?toggle=1')
  const seen = await page.evaluate(() => ({
    card: getComputedStyle(document.querySelector('.ik-more__card')).backgroundColor,
    toggle: getComputedStyle(document.querySelector('.ik-toggle-field')).backgroundColor,
  }))
  assert.equal(seen.card, seen.toggle, 'the same colour')
  assert.match(seen.card, /^rgb\(\d+, \d+, \d+\)$/, `opaque (${seen.card})`)
  await page.close()
})

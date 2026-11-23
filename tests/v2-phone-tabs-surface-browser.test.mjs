import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, until } from './support/browser.mjs'

// The floating tab bar and its More panel are solid: no backdrop filter, an
// opaque surface, so a busy list under them does not show through; a subtle
// edge, and one soft low shadow, the same on both (glass with a 40px shadow
// rising off the panel read as a smear over the page).
after(closeBrowser)

const entry = '../fixtures/v2-phone-more-page.mjs'

async function openMore(width) {
  const page = await openRoutedPage(entry, '/', { viewport: { width, height: 844 }, reducedMotion: 'reduce' })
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

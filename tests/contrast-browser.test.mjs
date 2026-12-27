import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage, openPage, settled } from './support/browser.mjs'
import { contrast } from './support/contrast.mjs'

// WCAG AA, on the colours as painted and with every application's brand: 4.5:1
// for text, 3:1 for what shows where the focus is.
const BRANDS = {
  cheat: '#e7e800', cook: '#5cbf6e', dash: '#f472b6', device: '#ef4444', family: '#8b9ef7', fitness: '#a3e635',
  health: '#fb7185', money: '#fbbf24', movie: '#a78bfa', steam: '#63e2b7', thing: '#ff7a1a', todo: '#d87557',
}

let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/form-access-page.mjs')
})
after(closeBrowser)

// A colour as [r, g, b, a] in 0–255: `color-mix()` computes to `color(srgb …)`.
const seen = `(value) => {
  const parts = value.match(/[\\d.e-]+/g).map(Number)
  return value.startsWith('color(') ? [...parts.slice(0, 3).map(one => one * 255), parts[3] ?? 1] : [parts[0], parts[1], parts[2], parts[3] ?? 1]
}`
const css = ([r, g, b, a = 1]) => `rgba(${r}, ${g}, ${b}, ${a})`
const over = (top, under) => [0, 1, 2].map(at => top[at] * top[3] + under[at] * (1 - top[3]))
const ratio = (top, under) => contrast(css(top), css(under))

test('what an empty field asks for is readable on every surface', { skip }, async () => {
  for (const surface of ['0', '1', 'raised', '2', 'raised-card']) {
    const found = await page.evaluate(([name, read]) => {
      const rgba = eval(read)
      document.querySelector('main').style.background = `var(--color-surface-${name})`
      const of = (element, what, pseudo) => rgba(getComputedStyle(element, pseudo)[what])
      const box = id => document.querySelector(id).closest('.ik-control') ?? document.querySelector(id)
      return {
        surface: of(document.querySelector('main'), 'backgroundColor'),
        date: [of(document.querySelector('.ik-date__placeholder'), 'color'), of(box('#date'), 'backgroundColor')],
        select: [of(document.querySelector('main .ik-select__value'), 'color'), of(box('#select'), 'backgroundColor')],
        combo: [of(document.querySelector('main .ik-combo__input'), 'color', '::placeholder'), of(document.querySelector('main .ik-combo__input').closest('.ik-control'), 'backgroundColor')],
      }
    }, [surface, seen])
    for (const field of ['date', 'select', 'combo']) {
      const [text, fill] = found[field]
      const got = ratio(text, over(fill, found.surface))
      assert.ok(got >= 4.5, `${field} on surface-${surface}: ${got.toFixed(2)}:1`)
    }
  }
})

test('the focus ring of a button and the edge of a field in hand show on every surface with every brand', { skip }, async () => {
  for (const [app, brand] of Object.entries(BRANDS)) {
    const found = await page.evaluate(([colour, read]) => {
      const rgba = eval(read)
      document.documentElement.style.setProperty('--color-brand', colour)
      const button = document.querySelector('#open')
      button.focus({ focusVisible: true })
      const ring = getComputedStyle(button)
      const outline = [ring.outlineStyle, ring.outlineWidth, rgba(ring.outlineColor)]
      document.querySelector('#page-search').focus()
      const control = document.querySelector('#page-search').closest('.ik-control')
      control.style.transition = 'none'
      const edge = rgba(getComputedStyle(control).boxShadow.match(/^(?:color|rgba?)\([^)]*\)/)[0])
      const surfaces = ['0', '1', 'raised', '2', 'raised-card'].map((name) => {
        document.querySelector('main').style.background = `var(--color-surface-${name})`
        return rgba(getComputedStyle(document.querySelector('main')).backgroundColor)
      })
      return { outline, edge, surfaces }
    }, [brand, seen])
    assert.deepEqual(found.outline.slice(0, 2), ['solid', '2px'])
    for (const surface of found.surfaces) {
      for (const [what, line] of [['ring', found.outline[2]], ['edge', found.edge]]) {
        const got = ratio(line, surface)
        assert.ok(got >= 3, `${app}'s ${what} on ${surface.slice(0, 3)}: ${got.toFixed(2)}:1`)
      }
    }
  }
})

for (const [what, selector, surfaces] of [
  ['the main button', '#save', ['0', '1', 'raised', '2', 'raised-card']],
  // The column picker's popup.
  ['a column\'s badge', '#badge', ['2']],
]) test(`${what} reads with every brand, and a brand that already does keeps its colour`, { skip }, async () => {
  for (const [app, brand] of Object.entries(BRANDS)) {
    const found = await page.evaluate(([colour, chosen, names]) => {
      document.documentElement.style.setProperty('--color-brand', colour)
      const element = document.querySelector(chosen)
      element.style.transition = 'none'
      const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      // The colours as painted, whatever space they compute in.
      const painted = (...layers) => {
        for (const layer of layers) {
          pixel.fillStyle = layer
          pixel.fillRect(0, 0, 1, 1)
        }
        return [...pixel.getImageData(0, 0, 1, 1).data].slice(0, 3)
      }
      const { color, backgroundColor } = getComputedStyle(element)
      return {
        text: painted(color),
        brand: painted(colour),
        fills: names.map((name) => {
          document.querySelector('main').style.background = `var(--color-surface-${name})`
          return painted(getComputedStyle(document.querySelector('main')).backgroundColor, backgroundColor)
        }),
      }
    }, [brand, selector, surfaces])
    for (const fill of found.fills) {
      const got = ratio(found.text, fill)
      assert.ok(got >= 4.5, `${app} on ${fill}: ${got.toFixed(2)}:1`)
    }
    if (found.fills.every(fill => ratio(found.brand, fill) >= 4.5)) assert.deepEqual(found.text, found.brand, app)
  }
})

for (const style of ['floating', 'docked']) {
  test(`the current tab's label and a tab's badge are readable in the ${style} phone bar with every brand`, { skip }, async () => {
    const html = `<!doctype html><link rel="stylesheet" href="core.css"><body style="margin:0"><div id="app"></div>
      <script>history.replaceState(null, '', '/maintenance${style === 'docked' ? '?style=docked' : ''}')</script>`
    const phone = await openDistPage(html, { entry: '../fixtures/v2-tab-label-fit-page.mjs', viewport: { width: 390, height: 760 }, reducedMotion: 'reduce' })
    await phone.waitForSelector('.ik-app-tabs__badge')
    for (const [app, brand] of Object.entries(BRANDS)) {
      await phone.evaluate(colour => document.querySelectorAll('html, .ik-app').forEach(one => one.style.setProperty('--color-brand', colour)), brand)
      await settled(phone, 50)
      const found = await phone.evaluate((read) => {
        const rgba = eval(read)
        const of = (selector, what) => rgba(getComputedStyle(document.querySelector(selector))[what])
        const pill = document.querySelector('.ik-app-tabs__indicator')
        return {
          label: of('.ik-app-tabs__tab--active .ik-app-tabs__label', 'color'),
          bar: of('.ik-app-tabs', 'backgroundColor'),
          // Docked, the tint is behind the icon only and the label is on the bar.
          pill: pill ? rgba(getComputedStyle(pill).backgroundColor) : null,
          badge: [of('.ik-app-tabs__badge', 'color'), of('.ik-app-tabs__badge', 'backgroundColor')],
        }
      }, seen)
      const label = ratio(found.label, found.pill ? over(found.pill, found.bar) : found.bar)
      assert.ok(label >= 4.5, `${app}'s label: ${label.toFixed(2)}:1`)
      const badge = ratio(...found.badge)
      assert.ok(badge >= 4.5, `badge: ${badge.toFixed(2)}:1`)
    }
    await phone.close()
  })
}

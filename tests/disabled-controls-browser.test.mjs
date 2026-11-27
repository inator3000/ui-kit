import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A disabled field control (a TextInput, a Select, a ComboBox) looks
// disabled: a sunken fill and muted value against an enabled one, no chevron,
// a not-allowed pointer, and a click that opens nothing. A disabled ComboBox
// that looked exactly like an enabled one (Default currency for a member who
// is no owner) read as broken. Its value stays readable: 4.5:1 or more on
// its own fill, in a dark and a light theme.
after(closeBrowser)

const KINDS = { input: '.ik-control__input', select: '.ik-select__value', combo: '.ik-combo__value' }

const measure = page => page.evaluate(kinds => {
  // Computed colours: rgb(), rgba() or color(srgb …) (what color-mix() gives).
  const parse = (value) => {
    const rgb = value.match(/^rgba?\(([^)]+)\)$/)
    if (rgb) {
      const [r, g, b, a = 1] = rgb[1].split(/[\s,/]+/).filter(Boolean).map(Number)
      return [r / 255, g / 255, b / 255, a]
    }
    const srgb = value.match(/^color\(srgb ([^)]+)\)$/)
    if (srgb) {
      const [r, g, b, a = 1] = srgb[1].split(/[\s/]+/).filter(Boolean).map(Number)
      return [r, g, b, a]
    }
    throw new Error(`a colour this test cannot read: ${value}`)
  }
  const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  // What is seen behind an element's text: its fill over its ancestors' down to an opaque one.
  const backdrop = (element) => {
    const layers = []
    for (let e = element; e; e = e.parentElement) {
      const colour = parse(getComputedStyle(e).backgroundColor)
      if (colour[3] > 0) layers.push(colour)
      if (colour[3] >= 1) break
    }
    return layers.reverse().reduce((under, layer) => over(layer, under), [1, 1, 1, 1])
  }
  const luminance = rgb => rgb.slice(0, 3).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
  const ratio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
  const out = {}
  for (const state of ['on', 'off']) {
    for (const [kind, text] of Object.entries(kinds)) {
      const control = document.querySelector(`#${state}-${kind} .ik-control`)
      const value = control.querySelector(text)
      const fill = backdrop(control)
      const ink = over(parse(getComputedStyle(value).color), fill)
      const box = control.getBoundingClientRect()
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      const chevron = control.querySelector('.ik-select__chevron, .ik-combo__chevron')
      out[`${state}-${kind}`] = {
        background: getComputedStyle(control).backgroundColor,
        colour: getComputedStyle(value).color,
        contrast: Math.round(ratio(ink, fill) * 100) / 100,
        cursor: getComputedStyle(hit).cursor,
        chevron: chevron ? chevron.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : null,
        ring: getComputedStyle(control).boxShadow,
      }
    }
  }
  return out
}, KINDS)

test('a disabled TextInput, Select and ComboBox differ from enabled ones in fill and value colour, without a chevron, under a not-allowed pointer', { skip }, async () => {
  const page = await openPage('../fixtures/disabled-controls-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForSelector('#off-combo .ik-combo')
  const m = await measure(page)
  await page.close()
  for (const kind of Object.keys(KINDS)) {
    const on = m[`on-${kind}`], off = m[`off-${kind}`]
    assert.notEqual(off.background, on.background, `${kind}: the same fill as an enabled one`)
    assert.notEqual(off.colour, on.colour, `${kind}: the same value colour as an enabled one`)
    assert.equal(off.cursor, 'not-allowed', `${kind}: pointer ${off.cursor}`)
    assert.notEqual(on.cursor, 'not-allowed', `${kind}: an enabled one is not-allowed`)
  }
  assert.deepEqual([m['on-select'].chevron, m['on-combo'].chevron], [true, true], 'an enabled one has its chevron')
  assert.deepEqual([m['off-select'].chevron, m['off-combo'].chevron], [false, false], 'a disabled one shows no chevron')
})

test('a disabled control\'s value reads at 4.5:1 or more on its fill, in a dark and a light theme', { skip }, async () => {
  const page = await openPage('../fixtures/disabled-controls-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForSelector('#off-combo .ik-combo')
  const dark = await measure(page)
  await page.evaluate(() => window.lightTheme())
  const light = await measure(page)
  await page.close()
  for (const [theme, m] of [['dark', dark], ['light', light]]) {
    for (const kind of Object.keys(KINDS)) {
      assert.ok(m[`off-${kind}`].contrast >= 4.5, `${theme} ${kind}: ${m[`off-${kind}`].contrast}:1`)
    }
  }
})

test('a click on a disabled Select or ComboBox opens no list and lights no ring', { skip }, async () => {
  const page = await openPage('../fixtures/disabled-controls-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForSelector('#off-combo .ik-combo')
  const before = await measure(page)
  // The middle, and the end where an enabled one has its chevron.
  const points = selector => page.$eval(selector, e => { const b = e.getBoundingClientRect(); return [[b.left + b.width / 2, b.top + b.height / 2], [b.right - 12, b.top + b.height / 2]] })
  for (const selector of ['#off-combo .ik-control', '#off-select .ik-control']) {
    for (const [x, y] of await points(selector)) await page.mouse.click(x, y)
  }
  await page.waitForTimeout(200)
  const after = await measure(page)
  const opened = await page.evaluate(() => ({
    combo: document.querySelectorAll('.ik-combo__list--open').length,
    select: document.querySelector('#off-select select').matches(':open'),
    focus: document.activeElement === document.body,
  }))
  await page.close()
  assert.deepEqual(opened, { combo: 0, select: false, focus: true })
  assert.equal(after['off-combo'].ring, before['off-combo'].ring)
  assert.equal(after['off-select'].ring, before['off-select'].ring)
})

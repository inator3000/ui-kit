import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A ghost button (`variant="ghost"`) is a text-like trigger in a heading or
// a bar: a saved search's "Custom search ▾", a selection bar's "Select all
// 249". It has no frame and no fill at rest, so it reads as part of the
// line it stands in rather than as a row's action; under the pointer it
// fills as a quiet button does, firmer while pressed and while its menu is
// open, with no frame of its own. It is exactly a quiet button's size, so
// an application swapping one look for the other moves nothing. Keyboard
// focus rings it, and disabled it is faded and does not react.
after(closeBrowser)

const SELECTORS = {
  'q-small': '#q-small',
  'g-small': '#g-small',
  'q-toolbar': '#q-toolbar',
  'g-toolbar': '#g-toolbar',
  'q-medium': '#q-medium',
  'g-medium': '#g-medium',
  'q-danger': '#q-danger',
  'g-danger': '#g-danger',
  'g-off': '#g-off',
  'menu-quiet': '.menu-quiet .ik-action-menu__trigger',
  'menu-ghost': '.menu-ghost .ik-action-menu__trigger',
  'select-all': '.ik-selection-bar__lead .ik-button',
}

const measure = page => page.evaluate((selectors) => {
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
  // What is seen behind an element: the fills of its ancestors down to an opaque one.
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
  const round = n => Math.round(n * 100) / 100
  const out = {}
  for (const [name, selector] of Object.entries(selectors)) {
    const button = document.querySelector(selector)
    if (!button) throw new Error(`no ${name} (${selector})`)
    const style = getComputedStyle(button)
    const ground = backdrop(button.parentElement)
    const fill = over(parse(style.backgroundColor), ground)
    const border = over(parse(style.borderTopColor), fill)
    const box = button.getBoundingClientRect()
    const icon = button.querySelector('.ik-button__icon svg')?.getBoundingClientRect()
    out[name] = {
      // The frame against what is around the button, and the button's own fill against it.
      frame: round(ratio(border, ground)),
      fill: round(ratio(fill, ground)),
      red: round(border[0] - border[1]),
      tint: round(fill[0] - fill[1]),
      background: style.backgroundColor,
      paint: `${style.borderTopColor} ${style.backgroundColor} ${style.color}`,
      opacity: Number(style.opacity),
      outline: `${style.outlineStyle} ${style.outlineWidth}`,
      size: [box.width, box.height].map(round),
      box: [box.left, box.top, box.width, box.height].map(round),
      icon: icon ? [icon.width, icon.height].map(round) : null,
    }
  }
  return out
}, SELECTORS)

const open = async () => {
  const page = await openPage('../fixtures/ghost-button-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForSelector('.menu-ghost .ik-action-menu__trigger')
  await page.waitForSelector('.ik-selection-bar__lead .ik-button')
  await page.waitForTimeout(300) // the selection bar's .18s slide in
  return page
}

const hoverEach = async (page, names) => {
  const out = {}
  for (const name of names) {
    await page.hover(SELECTORS[name])
    await page.waitForTimeout(250) // the buttons' colour transitions
    out[name] = (await measure(page))[name]
  }
  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)
  return out
}

test('a ghost button has no frame and no fill at rest, where a quiet one with the same words has its frame', { skip }, async () => {
  const page = await open()
  const m = await measure(page)
  await page.close()
  for (const name of ['g-small', 'g-toolbar', 'g-medium', 'g-danger', 'menu-ghost']) {
    assert.equal(m[name].frame, 1, `${name}: a frame of ${m[name].frame}:1 at rest (${m[name].paint})`)
    assert.equal(m[name].fill, 1, `${name}: a fill of ${m[name].fill}:1 at rest (${m[name].paint})`)
  }
  for (const name of ['q-small', 'q-toolbar', 'q-medium', 'menu-quiet']) {
    assert.ok(m[name].frame >= 1.5, `${name}: the quiet beside it has a frame of only ${m[name].frame}:1`)
  }
  assert.ok(m['g-danger'].red < 0.05, `g-danger: red at rest (${m['g-danger'].paint})`)
})

test('a ghost button is the size of a quiet one with the same words, at each size and as a menu trigger', { skip }, async () => {
  const page = await open()
  const m = await measure(page)
  await page.close()
  for (const [quiet, ghost] of [['q-small', 'g-small'], ['q-toolbar', 'g-toolbar'], ['q-medium', 'g-medium'], ['q-danger', 'g-danger'], ['menu-quiet', 'menu-ghost']]) {
    assert.deepEqual(m[ghost].size, m[quiet].size, `${ghost} ${m[ghost].size} against ${quiet} ${m[quiet].size}`)
  }
  // The menu trigger keeps its chevron, the 16px glyph of any button's #icon.
  assert.deepEqual(m['menu-ghost'].icon, [16, 16], `menu-ghost: chevron ${m['menu-ghost'].icon}`)
})

test('under the pointer a ghost button fills as a quiet one does, with no frame of its own; pressed firmer, the box unmoved', { skip }, async () => {
  const page = await open()
  const rest = await measure(page)
  const hovered = await hoverEach(page, ['q-small', 'g-small', 'g-toolbar', 'g-medium', 'q-danger', 'g-danger', 'menu-ghost'])
  await page.hover('#g-small')
  await page.mouse.down()
  await page.waitForTimeout(250)
  const pressed = (await measure(page))['g-small']
  await page.mouse.up()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)
  const back = await measure(page)
  await page.close()
  for (const name of ['g-small', 'g-toolbar', 'g-medium', 'g-danger', 'menu-ghost']) {
    assert.ok(hovered[name].fill > rest[name].fill, `${name}: hover fill ${hovered[name].fill}:1 against rest ${rest[name].fill}:1`)
    // The fill shows through the transparent border; a frame of its own would be firmer than the fill.
    assert.ok(hovered[name].frame <= hovered[name].fill, `${name}: hovered, a frame of ${hovered[name].frame}:1 on a fill of ${hovered[name].fill}:1`)
    assert.deepEqual(hovered[name].box, rest[name].box, `${name}: its box moved or resized under the pointer`)
  }
  assert.equal(hovered['g-small'].background, hovered['q-small'].background, 'a hovered ghost is not filled as a hovered quiet one is')
  assert.equal(hovered['g-danger'].background, hovered['q-danger'].background, 'a hovered red ghost is not filled as a hovered red quiet one is')
  assert.ok(hovered['g-danger'].tint > 0.05, `g-danger: hovered, not red (${hovered['g-danger'].paint})`)
  assert.ok(pressed.fill > hovered['g-small'].fill, `g-small: pressed ${pressed.fill}:1, hovered ${hovered['g-small'].fill}:1`)
  assert.ok(pressed.frame <= pressed.fill, `g-small: pressed, a frame of ${pressed.frame}:1 on a fill of ${pressed.fill}:1`)
  assert.deepEqual(back, rest, 'leaving puts every button back as it was')
})

test('a ghost menu trigger stays filled while its menu is open and goes back when it closes', { skip }, async () => {
  const page = await open()
  const rest = (await measure(page))['menu-ghost']
  await page.click(SELECTORS['menu-ghost'])
  await page.waitForSelector('.menu-ghost .ik-action-menu__trigger[aria-expanded="true"]')
  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)
  const opened = (await measure(page))['menu-ghost']
  await page.keyboard.press('Escape')
  await page.waitForSelector('.menu-ghost .ik-action-menu__trigger[aria-expanded="false"]')
  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)
  const closed = (await measure(page))['menu-ghost']
  await page.close()
  assert.ok(opened.fill > rest.fill, `open: a fill of ${opened.fill}:1, at rest ${rest.fill}:1`)
  assert.ok(opened.frame <= opened.fill, `open: a frame of ${opened.frame}:1 on a fill of ${opened.fill}:1`)
  assert.deepEqual(opened.box, rest.box, 'the trigger resized while its menu was open')
  assert.equal(closed.fill, rest.fill, 'closed, the trigger keeps the open fill')
})

test('keyboard focus rings a ghost button; a disabled one is faded and does not react to the pointer', { skip }, async () => {
  const page = await open()
  const rest = await measure(page)
  await page.focus('#g-medium')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab') // focus from the keyboard: :focus-visible
  const focused = (await measure(page))['g-medium']
  await page.hover('#g-off', { force: true })
  await page.waitForTimeout(250)
  const offHovered = (await measure(page))['g-off']
  await page.close()
  assert.equal(focused.outline, 'solid 2px', `g-medium: focused from the keyboard, outline ${focused.outline}`)
  assert.ok(rest['g-off'].opacity < 0.6, `disabled at opacity ${rest['g-off'].opacity}`)
  assert.equal(rest['g-off'].frame, 1, `disabled: a frame of ${rest['g-off'].frame}:1`)
  assert.equal(offHovered.paint, rest['g-off'].paint, 'a disabled ghost reacts to the pointer')
})

test('a selection bar\'s Select all is a ghost: no frame at rest, filled under the pointer', { skip }, async () => {
  const page = await open()
  const rest = (await measure(page))['select-all']
  const look = await page.$eval(SELECTORS['select-all'], e => [...e.classList].filter(c => /^ik-button--(primary|soft|quiet|ghost)$/.test(c)))
  const text = await page.$eval(SELECTORS['select-all'], e => e.textContent.trim())
  const hovered = (await hoverEach(page, ['select-all']))['select-all']
  await page.close()
  assert.equal(text, 'Select all 249')
  assert.deepEqual(look, ['ik-button--ghost'])
  assert.equal(rest.frame, 1, `Select all: a frame of ${rest.frame}:1 at rest (${rest.paint})`)
  assert.ok(hovered.fill > rest.fill, `Select all: hover fill ${hovered.fill}:1 against rest ${rest.fill}:1`)
})

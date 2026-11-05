import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The glass tokens' contract, as computed styles: a glass surface keeps
// --inator-glass-mix of --color-surface-1 and blurs what is under it, and a
// container that sets --inator-glass-mix / --inator-glass-filter moves every
// surface inside it (the background and the filter are computed on the
// surface, not resolved once on :root). A hovered glass button and a pressed
// glass control change their fill; on a touch screen a tap leaves no hover
// fill behind. Color mixing, backdrop-filter and media queries, so Chromium.
let page
let touch
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/glass-page.mjs')
  touch = await openPage('../fixtures/glass-page.mjs', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

/** The alpha of a computed colour, `rgba(…)` or `color(srgb … / a)`. */
function alpha(color) {
  const slash = color.match(/\/\s*([\d.]+)\s*\)$/)
  if (slash) return Number(slash[1])
  const rgba = color.match(/^rgba\((?:[^,]+,){3}\s*([\d.]+)\)$/)
  if (rgba) return Number(rgba[1])
  return /^(rgb|color)\(/.test(color) ? 1 : Number.NaN
}

const style = (set, part, on = page) => on.evaluate(([set, part]) => {
  const computed = getComputedStyle(document.querySelector(`#${set} [data-part="${part}"]`))
  return {
    background: computed.backgroundColor,
    border: computed.borderTopColor,
    borderWidth: computed.borderTopWidth,
    filter: computed.backdropFilter,
    shadow: computed.boxShadow,
  }
}, [set, part])

const token = (name, on = page) => on.evaluate((name) => {
  const computed = getComputedStyle(document.querySelector(`[data-token="${name}"]`))
  return name.startsWith('control') ? computed.backgroundColor : computed.borderTopColor
}, name)

async function hovered(set, part) {
  await page.hover(`#${set} [data-part="${part}"]`)
  const result = await style(set, part)
  await page.mouse.move(0, 0)
  return result
}

test('by default a glass surface keeps 88 % of surface-1 and blurs by 16px', { skip }, async () => {
  for (const part of ['surface', 'button']) {
    const glass = await style('defaults', part)
    assert.equal(alpha(glass.background), 0.88, `${part}: ${glass.background}`)
    assert.equal(glass.filter, 'blur(16px)', part)
    assert.equal(glass.border, await token('border'), part)
    assert.equal(glass.borderWidth, '1px', part)
    assert.notEqual(glass.shadow, 'none', part)
  }
})

test('a container\'s mix and filter reach every glass surface inside it', { skip }, async () => {
  for (const part of ['surface', 'button']) {
    const glass = await style('scoped', part)
    assert.equal(alpha(glass.background), 0.55, `${part}: ${glass.background}`)
    assert.match(glass.filter, /^blur\(20px\) saturate\((160%|1\.6)\)$/, part)
  }
})

test('a hovered glass button takes the strong border and 6 points more of the surface', { skip }, async () => {
  const strong = await token('border-strong')
  assert.notEqual(strong, await token('border'))
  for (const [set, rest, hover] of [['defaults', 0.88, 0.94], ['scoped', 0.55, 0.61], ['dense', 0.98, 1]]) {
    assert.equal(alpha((await style(set, 'button')).background), rest, set)
    const glass = await hovered(set, 'button')
    assert.equal(glass.border, strong, set)
    assert.equal(alpha(glass.background), hover, `${set}: ${glass.background}`)
  }
  // A glass surface that is not a button or a link does not answer a hover.
  assert.equal(alpha((await hovered('defaults', 'surface')).background), 0.88)
})

test('a pressed glass control gets the pressed fill', { skip }, async () => {
  const rest = await style('defaults', 'control')
  const pressed = await style('defaults', 'pressed')
  assert.equal(rest.background, await token('control'))
  assert.equal(pressed.background, await token('control-pressed'))
  assert.notEqual(pressed.background, rest.background)
  assert.equal(rest.border, await token('border'))
  assert.equal((await hovered('defaults', 'control')).border, await token('border-strong'))
})

test('on a touch screen a tapped glass button or control keeps its resting fill and border', { skip }, async () => {
  for (const [set, part] of [['scoped', 'button'], ['defaults', 'button'], ['defaults', 'control']]) {
    const rest = await style(set, part, touch)
    await touch.tap(`#${set} [data-part="${part}"]`)
    const tapped = await style(set, part, touch)
    assert.equal(tapped.background, rest.background, `${set} ${part}`)
    assert.equal(tapped.border, await token('border', touch), `${set} ${part}`)
  }
})

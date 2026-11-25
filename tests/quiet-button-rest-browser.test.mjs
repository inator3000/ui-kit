import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A quiet button (Unlink, Remove beside a row's main action) reads as a
// button before the pointer reaches it: at rest it has a frame that stands
// out from the card it sits on, in a dark and a light theme. Without one,
// "Remove" was bold text on the card until hovered. Hover still changes
// it (a neutral or a red tint), the frame is there in both states so the
// button keeps its size, and a disabled one stays faded. One shown as its
// icon alone (a row's ⋮) keeps no frame: the glyph reads as a control, and
// PageHeader promises its ⋮ no frame at rest.
after(closeBrowser)

const IDS = ['rename', 'unlink', 'remove', 'off', 'more', 'drop']

const measure = page => page.evaluate((ids) => {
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
  for (const id of ids) {
    const button = document.getElementById(id)
    const style = getComputedStyle(button)
    const card = backdrop(button.parentElement)
    const fill = over(parse(style.backgroundColor), card)
    const opacity = Number(style.opacity)
    // A faded (disabled) button shows its frame through its opacity.
    const border = over([...over(parse(style.borderTopColor), fill).slice(0, 3), opacity], card)
    const box = button.getBoundingClientRect()
    out[id] = {
      // The frame against the card around the button, and the button's own fill against it.
      frame: round(ratio(border, card)),
      // How much redder than green the frame is as seen: a red tint's frame is red, not grey.
      red: round(border[0] - border[1]),
      fill: round(ratio(fill, card)),
      paint: `${style.borderTopColor} ${style.backgroundColor} ${style.color}`,
      borderWidth: style.borderTopWidth,
      opacity,
      box: [box.left, box.top, box.width, box.height].map(round),
    }
  }
  return out
}, IDS)

const open = () => openPage('../fixtures/quiet-button-rest-page.mjs', { viewport: { width: 1280, height: 800 } })

test('a quiet button at rest has a frame that stands out from its card, in a dark and a light theme', { skip }, async () => {
  const page = await open()
  await page.waitForSelector('#remove')
  const dark = await measure(page)
  await page.evaluate(() => window.lightTheme())
  await page.waitForTimeout(300) // the buttons' colour transitions
  const light = await measure(page)
  await page.close()
  for (const [theme, m] of [['dark', dark], ['light', light]]) {
    for (const id of ['rename', 'unlink', 'remove']) {
      // 1.5:1 or more: the kit's lines that must be seen on a surface (a
      // sheet's divider, a popup's) are about 1.65:1; the card's own border is about 1.2:1.
      assert.ok(m[id].frame >= 1.5, `${theme} ${id}: a frame of ${m[id].frame}:1 on its card`)
      assert.equal(m[id].borderWidth, '1px', `${theme} ${id}: border ${m[id].borderWidth}`)
    }
  }
})

test('hovering a quiet button still changes its look, and its frame keeps its size', { skip }, async () => {
  const page = await open()
  await page.waitForSelector('#remove')
  const rest = await measure(page)
  const hovered = {}
  for (const id of ['rename', 'unlink', 'remove']) {
    await page.hover(`#${id}`)
    await page.waitForTimeout(250)
    hovered[id] = (await measure(page))[id]
  }
  // Pressed (held): firmer still, the same box.
  await page.hover('#remove')
  await page.mouse.down()
  await page.waitForTimeout(250)
  const pressed = (await measure(page)).remove
  await page.mouse.up()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)
  const back = await measure(page)
  await page.close()
  for (const id of ['rename', 'unlink', 'remove']) {
    assert.notEqual(hovered[id].paint, rest[id].paint, `${id}: hover looks like rest`)
    assert.ok(hovered[id].fill > rest[id].fill, `${id}: hover fill ${hovered[id].fill}:1 against rest ${rest[id].fill}:1 on the card`)
    assert.deepEqual(hovered[id].box, rest[id].box, `${id}: its box moved or resized under the pointer`)
    assert.ok(hovered[id].frame >= 1.5, `${id}: hovered, a frame of ${hovered[id].frame}:1`)
  }
  for (const id of ['unlink', 'remove']) {
    assert.ok(hovered[id].red > 0.15, `${id}: a hovered red button in a grey frame (${hovered[id].paint})`)
  }
  assert.ok(rest.remove.red < 0.05, `remove: red at rest (${rest.remove.paint})`)
  assert.ok(pressed.fill > hovered.remove.fill, `remove: pressed ${pressed.fill}:1, hovered ${hovered.remove.fill}:1`)
  assert.ok(pressed.red > 0.15, `remove: pressed in a grey frame (${pressed.paint})`)
  assert.deepEqual(back, rest, 'leaving the row puts every button back as it was')
})

test('on a touch screen, where nothing hovers, a red quiet button held down is red in its frame as well as its fill', { skip }, async () => {
  const page = await openPage('../fixtures/quiet-button-rest-page.mjs', { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })
  await page.waitForSelector('#remove')
  const rest = (await measure(page)).remove
  const box = await page.$eval('#remove', e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] })
  await page.mouse.move(...box)
  await page.mouse.down()
  await page.waitForTimeout(250)
  const pressed = (await measure(page)).remove
  await page.mouse.up()
  await page.close()
  assert.ok(pressed.fill > rest.fill, `remove: pressed ${pressed.fill}:1, at rest ${rest.fill}:1`)
  assert.ok(pressed.red > 0.15, `remove: pressed in a grey frame (${pressed.paint})`)
})

test('a disabled quiet button stays faded, at rest and under the pointer', { skip }, async () => {
  const page = await open()
  await page.waitForSelector('#off')
  const rest = await measure(page)
  await page.hover('#off', { force: true })
  await page.waitForTimeout(250)
  const hovered = await measure(page)
  await page.close()
  assert.ok(rest.off.opacity < 0.6, `disabled at opacity ${rest.off.opacity}`)
  assert.ok(rest.off.frame < rest.remove.frame, `a disabled frame of ${rest.off.frame}:1, an enabled one ${rest.remove.frame}:1`)
  assert.equal(hovered.off.paint, rest.off.paint, 'a disabled one reacts to the pointer')
})

test('a quiet button shown as its icon alone has no frame, at rest or under the pointer', { skip }, async () => {
  const page = await open()
  await page.waitForSelector('#drop')
  const rest = await measure(page)
  const hovered = {}
  for (const id of ['more', 'drop']) {
    await page.hover(`#${id}`)
    await page.waitForTimeout(250)
    hovered[id] = (await measure(page))[id]
  }
  await page.close()
  for (const id of ['more', 'drop']) {
    assert.equal(rest[id].frame, 1, `${id}: a frame of ${rest[id].frame}:1 at rest`)
    assert.ok(hovered[id].fill > rest[id].fill, `${id}: no tint under the pointer`)
    // The tint shows through the transparent border; a frame of its own would be firmer than the fill.
    assert.ok(hovered[id].frame <= hovered[id].fill, `${id}: hovered, a frame of ${hovered[id].frame}:1 on a fill of ${hovered[id].fill}:1`)
  }
})

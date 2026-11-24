import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 AvatarCropDialog in a browser (fixtures/v2-avatar-crop-page.mjs).
// The square moves with the arrows and grows and shrinks with + and −,
// also after the mouse has been on the picture: a press there kept the
// square from taking the focus back, and the keys did nothing (Misaka on
// thinginator). Nothing about the keys is written under the picture; a
// screen reader hears them in the square's name. The previews show the
// picture at full brightness, the dimming only round the square: it once
// spread over the whole dialog body (Misaka: "the preview looks dimmed").
// The dimming darkens without a tint: it was a warm brown. Every preview is
// round, as a person's picture is everywhere.
after(closeBrowser)

let page
beforeEach(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-avatar-crop-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => window.openCrop())
})
afterEach(async () => {
  await page?.close()
  page = undefined
})

const square = () => page.$eval('.ik-avatar-crop__box', node => node.getBoundingClientRect().toJSON())

/** A press beside the picture (on the previews): the dialog has the focus, not the square. */
async function pressBeside() {
  const previews = await page.$eval('.ik-avatar-crop__previews', node => node.getBoundingClientRect().toJSON())
  await page.mouse.click(previews.x + 2, previews.y + previews.height / 2)
  assert.ok(!(await page.evaluate(() => document.activeElement?.matches('.ik-avatar-crop__box'))), 'the square lost the focus')
}

/** Press beside the picture, then the square, as a mouse user does before reaching for the keys. */
async function pointAtSquare() {
  await pressBeside()
  const box = await square()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

test('after the mouse, the arrows move the square and the crop saved follows it', { skip }, async () => {
  await pointAtSquare()
  const from = await square()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  const to = await square()
  assert.ok(to.x > from.x + 1, `right: ${from.x} → ${to.x}`)
  assert.ok(to.y < from.y - 1, `up: ${from.y} → ${to.y}`)
  assert.ok(Math.abs(to.width - from.width) < 0.5, 'the same size')
  await page.getByRole('button', { name: 'Save picture' }).click()
  const [crop] = await page.evaluate(() => window.sent)
  // 600×400 picture; the square starts at 320 px a side in the middle.
  assert.ok(crop.x * 600 > 140, `saved further right than the start: ${JSON.stringify(crop)}`)
  assert.ok(crop.y * 400 < 40, `saved higher than the start: ${JSON.stringify(crop)}`)
})

test('a press on the picture outside the square gives the arrows to the square', { skip }, async () => {
  await page.getByRole('button', { name: 'Cancel' }).focus()
  const stage = await page.$eval('.ik-avatar-crop__stage', node => node.getBoundingClientRect().toJSON())
  await page.mouse.click(stage.x + 4, stage.y + 4)
  const from = await square()
  await page.keyboard.press('ArrowLeft')
  const to = await square()
  assert.ok(to.x < from.x - 1, `left: ${from.x} → ${to.x}`)
})

test('after a corner is dragged, + grows the square and − shrinks it', { skip }, async () => {
  const box = await square()
  await pressBeside()
  const grip = await page.$eval('.ik-avatar-crop__grip--se', node => node.getBoundingClientRect().toJSON())
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x - 40, grip.y - 40, { steps: 4 })
  await page.mouse.up()
  const dragged = await square()
  assert.ok(dragged.width < box.width - 20, 'the drag made it smaller')
  await page.keyboard.press('+')
  const grown = await square()
  assert.ok(grown.width > dragged.width + 1, `+: ${dragged.width} → ${grown.width}`)
  await page.keyboard.press('-')
  await page.keyboard.press('-')
  const shrunk = await square()
  assert.ok(shrunk.width < grown.width - 1, `−: ${grown.width} → ${shrunk.width}`)
})

test('no key hint is written in the dialog; the square names its keys to a screen reader', { skip }, async () => {
  const text = await page.locator('dialog.ik-modal[open]').innerText()
  assert.doesNotMatch(text, /arrow|keyboard|drag/i)
  assert.ok(await page.getByRole('group', { name: /Arrows move it, plus and minus resize it/ }).isVisible())
})

/** The colour drawn at each point (CSS px), read off a screenshot. */
async function colours(points) {
  const png = (await page.screenshot()).toString('base64')
  return page.evaluate(async ({ png, points }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const scale = image.width / innerWidth
    return points.map(([x, y]) => [...context.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data.slice(0, 3)])
  }, { png, points })
}

for (const [where, viewport] of [['wide', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  test(`${where}: the previews are as bright as the picture; only the picture round the square is dimmed`, { skip }, async () => {
    if (where === 'phone') {
      await page.close()
      page = await openPage('../fixtures/v2-avatar-crop-page.mjs', { viewport, isMobile: true, hasTouch: true })
      await page.evaluate(() => window.openCrop())
    }
    const colour = await page.evaluate(() => window.COLOUR)
    const shots = await page.$$eval('.ik-avatar-crop__shot', nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
    const box = await square()
    const stage = await page.$eval('.ik-avatar-crop__stage', node => node.getBoundingClientRect().toJSON())
    assert.equal(shots.length, 3)
    const drawn = await colours([
      ...shots.map(shot => [shot.x + shot.width / 2, shot.y + shot.height / 2]),
      [box.x + box.width / 2, box.y + box.height / 2],
      [stage.x + 6, stage.y + stage.height / 2],
    ])
    const inside = drawn.slice(0, 4)
    const outside = drawn[4]
    inside.forEach((rgb, place) => {
      rgb.forEach((channel, i) => assert.ok(Math.abs(channel - colour[i]) <= 6, `${place < 3 ? `preview ${place + 1}` : 'inside the square'}: ${rgb} for ${colour}`))
    })
    outside.forEach((channel, i) => assert.ok(channel < colour[i] * 0.7, `outside the square dimmed: ${outside} for ${colour}`))
  })
}

test('the picture round the square is darkened, not tinted: a grey picture stays grey', { skip }, async () => {
  const grey = [128, 128, 128]
  await page.evaluate(colour => window.openCrop(colour), grey)
  const stage = await page.$eval('.ik-avatar-crop__stage', node => node.getBoundingClientRect().toJSON())
  const [outside] = await colours([[stage.x + 6, stage.y + stage.height / 2]])
  assert.ok(outside[0] < 100, `dimmed: ${outside}`)
  assert.ok(Math.max(...outside) - Math.min(...outside) <= 1, `no tint: ${outside}`)
})

test("every preview is round: a person's picture is round wherever it is shown", { skip }, async () => {
  const shapes = await page.$$eval('.ik-avatar-crop__shot', nodes => nodes.map(node => {
    const { width } = node.getBoundingClientRect()
    return { width, radius: parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, percent: getComputedStyle(node).borderTopLeftRadius }
  }))
  assert.equal(shapes.length, 3)
  for (const shape of shapes) {
    const radius = shape.percent.endsWith('%') ? shape.width * parseFloat(shape.percent) / 100 : shape.radius
    assert.ok(radius >= shape.width / 2 - 0.5, `round: ${JSON.stringify(shape)}`)
  }
})

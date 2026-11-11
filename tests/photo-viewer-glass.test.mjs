import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// PhotoViewer's chrome is glass, and its text stays readable: at least
// 4.5:1 (WCAG AA) against what is really painted behind it, over a light
// and over a dark photo. Measured on the rendered pixels in Chromium.
let pages
before(async () => {
  if (skip) return
  pages = {
    desktop: await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 1280, height: 800 } }),
    phone: await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true }),
  }
})
after(closeBrowser)

const luminance = rgb => {
  const [r, g, b] = rgb.map(value => {
    const channel = value / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** The surfaces' text colours and a point of each surface with no text on it, once the viewer has faded in. */
async function spots(page) {
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.inator-photo-viewer')).opacity === '1')
  return page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    const colour = selector => [...document.querySelectorAll(selector)].map(element => getComputedStyle(element).color)
    const counter = box('.inator-photo-viewer__counter')
    const bar = box('.inator-photo-viewer__bar')
    const info = box('.inator-photo-viewer__info')
    return {
      bar: { x: counter.right + 6, y: bar.top + bar.height / 2 + 6, text: colour('.inator-photo-viewer__counter, .inator-photo-viewer__percent') },
      info: {
        x: info.left + 6,
        y: info.top + 9,
        text: colour('.inator-photo-viewer__title, .inator-photo-viewer__meta, .inator-photo-viewer__description'),
      },
    }
  })
}

/** The painted colour at each point, from a screenshot of the page. */
async function painted(page, points) {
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
    return points.map(({ x, y }) => [...context.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3)])
  }, { png, points })
}

const rgb = css => css.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number)

for (const name of ['desktop', 'phone']) {
  test(`${name}: the chrome's text keeps 4.5:1 over a light and over a dark photo`, { skip }, async () => {
    const page = pages[name]
    for (const colour of ['#f4f4f4', '#ffffff', '#080808']) {
      await page.evaluate(colour => window.show({ colour }), colour)
      const where = await spots(page)
      const [bar, info] = await painted(page, [where.bar, where.info])
      for (const [surface, behind, texts] of [['bar', bar, where.bar.text], ['info', info, where.info.text]]) {
        assert.ok(texts.length, `${surface} has text`)
        for (const text of texts) {
          const ratio = contrast(rgb(text), behind)
          assert.ok(ratio >= 4.5, `${name} ${surface} over ${colour}: ${text} on rgb(${behind}) is ${ratio.toFixed(2)}:1`)
        }
      }
    }
  })
}

// No blurred copy of the photo behind the phone's row and info since 1.51.0
// (Misaka: over a cut-out photo it was a grey smudge): what is under the
// glass is the panel's own surface, the same over a red photo as over a blue one.
test('phone: the row and the info stand on the panel\'s surface, whatever the photo\'s colour', { skip }, async () => {
  const page = pages.phone
  const seen = []
  for (const colour of ['#e03030', '#3050e0']) {
    await page.evaluate(colour => window.show({ colour }), colour)
    const where = await spots(page)
    seen.push(await painted(page, [where.bar, where.info]))
  }
  for (const [place, surface] of ['bar', 'info'].entries()) {
    const [red, blue] = [seen[0][place], seen[1][place]]
    assert.ok(red.every((channel, at) => Math.abs(channel - blue[at]) <= 3), `${surface}: rgb(${red}) over red, rgb(${blue}) over blue`)
  }
})

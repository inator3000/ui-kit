import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The sign-in backdrop's art belongs to the application, the frame to the
// kit (Misaka 19723): an app draws its art in AuthBackdrop's default slot
// and it shows exactly as the kit's own arts do — as faint, as tilted, the
// stronger line strength on request, behind the card, out of the pointer's
// way, still for a reader who asks for less motion. The deprecated variants
// keep working. The "built by" credit under the card keeps 4.5:1 (WCAG AA)
// against what is really painted behind it. Measured in Chromium.
const viewports = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } }
let pages
before(async () => {
  if (skip) return
  pages = {
    desktop: await openPage('../fixtures/auth-backdrop-page.mjs', { viewport: viewports.desktop }),
    phone: await openPage('../fixtures/auth-backdrop-page.mjs', { viewport: viewports.phone, hasTouch: true }),
    still: await openPage('../fixtures/auth-backdrop-page.mjs', { viewport: viewports.desktop, reducedMotion: 'reduce' }),
  }
})
after(closeBrowser)

/** Opacity and transform of the box the art is drawn in. */
const frameOf = (page, selector) => page.evaluate((selector) => {
  const box = document.querySelector(selector)
  const style = getComputedStyle(box)
  return { opacity: style.opacity, transform: style.transform }
}, selector)

for (const name of ['desktop', 'phone']) {
  test(`${name}: the app's art is as faint and as tilted as the kit's own field art`, { skip }, async () => {
    const page = pages[name]
    await page.evaluate(() => window.show({ variant: 'money' }))
    const kit = await frameOf(page, '.ak-auth-backdrop__money')
    await page.evaluate(() => window.show({ appArt: true }))
    const app = await page.evaluate(() => {
      const art = document.querySelector('[data-app-art]')
      const style = getComputedStyle(art.parentElement)
      const field = art.parentElement.getBoundingClientRect()
      const box = art.getBoundingClientRect()
      return { opacity: style.opacity, transform: style.transform, fills: box.width === field.width && box.height === field.height }
    })
    assert.equal(app.opacity, kit.opacity)
    assert.equal(app.transform, kit.transform)
    assert.notEqual(app.transform, 'none')
    assert.ok(app.fills, 'the art fills the field box')
  })

  test(`${name}: art="lines" shows line art at the kit's line strength`, { skip }, async () => {
    const page = pages[name]
    await page.evaluate(() => window.show({ variant: 'netrun' }))
    const kit = await frameOf(page, '.ak-auth-backdrop__network')
    await page.evaluate(() => window.show({ appArt: true, art: 'lines' }))
    const app = await page.evaluate(() => getComputedStyle(document.querySelector('[data-app-art]').parentElement).opacity)
    await page.evaluate(() => window.show({ appArt: true }))
    const field = await page.evaluate(() => getComputedStyle(document.querySelector('[data-app-art]').parentElement).opacity)
    assert.equal(app, kit.opacity)
    assert.ok(Number(app) > Number(field), `lines ${app} is stronger than the field ${field}`)
  })

  test(`${name}: the app's art sits behind the card, hidden from assistive tech and the pointer`, { skip }, async () => {
    const page = pages[name]
    await page.evaluate(() => window.show({ appArt: true }))
    const seen = await page.evaluate(() => {
      const art = document.querySelector('[data-app-art]')
      const form = document.querySelector('#form').getBoundingClientRect()
      const ring = [...art.querySelectorAll('i')].map(i => i.getBoundingClientRect())
        .find(box => box.top > 0 && box.left > 0 && box.right < innerWidth && (box.bottom < form.top - 80 || box.top > form.bottom + 80))
      return {
        hidden: Boolean(art.closest('[aria-hidden="true"]')),
        onForm: document.elementFromPoint(form.left + form.width / 2, form.top + form.height / 2)?.id,
        onRing: art.contains(document.elementFromPoint(ring.left + ring.width / 2, ring.top + 3)),
      }
    })
    assert.deepEqual(seen, { hidden: true, onForm: 'form', onRing: false })
  })
}

test('the app\'s art holds still when the reader asks for less motion', { skip }, async () => {
  await pages.desktop.evaluate(() => window.show({ appArt: true, animated: true }))
  assert.ok(await pages.desktop.evaluate(() => document.getAnimations().length) > 0, 'the fixture art animates')
  await pages.still.evaluate(() => window.show({ appArt: true, animated: true }))
  assert.equal(await pages.still.evaluate(() => document.getAnimations().length), 0)
})

test('the deprecated variants still draw the kit\'s art, and no backdrop is drawn without one', { skip }, async () => {
  const page = pages.desktop
  await page.evaluate(() => window.show({ variant: 'money' }))
  assert.match(await page.evaluate(() => document.querySelector('.ak-auth-backdrop').textContent), /₴/)
  await page.evaluate(() => window.show({}))
  assert.equal(await page.evaluate(() => document.querySelectorAll('.ak-auth-backdrop').length), 0)
})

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
const rgb = css => css.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number)

/** The credit's text colour and the painted colour just left and right of its "built by" words. */
async function credit(page) {
  const spot = await page.evaluate(() => {
    const line = [...document.querySelectorAll('.inator-brand-footer div')].find(div => div.textContent.includes('built by'))
    const words = document.createRange()
    words.selectNodeContents(line)
    const box = words.getBoundingClientRect()
    const y = box.top + box.height / 2
    return { text: getComputedStyle(line).color, points: [{ x: box.left - 6, y }, { x: box.right + 6, y }] }
  })
  const png = (await page.screenshot()).toString('base64')
  const painted = await page.evaluate(async ({ png, points }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    return points.map(({ x, y }) => [...context.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3)])
  }, { png, points: spot.points })
  return painted.map(background => contrast(rgb(spot.text), background))
}

for (const name of ['desktop', 'phone']) {
  for (const [label, scene] of [['no backdrop', {}], ['the app\'s art', { appArt: true }], ['a kit variant', { variant: 'money' }]]) {
    test(`${name}, ${label}: the "built by" credit keeps 4.5:1`, { skip }, async () => {
      await pages[name].evaluate(next => window.show(next), scene)
      for (const ratio of await credit(pages[name])) assert.ok(ratio >= 4.5, `contrast ${ratio.toFixed(2)}:1`)
    })
  }
}

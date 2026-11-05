import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The sign-in backdrop's art belongs to the application, the frame to the
// kit (Misaka 19723): an app draws its art in AuthBackdrop's default slot
// and it shows exactly as the kit's own arts do — as faint, as tilted, the
// line art drawn like the kit's line variants on request, behind the card,
// out of the pointer's way, still for a reader who asks for less motion. The
// deprecated variants keep working. Measured in Chromium.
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

/** Opacity, transform and place of the box the art is drawn in. */
const frameOf = (page, selector) => page.evaluate((selector) => {
  const box = document.querySelector(selector)
  const style = getComputedStyle(box)
  const { left, top, width, height } = box.getBoundingClientRect()
  return { opacity: style.opacity, transform: style.transform, box: [left, top, width, height].map(Math.round) }
}, selector)
const appFrame = page => frameOf(page, '[data-app-art]')
  .then(async art => ({ ...(await frameOf(page, '.ak-auth-backdrop > :has(> [data-app-art])')), fills: art.box }))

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

  for (const [art, variant, selector] of [['lines', 'netrun', '.ak-auth-backdrop__network'], ['trace', 'health', '.ak-auth-backdrop__trace']]) {
    test(`${name}: art="${art}" draws line art as the ${variant} variant draws its own`, { skip }, async () => {
      const page = pages[name]
      await page.evaluate(variant => window.show({ variant }), variant)
      const kit = await frameOf(page, selector)
      await page.evaluate(art => window.show({ appArt: true, art }), art)
      const { fills, ...app } = await appFrame(page)
      assert.deepEqual(app, kit)
      assert.deepEqual(fills, kit.box, 'the art fills the box')
    })
  }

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

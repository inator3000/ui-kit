import { fileURLToPath } from 'node:url'
import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// The desktop sidebar's text (the nav, the account, the version and "built
// by" under it) is drawn the same whatever the page beside it holds. A page
// with a frosted chip whose `backdrop-filter` has a colour filter in it (a
// photo tile's badge, `blur(6px) saturate(120%)`) used to move the sidebar,
// painted over the pane, onto a layer of its own that could not draw
// subpixel text: on a desktop's LCD its names lost their colour fringes and
// looked duller there than on a page without one (thinginator3000's footer,
// /lists against the pages with tiles, 2026-12-14). Chromium here draws text
// as such a desktop does, from tests/fixtures/subpixel-fonts.conf.
const launchEnv = { FONTCONFIG_FILE: fileURLToPath(new URL('./fixtures/subpixel-fonts.conf', import.meta.url)) }

let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-app-scaffold-page.mjs', { launchEnv })
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

// A short name: this page has no Inter, and "Testinator" in the fallback
// face runs past the sidebar's edge, where its background no longer covers
// what the sidebar draws (an application's own name, in Inter, fits).
async function show(props = {}) {
  await page.evaluate(async (props) => {
    location.hash = '#/things'
    await window.show(props)
    await document.fonts.ready
  }, props)
  // The current page's row and the rest fade in: shoot them where they end.
  await settled(page, 300)
}

/** Puts a frosted chip on every row of the page, or takes them away. */
async function frost(on) {
  await page.evaluate(async (on) => {
    for (const row of document.querySelectorAll('#page > p')) {
      row.querySelector('.frosted')?.remove()
      if (!on) continue
      const chip = document.createElement('span')
      chip.className = 'frosted'
      chip.textContent = 'chip'
      chip.style.cssText = 'display: inline-block; margin-left: 8px; padding: 2px 6px; border-radius: 6px; background: rgb(0 0 0 / 0.4); backdrop-filter: blur(6px) saturate(120%)'
      row.append(chip)
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, on)
  await settled(page, 100)
}

/** The sidebar as drawn: its nav, its account block, its footer. */
async function sidebar() {
  const box = await page.locator('.ik-app__sidebar').boundingBox()
  // Less the 1px border on its right, which meets the pane.
  return page.screenshot({ clip: { x: box.x, y: box.y, width: box.width - 1, height: box.height } })
}

/** How far from grey the sidebar's grey text is drawn: 0 for greyscale antialiasing. */
const fringes = png => page.evaluate(async (base64) => {
  const image = new Image()
  image.src = `data:image/png;base64,${base64}`
  await image.decode()
  const canvas = new OffscreenCanvas(image.width, image.height)
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  const footer = document.querySelector('.ik-brand-footer').getBoundingClientRect()
  // "built by": grey text (the names after it are coloured), on the
  // sidebar's own background.
  const { data } = context.getImageData(footer.x, footer.bottom - 14, 40, 12)
  let most = 0
  for (let i = 0; i < data.length; i += 4) most = Math.max(most, Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]))
  return most
}, png.toString('base64'))

for (const rows of [3, 40]) {
  test(`a frosted chip on the page leaves the sidebar's text as it was (${rows} rows)`, { skip }, async () => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await show({ rows, brandName: 'Kit' })
    await frost(false)
    const plain = await sidebar()
    // Without subpixel text here, both would be greyscale and alike anyway.
    assert.ok(await fringes(plain) > 20, 'Chromium draws subpixel text here')
    await frost(true)
    const frosted = await sidebar()
    assert.ok(plain.equals(frosted), 'the sidebar is drawn the same with a frosted chip on the page')
    await frost(false)
    assert.ok((await sidebar()).equals(plain), 'and again once the chip is gone')
  })
}

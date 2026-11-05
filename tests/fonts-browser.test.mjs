import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// Cyrillic text is drawn in Inter, at every weight, as the Latin text beside
// it is. With a Latin-only Inter the browser fell back to system-ui for each
// Cyrillic glyph: on a desktop without a 500 (DejaVu Sans, Segoe UI) a 500
// surname looked the same as a 400 one (familyinator3000's tree). Fonts load
// from dist/ by the stylesheet's own URLs, so Chromium.
const SAMPLE = 'Ґїєі Олександрович Кравченко-Заболотна Марʼяна №'
// Cyrillic letters only: a Latin space or hyphen comes from the Latin face.
const WEIGHT = 'Олександрович'

let page
before(async () => {
  if (skip) return
  page = await openDistPage(`<!doctype html><link rel="stylesheet" href="index.css">
    <style>span { display: block; width: max-content; white-space: nowrap }</style><body>
    <span id="ua" style="font: 500 16px Inter, monospace">${SAMPLE}</span>
    <span id="ub" style="font: 500 16px Inter, serif">${SAMPLE}</span>
    <span id="w5" style="font: 500 16px Inter, system-ui, sans-serif">${WEIGHT}</span>
    <span id="w4" style="font: 400 16px Inter, system-ui, sans-serif">${WEIGHT}</span>
    <span id="ma" style="font: 500 16px 'JetBrains Mono', serif">${SAMPLE}</span>
    <span id="mb" style="font: 500 16px 'JetBrains Mono', cursive">${SAMPLE}</span>
  </body>`)
  // Layout asks for the faces its text needs; then wait for them.
  await page.evaluate(async () => {
    document.body.getBoundingClientRect()
    await new Promise(resolve => requestAnimationFrame(resolve))
    await document.fonts.ready
  })
})
after(closeBrowser)

const widths = () => page.evaluate(() => Object.fromEntries(
  [...document.querySelectorAll('span')].map(span => [span.id, span.getBoundingClientRect().width]),
))

test('the Cyrillic Inter face is loaded once Cyrillic text is on the page', { skip }, async () => {
  const faces = await page.evaluate(() => [...document.fonts].map(face => ({
    family: face.family.replace(/"/g, ''),
    status: face.status,
    cyrillic: /U\+4[0-9A-F]{2}|U\+491/i.test(face.unicodeRange),
  })))
  assert.ok(
    faces.some(face => face.family === 'Inter' && face.cyrillic && face.status === 'loaded'),
    JSON.stringify(faces),
  )
  assert.ok(
    faces.some(face => face.family === 'JetBrains Mono' && face.cyrillic && face.status === 'loaded'),
    JSON.stringify(faces),
  )
  assert.equal(await page.evaluate(() => document.fonts.check('500 16px Inter', 'Ґїєі')), true)
})

test('Cyrillic is drawn in the kit fonts, not in the fallback after them', { skip }, async () => {
  // The same text in front of two different fallbacks: equal widths mean no
  // glyph came from a fallback.
  const width = await widths()
  assert.equal(width.ua, width.ub)
  assert.equal(width.ma, width.mb)
})

test('a Cyrillic 500 is a different weight from a 400', { skip }, async () => {
  const width = await widths()
  assert.notEqual(width.w5, width.w4, JSON.stringify(width))
})

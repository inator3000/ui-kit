import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Whether the measurement panel fits a phone is layout, so these run in
// Chromium against the built package.
let page
before(async () => {
  if (!skip) page = await openPage('../fixtures/measurement-explorer-page.mjs')
})
after(closeBrowser)

const LONG_SOURCE = 'Xiaomi Mi Body Composition Scale 2 (XMTZC05HM) · bathroom'

async function render(width, explorer) {
  await page.setViewportSize({ width, height: 900 })
  await page.evaluate(next => window.show(next), explorer)
  await page.evaluate(() => document.fonts.ready)
}

// On an iPhone the snapshot header ("Snapshot", "Back to latest", "Copy
// link", the value, the date and the scale's name) stayed beside the title and
// asked for 408 px; the panel took that width, lost its right border and cut
// off the header and the parameter grid (Healthinator3000, 2026-10-16).
test('on a phone the measurement panel with a snapshot fits the screen', { skip }, async () => {
  for (const width of [320, 360, 390, 430]) {
    for (const source of ['xiaomi-scale', LONG_SOURCE]) {
      await render(width, { pinned: true, source })
      const label = `${width}px, ${source}`
      const result = await page.evaluate(() => {
        const panel = document.querySelector('.measurement-panel')
        const edge = panel.getBoundingClientRect().right
        const cut = [...panel.querySelectorAll('*')]
          .filter(element => element.getBoundingClientRect().right > edge + 0.5)
          .map(element => `${element.tagName.toLowerCase()} "${element.textContent.trim().slice(0, 30)}"`)
        // What the panel asks for when nothing holds it to the page: an engine
        // that sizes it to its content gives it this much.
        panel.style.width = 'min-content'
        const intrinsic = panel.getBoundingClientRect().width
        panel.style.width = ''
        return {
          pageWidth: document.documentElement.scrollWidth,
          viewport: innerWidth,
          edge,
          cut,
          intrinsic,
          snapshot: document.querySelector('.measurement-selection__mode').textContent,
        }
      })
      assert.match(result.snapshot, /Snapshot.*Back to latest.*Copy link/, `${label}: a snapshot is shown`)
      assert.ok(result.pageWidth <= result.viewport, `${label}: the page scrolls sideways (${result.pageWidth}px)`)
      assert.ok(result.edge <= result.viewport - 16 + 0.5, `${label}: the panel ends at ${result.edge}px`)
      assert.deepEqual(result.cut, [], `${label}: content past the panel's right edge`)
      assert.ok(result.intrinsic <= 320 - 32, `${label}: the panel asks for ${result.intrinsic}px`)
    }
  }
})

// The blood-pressure card showed "113 mmHg / 77 mmH" on a phone.
test('on a phone a group card shows all of its values', { skip }, async () => {
  for (const width of [360, 390, 430]) {
    await render(width, { pinned: true, source: LONG_SOURCE })
    const cards = await page.evaluate(() => [...document.querySelectorAll('.measurement-group-card')].map((card) => {
      const value = card.querySelector('strong')
      const box = card.getBoundingClientRect()
      return {
        name: card.querySelector('span').textContent,
        value: value.textContent,
        cut: value.scrollWidth > value.clientWidth + 1 || value.scrollHeight > value.clientHeight + 1,
        outside: [...value.querySelectorAll('span')].some(part => part.getBoundingClientRect().right > box.right),
      }
    }))
    const pressure = cards.find(card => card.name === 'Blood pressure')
    assert.equal(pressure.value, '113 mmHg / 77 mmHg / 60 bpm')
    for (const card of cards) {
      assert.equal(card.cut || card.outside, false, `${width}px: ${card.name} shows "${card.value}" cut off`)
    }
  }
})

test('on a desktop the snapshot stays beside the panel title', { skip }, async () => {
  await render(1280, { pinned: true, source: LONG_SOURCE })
  const { title, selection, header } = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON()
    return { title: box('.measurement-panel__header h2'), selection: box('.measurement-selection'), header: box('.measurement-panel__header') }
  })
  assert.ok(selection.left > title.right, 'the snapshot is right of the title')
  assert.ok(selection.top < title.bottom && selection.bottom > title.top, 'on the same row')
  assert.ok(Math.abs(selection.right - (header.right - 20)) < 1, 'at the right edge of the header')
})

import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// The v2 MeasurementExplorer (2.70.0; owner decision 2026-12-05: the
// Measurement family moves into the kit's v2). The root's layout rules hold
// on v2 (ported from measurement-explorer-layout.test.mjs), and the parts
// that were naive's answer as they did: the range presets and a custom range
// tell the page the range, Copy view and Copy link tell it what to link, a
// deletion is asked first and then told, the whole history opens in a
// dialog, and a load in progress is shown over the panel.
let page
before(async () => {
  if (skip) return
  // As an application loads it: the kit's sheet and the subpath's own.
  page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><link rel="stylesheet" href="v2-measurements.css"><body style="margin:0"><div id="app"></div>', {
    entry: '../fixtures/v2-measurement-explorer-page.mjs',
  })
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
        const panel = document.querySelector('.ik-measurement-panel')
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
          snapshot: document.querySelector('.ik-measurement-selection__mode').textContent,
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
    const cards = await page.evaluate(() => [...document.querySelectorAll('.ik-measurement-group-card')].map((card) => {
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
    return { title: box('.ik-measurement-panel__header h2'), selection: box('.ik-measurement-selection'), header: box('.ik-measurement-panel__header') }
  })
  assert.ok(selection.left > title.right, 'the snapshot is right of the title')
  assert.ok(selection.top < title.bottom && selection.bottom > title.top, 'on the same row')
  assert.ok(Math.abs(selection.right - (header.right - 20)) < 1, 'at the right edge of the header')
})

const emitted = name => page.evaluate(n => window.emitted.filter(([one]) => one === n).map(([, payload]) => payload), name)

test('the range presets and a custom range tell the page the range; Reset goes back to All', { skip }, async () => {
  await render(1280, { pinned: false })
  const range = page.getByRole('radiogroup', { name: 'Chart date range' })
  await range.getByRole('radio', { name: '30d' }).click()
  const told = await emitted('dateRange')
  assert.equal(told.at(-1).preset, '30d')
  assert.ok(told.at(-1).dateFrom && told.at(-1).dateTo, 'a dated range')
  await range.getByRole('radio', { name: 'Custom' }).click()
  assert.equal(await page.locator('.ik-measurement-date-pickers .ik-date').count(), 2, 'two date fields')
  await page.getByRole('button', { name: 'Reset' }).click()
  assert.deepEqual((await emitted('dateRange')).at(-1), { dateFrom: null, dateTo: null, preset: 'all' })
})

test('Copy view and a row\'s Copy link tell the page what to link', { skip }, async () => {
  await render(1280, { pinned: false })
  await page.getByRole('button', { name: 'Copy link to current chart view' }).click()
  assert.deepEqual((await emitted('copyView')).at(-1), { groupId: 'body', definitionId: 'weight', dateFrom: null, dateTo: null })
  await page.locator('.ik-measurement-history').getByRole('button', { name: 'Copy link to measurement event' }).first().click()
  const [event, definition] = (await emitted('copyEvent')).at(-1)
  assert.equal(event.id, 'body-2', 'the newest first')
  assert.equal(definition.id, 'weight')
})

test('Delete asks in the kit\'s dialog first: Cancel keeps the event, Delete tells the page', { skip }, async () => {
  await render(1280, { pinned: false })
  const remove = page.locator('.ik-measurement-history').getByRole('button', { name: 'Delete measurement event' }).first()
  await remove.click()
  const dialog = page.getByRole('dialog', { name: 'Delete measurement event?' })
  await dialog.waitFor({ state: 'visible', timeout: 3000 })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.waitForTimeout(300)
  assert.deepEqual(await emitted('delete'), [], 'nothing deleted')
  await remove.click()
  await dialog.waitFor({ state: 'visible', timeout: 3000 })
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await page.waitForTimeout(300)
  const deleted = await emitted('delete')
  assert.equal(deleted.length, 1)
  assert.equal(deleted[0].id, 'body-2')
})

test('View all opens the whole history in a dialog, by month, each row with its actions', { skip }, async () => {
  await render(1280, { pinned: false })
  await page.getByRole('button', { name: /View all · 2/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Weight & body composition history' })
  await dialog.waitFor({ state: 'visible', timeout: 3000 })
  const months = await dialog.locator('.ik-measurement-history-month > header').allTextContents()
  assert.deepEqual(months.map(m => m.trim()), ['July 2026', 'June 2026'])
  // A month's sticky header is painted as the dialog it sits in, not as a darker strip (Rei r1 on #437).
  const paint = await dialog.locator('.ik-measurement-history-month > header').first().evaluate((header) => {
    let under = header.parentElement
    while (under && ['rgba(0, 0, 0, 0)', 'transparent'].includes(getComputedStyle(under).backgroundColor)) under = under.parentElement
    return { header: getComputedStyle(header).backgroundColor, under: under && getComputedStyle(under).backgroundColor }
  })
  assert.equal(paint.header, paint.under)
  assert.equal(await dialog.getByRole('button', { name: 'Copy link to measurement event' }).count(), 2)
  // Every value, not the first four.
  assert.equal(await dialog.locator('.ik-measurement-history-row').first().locator('.ik-measurement-history-values > span').count(), 10)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden', timeout: 3000 })
})

test('a group card chosen tells the page; the panel shows it', { skip }, async () => {
  await render(1280, { pinned: false })
  await page.getByRole('button', { name: /Blood pressure/ }).click()
  assert.equal((await emitted('activeGroupId')).at(-1), 'pressure')
  assert.equal((await page.locator('.ik-measurement-panel__header h2').textContent()).trim(), 'Blood pressure')
})

test('a load in progress: the kit\'s Loading over the panel, which stays drawn', { skip }, async () => {
  await render(1280, { pinned: false, loading: true })
  assert.equal(await page.locator('.ik-measurement-explorer-shell').getAttribute('aria-busy'), 'true')
  assert.equal(await page.locator('.ik-measurement-explorer-shell__busy [role="status"]').count(), 1)
  assert.equal(await page.locator('.ik-measurement-explorer').count(), 1, 'the panel still drawn under it')
})

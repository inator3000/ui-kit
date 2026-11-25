import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, until } from './support/browser.mjs'

// PhotoViewer's geometry, as Misaka signed it off on the mock (familyinator,
// 2026-10-21): every control of the top row on one centre line, the × last,
// its glyph as far from the edge as the counter, dividers spaced alike on
// both sides; a stage that keeps its size for a portrait and a landscape
// photo; the photo never under the chrome and its bottom-right corner (a
// film's date stamp) never covered; the filmstrip centred under the photo;
// nothing overflowing a 360px phone; popups the application opens over the
// viewer on top of it. Layout, so Chromium against the built package.
let pages
before(async () => {
  if (skip) return
  pages = {
    desktop: await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 1280, height: 800 } }),
    phone: await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true }),
    small: await openPage('../fixtures/photo-viewer-page.mjs', { viewport: { width: 360, height: 740 }, hasTouch: true }),
  }
})
after(closeBrowser)

const VIEWPORTS = ['desktop', 'phone', 'small']
const PORTRAIT = [[1200, 1600], [1600, 1200], [1600, 1200]]
const LANDSCAPE = [[1600, 1200], [1200, 1600], [1600, 1200]]

async function open(name, options = {}) {
  const page = pages[name]
  await page.evaluate(options => window.show(options), options)
  return page
}

/** Boxes of the viewer's parts; `photo` is the picture itself inside its contain-fitted element. */
function measure(page) {
  return page.evaluate(() => {
    const box = element => (element ? element.getBoundingClientRect().toJSON() : null)
    const image = document.querySelector('.inator-photo-viewer__image')
    const frame = image.getBoundingClientRect()
    const scale = Math.min(frame.width / image.naturalWidth, frame.height / image.naturalHeight)
    const width = image.naturalWidth * scale
    const height = image.naturalHeight * scale
    const photo = {
      left: frame.left + (frame.width - width) / 2,
      top: frame.top + (frame.height - height) / 2,
      width,
      height,
    }
    photo.right = photo.left + width
    photo.bottom = photo.top + height
    const bar = document.querySelector('.inator-photo-viewer__bar')
    const controls = [...bar.children]
      .filter(element => !element.matches('.inator-photo-viewer__handle'))
      .flatMap(element => (element.matches('.inator-photo-viewer__actions') ? [...element.children] : [element]))
      .map(element => ({
        kind: element.matches('.inator-photo-viewer__divider') ? 'divider' : element.matches('.inator-photo-viewer__counter') ? 'counter' : 'control',
        label: element.getAttribute('aria-label') ?? element.querySelector('[aria-label]')?.getAttribute('aria-label') ?? element.className,
        box: box(element),
        glyph: box(element.querySelector('svg')),
        text: element.matches('.inator-photo-viewer__counter') ? (() => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return range.getBoundingClientRect().toJSON()
        })() : null,
      }))
    return {
      viewport: { width: innerWidth, height: innerHeight },
      scrollWidth: document.documentElement.scrollWidth,
      root: box(document.querySelector('.inator-photo-viewer')),
      bar: box(bar),
      barScroll: { scroll: bar.scrollWidth, client: bar.clientWidth },
      controls,
      stage: box(document.querySelector('.inator-photo-viewer__stage')),
      fit: box(document.querySelector('.inator-photo-viewer__fit')),
      photo,
      arrows: [...document.querySelectorAll('.inator-photo-viewer__nav')].map(box),
      strip: box(document.querySelector('.inator-photo-viewer__strip')),
      panel: document.querySelector('.inator-photo-viewer__info.inator-glass') ? box(document.querySelector('.inator-photo-viewer__info')) : null,
      corner: (() => {
        const hit = document.elementFromPoint(photo.right - 3, photo.bottom - 3)
        return hit === image ? 'photo' : (hit?.className?.toString() || hit?.tagName || 'nothing')
      })(),
    }
  })
}

const near = (a, b, tolerance = 0.5) => Math.abs(a - b) <= tolerance
const intersects = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5

for (const name of VIEWPORTS) {
  test(`${name}: the top row's controls share one centre line, the × is last and as far in as the counter`, { skip }, async () => {
    const page = await open(name)
    const { controls, bar, viewport } = await measure(page)
    const centre = bar.top + (name === 'desktop' ? bar.height / 2 : 0)
    const line = controls[0].box.top + controls[0].box.height / 2
    if (name === 'desktop') assert.ok(near(line, centre), `the row is centred in the bar (${line} vs ${centre})`)
    for (const control of controls) {
      const middle = control.box.top + control.box.height / 2
      assert.ok(near(middle, line), `${control.label} on the centre line (${middle} vs ${line})`)
      if (control.glyph) assert.ok(near(control.glyph.top + control.glyph.height / 2, line), `${control.label}'s glyph on the line`)
    }
    const close = controls.at(-1)
    assert.equal(close.label, 'Close', 'the × ends the row')
    assert.equal(controls.at(-2).kind, 'divider', 'after a divider')
    const counter = controls.find(control => control.kind === 'counter')
    // Desktop: from the bar's outer edges; phone: from the screen's.
    const [left, right] = name === 'desktop' ? [bar.left, bar.right] : [0, viewport.width]
    const counterInset = counter.text.left - left
    const closeInset = right - close.glyph.right
    assert.ok(near(counterInset, closeInset), `counter ${counterInset}px in, × glyph ${closeInset}px in`)
    assert.ok(near(closeInset, name === 'desktop' ? 18 : 16), `× glyph ${closeInset}px from the edge`)
  })

  test(`${name}: every divider keeps the same room to the boxes on both sides`, { skip }, async () => {
    const page = await open(name)
    const { controls } = await measure(page)
    const dividers = controls.flatMap((control, place) => (control.kind === 'divider' ? [place] : []))
    assert.ok(dividers.length >= 1)
    for (const place of dividers) {
      const before = controls[place].box.left - controls[place - 1].box.right
      const after = controls[place + 1].box.left - controls[place].box.right
      assert.ok(near(before, after) && near(before, 10), `${controls[place - 1].label} | ${controls[place + 1].label}: ${before}px and ${after}px`)
    }
  })

  test(`${name}: the stage keeps its size for a portrait and a landscape photo`, { skip }, async () => {
    const page = await open(name, { shapes: PORTRAIT })
    const portrait = await measure(page)
    await page.evaluate(() => window.show({ shapes: [[1600, 1200], [1200, 1600], [1600, 1200]] }))
    const landscape = await measure(page)
    assert.deepEqual(landscape.stage, portrait.stage)
    assert.deepEqual(landscape.fit, portrait.fit)
    assert.ok(portrait.photo.height > portrait.photo.width && landscape.photo.width > landscape.photo.height)
    // Paging to a photo of the other shape: the frame stays.
    await page.click('[aria-label="Next photo"]')
    await page.evaluate(() => window.waitForPhoto())
    assert.deepEqual((await measure(page)).fit, landscape.fit)
  })

  test(`${name}: the photo is never under the chrome and its bottom-right corner stays clear`, { skip }, async () => {
    for (const shapes of [PORTRAIT, LANDSCAPE]) {
      const page = await open(name, { shapes })
      const parts = await measure(page)
      assert.ok(!intersects(parts.photo, parts.bar), 'not under the top row')
      assert.ok(parts.photo.top >= parts.bar.bottom - 0.5, 'below the top row')
      if (name === 'desktop') {
        for (const arrow of parts.arrows) assert.ok(!intersects(parts.photo, arrow), 'not under an arrow')
        assert.ok(!intersects(parts.photo, parts.strip), 'not under the filmstrip')
        assert.ok(parts.panel && !intersects(parts.photo, parts.panel), 'not under the open info panel')
      }
      assert.equal(parts.corner, 'photo', 'nothing covers the photo\'s bottom-right corner')
    }
  })
}

for (const name of VIEWPORTS) {
  test(`${name}: zoomed in 2× and panned to the bottom-right, the date stamp's corner stops at the frame's`, { skip }, async () => {
    for (const shapes of [PORTRAIT, LANDSCAPE]) {
      const page = await open(name, { shapes })
      const fitted = await measure(page)
      // A wheel turn of -277 is exactly 2× at the pointer (e^(277.26 × 0.0025)).
      await page.evaluate(([x, y]) => {
        document.querySelector('.inator-photo-viewer__stage').dispatchEvent(new WheelEvent('wheel', { deltaY: -277.26, clientX: x, clientY: y, bubbles: true, cancelable: true }))
      }, [fitted.photo.right - 20, fitted.photo.bottom - 20])
      await page.focus('.inator-photo-viewer__stage')
      for (let step = 0; step < 30; step += 1) {
        await page.keyboard.press('ArrowRight')
        await page.keyboard.press('ArrowDown')
      }
      const zoomed = await measure(page)
      assert.ok(near(zoomed.photo.width, fitted.photo.width * 2, 1), 'twice the size')
      assert.ok(near(zoomed.photo.right, zoomed.fit.right, 1) && near(zoomed.photo.bottom, zoomed.fit.bottom, 1),
        `the corner at the frame's corner: ${zoomed.photo.right},${zoomed.photo.bottom} vs ${zoomed.fit.right},${zoomed.fit.bottom}`)
      assert.equal(zoomed.corner, 'photo', 'and nothing covers it')
      // No further: the photo never leaves its frame.
      for (let step = 0; step < 5; step += 1) await page.keyboard.press('ArrowRight')
      assert.ok(near((await measure(page)).photo.right, zoomed.fit.right, 1))
      await page.keyboard.press('0')
    }
  })
}

test('desktop: a drag released over the bar ends there; a later hover does not pan', { skip }, async () => {
  const page = await open('desktop', { shapes: LANDSCAPE })
  for (let step = 0; step < 3; step += 1) await page.click('.inator-photo-viewer__bar [aria-label="Zoom in"]')
  const parts = await measure(page)
  const transform = () => page.evaluate(() => document.querySelector('.inator-photo-viewer__image').style.transform)
  await page.mouse.move((parts.fit.left + parts.fit.right) / 2, (parts.fit.top + parts.fit.bottom) / 2)
  await page.mouse.down()
  await page.mouse.move((parts.fit.left + parts.fit.right) / 2, parts.bar.top + 20, { steps: 8 })
  await page.mouse.up()
  const released = await transform()
  await page.mouse.move(parts.fit.left + 40, parts.fit.bottom - 40, { steps: 8 })
  assert.equal(await transform(), released, 'the photo stays where the drag left it')
  await page.keyboard.press('0')
})

test('desktop: the filmstrip is centred under the photo area, left of the open panel', { skip }, async () => {
  const page = await open('desktop', { shapes: [[1600, 1200], [1200, 1600], [900, 1600], [1600, 900], [1600, 1200]] })
  const parts = await measure(page)
  assert.ok(parts.panel)
  const area = (parts.fit.left + parts.fit.right) / 2
  const strip = (parts.strip.left + parts.strip.right) / 2
  assert.ok(near(area, strip, 1), `strip centre ${strip}, photo area centre ${area}`)
  assert.ok(parts.strip.right <= parts.panel.left, 'the strip stays left of the panel')
  assert.ok(near((parts.photo.left + parts.photo.right) / 2, area, 1), 'the photo is centred in the same area')

  await page.click('[aria-label="Details"]')
  const closed = await measure(page)
  assert.equal(closed.panel, null)
  assert.ok(near((closed.strip.left + closed.strip.right) / 2, 640, 1), 'with the panel closed: under the screen\'s centre')
  assert.ok(closed.fit.width > parts.fit.width, 'and the photo takes the room')
})

test('360px: nothing overflows, and the actions that do not fit go into ⋯', { skip }, async () => {
  for (const actionCount of [5, 9]) {
    const page = await open('small', { actionCount, long: true })
    const parts = await measure(page)
    assert.ok(parts.scrollWidth <= 360, `page ${parts.scrollWidth}px wide`)
    assert.ok(parts.barScroll.scroll <= parts.barScroll.client, 'the row fits')
    for (const control of parts.controls) assert.ok(control.box.right <= 360 && control.box.left >= 0, `${control.label} on screen`)
    const labels = parts.controls.map(control => control.label)
    if (actionCount === 9) assert.ok(labels.includes('More actions'), '⋯ takes the rest')
    else assert.ok(!labels.includes('More actions'), 'five actions fit')
    const overflowing = await page.evaluate(() => [...document.querySelectorAll('.inator-photo-viewer *')]
      .filter(element => element.getBoundingClientRect().right > innerWidth + 0.5)
      .map(element => element.className.toString()))
    assert.deepEqual(overflowing, [])
  }
})

test('phone: the info scrolls under the photo, which stays pinned under the row', { skip }, async () => {
  const page = await open('phone', { long: true })
  const before = await measure(page)
  await page.evaluate(() => { document.querySelector('.inator-photo-viewer').scrollTop = 400 })
  const after = await measure(page)
  assert.deepEqual(after.stage, before.stage, 'the stage does not move')
  assert.ok(near(after.stage.top, after.bar.bottom), 'pinned under the row')
  const info = await page.evaluate(() => document.querySelector('.fixture-info').getBoundingClientRect().top)
  assert.ok(info < after.stage.bottom, 'the info has scrolled up under the stage')
})

test('desktop: the dialog takes focus, keeps it, and gives it back to the opener', { skip }, async () => {
  const page = await open('desktop', { index: null })
  // Let the previous test's viewer finish leaving: a new one remembers the opener.
  await page.waitForTimeout(600)
  await page.focus('#opener')
  await page.keyboard.press('Enter')
  await page.evaluate(() => window.waitForPhoto())
  await page.waitForTimeout(400)
  const focus = () => page.evaluate(() => {
    const active = document.activeElement
    return { inside: !!active?.closest('.inator-photo-viewer'), id: active?.id ?? '', label: active?.getAttribute('aria-label') ?? '' }
  })
  assert.equal((await focus()).inside, true)
  for (let tab = 0; tab < 30; tab += 1) {
    await page.keyboard.press('Tab')
    assert.equal((await focus()).inside, true, `focus stays inside (tab ${tab + 1})`)
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => window.state.index), null)
  assert.equal((await focus()).id, 'opener')
})

test('desktop: a drawer the application opens from an action and the confirmation sit above the viewer', { skip }, async () => {
  const page = await open('desktop')
  // The drawer slides in and the confirmation grows from where it was asked
  // for: what is read mid-way is where they come from, so each is read once
  // it has arrived, however late a loaded machine plays it.
  await page.click('.inator-photo-viewer__bar [aria-label="Edit"]')
  const onTop = await until(page, () => document.elementFromPoint(innerWidth - 100, innerHeight / 2)?.closest('.n-drawer') != null, true)
  assert.equal(onTop, true, 'the drawer is on top')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => window.state.index), 0, 'Esc closed the drawer, not the viewer')

  await page.click('.inator-photo-viewer__bar [aria-label="Delete"]')
  const dialog = await until(page, () => {
    const box = document.querySelector('.inator-confirm-dialog')?.getBoundingClientRect()
    if (!box) return null
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    return { centred: Math.abs(box.left + box.width / 2 - innerWidth / 2) < 2, onTop: !!hit?.closest('.inator-confirm-dialog') }
  }, { centred: true, onTop: true })
  assert.deepEqual(dialog, { centred: true, onTop: true })
})

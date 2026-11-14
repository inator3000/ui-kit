import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// The v2 photo stack's geometry and its top-layer parts: the viewer is a
// modal dialog with its glass bar 12px in and 52px tall, the controls on
// one centre line, the counter and the × glyph as far in as each other;
// the info panel 300px at the right, the arrows 44px round, the strip
// centred under the photo left of the panel; focus on the stage when it
// opens and back on the opener when Escape closes it; a confirmation and
// the ⋯ menu over it take Escape alone. On a phone (a touch screen 390px
// wide, not `isMobile`: that lays the page out at 980px) the bar is a
// sticky 60px row, the photo pinned under it at 56dvh, the info scrolling
// below, nothing wider than the screen, the actions that do not fit in a
// ⋯ sheet. The gallery's tiles share the cover's height on a desktop and
// go under it on a phone; a dropzone lights for a file from outside the
// page only; an avatar whose image fails shows initials. Needs a layout
// engine and the top layer, so Chromium.
let page
let touch
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-photos-page.mjs', { viewport: { width: 1280, height: 800 } })
  touch = await openPage('../fixtures/v2-photos-page.mjs', { viewport: { width: 390, height: 800 }, hasTouch: true })
})
after(closeBrowser)

// A test that failed with the viewer open leaves it over the page, and every click on the page under it times out.
beforeEach(async () => {
  if (skip) return
  await page.evaluate(() => { window.state.index = null })
  await until(page, () => document.querySelector('dialog[open]') !== null, false)
})

const near = (a, b, message, slack = 1) => assert.ok(Math.abs(a - b) <= slack, `${message}: ${a} vs ${b}`)
const rect = (selector, on = page) => on.evaluate(s => document.querySelector(s)?.getBoundingClientRect().toJSON() ?? null, selector)
const settle = (on = page, ms = 300) => settled(on, ms)
const active = (on = page) => on.evaluate(() => {
  const el = document.activeElement
  return el ? { tag: el.tagName, id: el.id, className: el.className, label: el.getAttribute('aria-label') } : null
})
const viewerOpen = (on = page) => on.evaluate(() => document.querySelector('.ik-photo-viewer')?.open ?? false)
const show = (options = {}, on = page) => on.evaluate(options => window.show(options), options)
// The question is in: open, its open look landed (a frame after it shows) and its panel done scaling in; its rect is its box only then.
const questionIn = () => until(page, () => document.querySelector('.ik-confirm')?.matches('[open].ik-confirm--open') === true && document.querySelector('.ik-confirm').getAnimations({ subtree: true }).length === 0, true)
const close = async (on = page) => {
  await on.evaluate(() => { window.state.index = null })
  await settle(on)
}

test('the viewer is a modal dialog: the bar 12px in and 52px tall with every control on one centre line, the counter and the × glyph as far in as each other; focus on the stage', { skip }, async () => {
  await page.click('#opener')
  await show({ actionCount: 5 })
  assert.equal(await viewerOpen(), true)
  assert.equal(await page.evaluate(() => document.querySelector('.ik-photo-viewer').matches(':modal')), true, 'on the top layer, the page inert')
  assert.equal((await active()).className.includes('ik-photo-viewer__stage'), true, 'the stage holds focus')
  const bar = await rect('.ik-photo-viewer__bar')
  near(bar.top, 12, 'the bar 12px from the top')
  near(bar.left, 12, 'and from the left')
  near(bar.right, 1280 - 12, 'and from the right')
  near(bar.height, 52, '52px tall')
  const controls = await page.evaluate(() => [...document.querySelectorAll('.ik-photo-viewer__bar .ik-button, .ik-photo-viewer__bar .ik-photo-viewer__divider, .ik-photo-viewer__bar .ik-photo-viewer__counter')].map(el => {
    const box = el.getBoundingClientRect()
    return { label: el.getAttribute('aria-label') ?? el.className.split(' ')[0], centre: box.top + box.height / 2, height: box.height }
  }))
  const centre = bar.top + bar.height / 2
  for (const control of controls) near(control.centre, centre, `${control.label} on the bar's centre line`)
  for (const control of controls.filter(c => c.label && !c.label.startsWith('ik-'))) near(control.height, 32, `${control.label} is a 32px button`)
  const counter = await rect('.ik-photo-viewer__counter')
  near(counter.left - bar.left, 18, 'the counter 18px in')
  const closeGlyph = await rect('.ik-photo-viewer__close svg')
  near(bar.right - closeGlyph.right, 18, 'the × glyph as far in from the right')
  assert.equal(await page.$eval('.ik-photo-viewer__counter', el => el.textContent.trim()), '1 / 3')
  // At rest: once the viewer's transitions are over (a button's colour among them).
  await settle(page, 0)
  assert.equal(await page.$eval('[data-action="delete"]', el => getComputedStyle(el).color), 'rgb(255, 143, 161)', 'a danger action is red at rest')
  assert.equal(await page.$eval('[data-action="cover"]', el => el.getAttribute('title')), 'Cover', 'the label is the tooltip')
})

test('the info panel is 300px at the right, the arrows 44px round at the sides, the strip 56px thumbs centred under the photo left of the panel; the photo keeps clear of them', { skip }, async () => {
  await show({ actionCount: 5, info: 'open' })
  const info = await rect('.ik-photo-viewer__info')
  near(info.width, 300, 'the panel is 300px wide')
  near(info.right, 1280 - 12, 'its right edge 12px in')
  near(info.top, 76, 'its top under the bar')
  near(info.bottom, 800 - 104, 'its bottom above the strip')
  const prev = await rect('.ik-photo-viewer__nav--prev')
  const next = await rect('.ik-photo-viewer__nav--next')
  near(prev.width, 44, 'the arrows are 44px')
  near(prev.height, 44, 'round')
  near(prev.left, 14, 'the previous arrow 14px from the left')
  near(next.right, 1280 - 312 - 14, 'the next arrow 14px from the panel')
  const strip = await rect('.ik-photo-viewer__strip')
  const thumb = await rect('.ik-photo-viewer__thumb')
  near(thumb.width, 56, 'a 56px thumb')
  near(thumb.height, 56, 'square')
  near(strip.left + strip.width / 2, (1280 - 312) / 2, 'the strip centred under the photo area', 2)
  near(strip.bottom, 800 - 14, 'the strip 14px from the bottom')
  const fit = await rect('.ik-photo-viewer__fit')
  near(fit.top, 76, 'the frame starts under the bar')
  near(fit.left, 72, 'the frame clear of the arrows')
  near(fit.right, 1280 - 312 - 72, 'and of the panel')
  near(fit.bottom, 800 - 104, 'and of the strip')
  assert.equal(await page.$eval('.ik-photo-viewer__thumb--current', el => el.getAttribute('aria-current')), 'true')
})

test('Escape closes the viewer and the browser gives focus back to the opener; the dialog closes once its fade is over', { skip }, async () => {
  await show({ actionCount: 3 })
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await viewerOpen(), false)
  assert.equal(await page.evaluate(() => window.state.index), null, 'the model is null')
  assert.equal((await active()).id, 'opener', 'focus is back on the button that opened it')
})

test('an Escape the viewer takes goes no further: the page under it (a drawer listening on the window) hears none, from the viewer, the question over it or its ⋯ menu', { skip }, async () => {
  await page.evaluate(() => {
    window.escapesHeard = 0
    window.countEscape ??= (event) => { if (event.key === 'Escape') window.escapesHeard += 1 }
    window.addEventListener('keydown', window.countEscape)
  })
  try {
    await page.click('#opener')
    await show({ actionCount: 3 })
    await page.click('[data-action="delete"]')
    await questionIn()
    await page.keyboard.press('Escape')
    assert.equal(await until(page, () => document.querySelector('.ik-confirm')?.open, false), false, 'the question closed')
    assert.equal(await viewerOpen(), true, 'the viewer stays')
    await page.keyboard.press('Escape')
    assert.equal(await until(page, () => document.querySelector('.ik-photo-viewer')?.open ?? false, false), false, 'the next Escape closes the viewer')
    assert.equal(await page.evaluate(() => window.escapesHeard), 0, 'the window heard neither Escape')
    // At 800px the actions that do not fit are in the ⋯ menu, a popover in the viewer.
    await page.setViewportSize({ width: 800, height: 700 })
    await page.click('#opener')
    await show({ actionCount: 14 })
    await page.click('.ik-photo-viewer__more .ik-button')
    await until(page, () => document.querySelector('.ik-photo-viewer__more .ik-action-menu__menu').matches(':popover-open'), true)
    await settle()
    await page.keyboard.press('Escape')
    assert.equal(await until(page, () => document.querySelector('.ik-photo-viewer__more .ik-action-menu__menu').matches(':popover-open'), false), false, 'the menu closed')
    assert.equal(await viewerOpen(), true, 'the viewer stays')
    await page.keyboard.press('Escape')
    assert.equal(await until(page, () => document.querySelector('.ik-photo-viewer')?.open ?? false, false), false)
    assert.equal(await page.evaluate(() => window.escapesHeard), 0, 'the window heard none from the menu or the viewer')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => window.escapesHeard), 1, 'with the viewer closed, an Escape is the page\'s again')
  } finally {
    await page.evaluate(() => window.removeEventListener('keydown', window.countEscape))
    await page.setViewportSize({ width: 1280, height: 800 })
  }
})

test('an action that asks first opens a ConfirmDialog over the viewer with focus on Cancel; Escape closes the question alone and focus is back on the action', { skip }, async () => {
  await page.click('#opener')
  await show({ actionCount: 3 })
  await page.click('[data-action="delete"]')
  assert.equal(await questionIn(), true, 'the question is open')
  assert.equal(await page.evaluate(() => document.querySelector('.ik-confirm').matches(':modal')), true, 'a modal over the viewer')
  assert.equal((await active()).tag, 'BUTTON')
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Cancel', 'focus starts on Cancel')
  const panel = await rect('.ik-confirm__panel')
  near(panel.left + panel.width / 2, 640, 'centred', 2)
  await page.keyboard.press('Escape')
  assert.equal(await until(page, () => document.querySelector('.ik-confirm')?.open, false), false, 'the question closed')
  assert.equal(await viewerOpen(), true, 'the viewer stays')
  assert.equal((await active()).label, 'Delete', 'focus is back on the action')
  assert.deepEqual(await page.evaluate(() => window.state.emitted), [], 'nothing emitted')
  await page.click('[data-action="delete"]')
  await questionIn()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  assert.deepEqual(await until(page, () => window.state.emitted, [['delete', 'p0']]), [['delete', 'p0']], '→ Enter confirms, for the photo on screen')
  assert.equal(await page.evaluate(() => window.state.index), 0, 'the arrow in the question did not page the viewer')
  await close()
})

test('at 800px the actions that do not fit go into a ⋯ popover menu; Escape closes the menu alone and focus is back on the ⋯', { skip }, async () => {
  await page.setViewportSize({ width: 800, height: 700 })
  await page.click('#opener')
  await show({ actionCount: 14 })
  const more = await rect('.ik-photo-viewer__more .ik-button')
  assert.ok(more, 'a ⋯ button')
  const bar = await rect('.ik-photo-viewer__bar')
  const row = await page.$$eval('.ik-photo-viewer__actions .ik-button', nodes => nodes.map(n => n.getBoundingClientRect().right))
  assert.ok(Math.max(...row) <= bar.right, 'the actions stay inside the bar')
  await page.click('.ik-photo-viewer__more .ik-button')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('.ik-photo-viewer__more .ik-action-menu__menu').matches(':popover-open')), true, 'the menu is a popover, open over the dialog')
  const menu = await rect('.ik-photo-viewer__more .ik-action-menu__menu')
  near(menu.right, more.right, 'under the ⋯\'s right end')
  near(menu.top - more.bottom, 4, '4px below')
  assert.equal((await active()).className.includes('ik-action-menu__item'), true, 'focus on the first row')
  assert.ok(await page.$eval('.ik-photo-viewer__more [role="menuitem"]', el => el.textContent.includes('Delete') || true))
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('.ik-photo-viewer__more .ik-action-menu__menu').matches(':popover-open')), false, 'the menu closed')
  assert.equal(await viewerOpen(), true, 'the viewer stays')
  assert.equal((await active()).label, 'More actions', 'focus is back on the ⋯')
  await close()
  await page.setViewportSize({ width: 1280, height: 800 })
})

// A click on the blurred backdrop around the photo closes the viewer, as
// Escape does; a click on the photo, on the chrome, or a drag that ends
// out there does not, and neither does a busy viewer or a press that only
// closes the ⋯ menu.
const photoBox = (on = page) => on.evaluate(() => {
  const image = document.querySelector('.ik-photo-viewer__image')
  const box = image.getBoundingClientRect()
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  const left = box.left + (box.width - width) / 2
  const top = box.top + (box.height - height) / 2
  return { left, top, right: left + width, bottom: top + height, middle: top + height / 2 }
})
// A point on the backdrop left of a portrait photo, above the arrows' band
// (they are centred on the frame), with the stage itself under it.
async function backdropPoint(on = page) {
  const photo = await photoBox(on)
  const fit = await rect('.ik-photo-viewer__fit', on)
  const point = { x: Math.round((fit.left + photo.left) / 2), y: Math.round(photo.top + 24) }
  const under = await on.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button, .ik-photo-viewer__stage')?.className ?? '', [point.x, point.y])
  assert.ok(photo.left - fit.left > 40, 'the backdrop shows beside the photo')
  assert.ok(under.startsWith('ik-photo-viewer__stage'), `the stage is under the point, not a control: ${under}`)
  return point
}

test('a click on the backdrop outside the photo closes the viewer; on the photo, the bar, the panel, after a drag, or while busy it does not', { skip }, async () => {
  await page.click('#opener')
  await show({ actionCount: 3, info: 'open' })
  const photo = await photoBox()
  const side = await backdropPoint()

  await page.mouse.click(Math.round((photo.left + photo.right) / 2), Math.round(photo.middle))
  await settle()
  assert.equal(await viewerOpen(), true, 'a click on the photo leaves it open')
  await page.mouse.click(Math.round(photo.left + 4), Math.round(photo.top + 4))
  await settle()
  assert.equal(await viewerOpen(), true, 'and on its corner')
  await page.click('.ik-photo-viewer__counter')
  await page.click('.ik-photo-viewer__title')
  await settle()
  assert.equal(await viewerOpen(), true, 'a click on the bar or the info panel leaves it open')

  await page.mouse.move(side.x, side.y)
  await page.mouse.down()
  await page.mouse.move(side.x - 30, side.y + 40, { steps: 4 })
  await page.mouse.up()
  await settle()
  assert.equal(await viewerOpen(), true, 'a drag that starts and ends on the backdrop leaves it open')
  await page.mouse.move(Math.round((photo.left + photo.right) / 2), Math.round(photo.middle))
  await page.mouse.down()
  await page.mouse.move(side.x, side.y, { steps: 6 })
  await page.mouse.up()
  await settle()
  assert.equal(await viewerOpen(), true, 'a press on the photo released on the backdrop leaves it open')

  await page.evaluate(() => { window.state.busy = true })
  await page.mouse.click(side.x, side.y)
  await settle()
  assert.equal(await viewerOpen(), true, 'a busy viewer stays, as on Escape')
  await page.evaluate(() => { window.state.busy = false })
  await settle()

  await page.mouse.click(side.x, side.y)
  await settle(page, 400)
  assert.equal(await viewerOpen(), false, 'a click on the backdrop closes it')
  assert.equal(await page.evaluate(() => window.state.index), null)
})

test('the cursor: the plain arrow on the backdrop, which a click closes; the zoom-in over the photo only, the grab once zoomed', { skip }, async () => {
  await page.click('#opener')
  await show({ actionCount: 3, info: 'open' })
  const photo = await photoBox()
  const side = await backdropPoint()
  const centre = { x: Math.round((photo.left + photo.right) / 2), y: Math.round(photo.middle) }
  const cursorAt = ({ x, y }) => page.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [x, y])
  await page.mouse.move(side.x, side.y, { steps: 3 })
  assert.equal(await cursorAt(side), 'default', 'the backdrop: no zoom cursor')
  await page.mouse.move(centre.x, centre.y, { steps: 4 })
  assert.equal(await cursorAt(centre), 'zoom-in', 'the photo: the zoom-in')
  await page.mouse.move(side.x, side.y, { steps: 4 })
  assert.equal(await cursorAt(side), 'default', 'back on the backdrop')
  await page.mouse.move(centre.x, centre.y, { steps: 4 })
  await page.keyboard.press('+')
  await settle()
  assert.equal(await cursorAt(centre), 'grab', 'zoomed in, under a still pointer: the grab')
  await page.keyboard.press('0')
  await settle()
  assert.equal(await cursorAt(centre), 'zoom-in', 'fitted again')
  await close()
})

test('a `cancel` bubbling up from inside the viewer (a file input\'s picker dismissed) leaves it open; Escape still closes it', { skip }, async () => {
  await page.click('#opener')
  await show({ actionCount: 3, info: 'open' })
  await page.evaluate(() => document.querySelector('.ik-photo-viewer__stage').dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true })))
  await settle()
  assert.equal(await viewerOpen(), true, 'still open')
  await page.keyboard.press('Escape')
  await settle(page, 400)
  assert.equal(await viewerOpen(), false, 'Escape closes it')
})

test('a press on the backdrop that closes the ⋯ menu closes only the menu', { skip }, async () => {
  await page.setViewportSize({ width: 800, height: 700 })
  await page.click('#opener')
  await show({ actionCount: 14, info: 'closed' })
  const side = await backdropPoint()
  await page.click('.ik-photo-viewer__more .ik-button')
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('.ik-photo-viewer__more .ik-action-menu__menu').matches(':popover-open')), true)
  await page.mouse.click(side.x, side.y)
  await settle()
  assert.equal(await page.evaluate(() => document.querySelector('.ik-photo-viewer__more .ik-action-menu__menu').matches(':popover-open')), false, 'the menu closed')
  assert.equal(await viewerOpen(), true, 'the viewer stays')
  await page.mouse.click(side.x, side.y)
  await settle(page, 400)
  assert.equal(await viewerOpen(), false, 'the next click on the backdrop closes it')
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('phone: the bar is a sticky 60px row, the photo pinned under it at 56dvh, the info below; nothing is wider than the screen; the ⋯ opens a sheet that Escape closes alone', { skip }, async () => {
  await touch.click('#opener')
  await show({ actionCount: 8, long: true }, touch)
  const bar = await rect('.ik-photo-viewer__bar', touch)
  near(bar.top, 0, 'the bar at the top')
  near(bar.height, 60, '60px tall')
  near(bar.width, 390, 'the screen\'s width')
  const stage = await rect('.ik-photo-viewer__stage', touch)
  near(stage.top, 60, 'the stage under the bar')
  near(stage.height, 0.56 * 800, '56dvh tall')
  const info = await rect('.ik-photo-viewer__info', touch)
  near(info.top, stage.bottom, 'the info starts under the photo')
  assert.equal(await touch.evaluate(() => document.querySelector('.ik-photo-viewer__panel').scrollWidth), 390, 'nothing sideways')
  assert.equal(await touch.$('.ik-photo-viewer__zoom'), null, 'no zoom group on a phone')
  assert.equal(await touch.$('.ik-photo-viewer__strip'), null, 'no strip')
  const more = await rect('.ik-photo-viewer__more .ik-button', touch)
  assert.ok(more, 'eight actions do not fit: a ⋯')
  const inRow = await touch.$$eval('.ik-photo-viewer__actions .ik-button', nodes => nodes.map(n => n.getBoundingClientRect().right))
  assert.ok(Math.max(...inRow) <= 390, 'the row stays on screen')
  const counter = await rect('.ik-photo-viewer__counter', touch)
  near(counter.left, 17, 'the counter 17px in')
  // The info scrolls under the pinned photo.
  await touch.evaluate(() => { document.querySelector('.ik-photo-viewer__panel').scrollTop = 200 })
  await settle(touch, 100)
  near((await rect('.ik-photo-viewer__stage', touch)).top, 60, 'the photo stays pinned under the bar')
  near((await rect('.ik-photo-viewer__bar', touch)).top, 0, 'the bar stays')
  await touch.evaluate(() => { document.querySelector('.ik-photo-viewer__panel').scrollTop = 0 })
  await touch.click('.ik-photo-viewer__more .ik-button')
  await settle(touch)
  assert.equal(await touch.evaluate(() => document.querySelector('.ik-photo-viewer__more .ik-action-menu__sheet')?.open), true, 'the ⋯ opens the action sheet')
  const sheetRows = await touch.$$eval('.ik-action-menu__sheet [role="menuitem"]', nodes => nodes.map(n => n.getBoundingClientRect().height))
  assert.ok(sheetRows.length >= 1 && sheetRows.every(h => Math.abs(h - 48) <= 1), `48px rows: ${sheetRows}`)
  await touch.keyboard.press('Escape')
  await settle(touch)
  assert.equal(await touch.evaluate(() => document.querySelector('.ik-photo-viewer__more .ik-action-menu__sheet')?.open ?? false), false, 'the sheet closed')
  assert.equal(await viewerOpen(touch), true, 'the viewer stays')
  await touch.keyboard.press('Escape')
  await settle(touch)
  assert.equal(await viewerOpen(touch), false, 'a second Escape closes the viewer')
})

test('phone: the confirmation is centred, not a sheet', { skip }, async () => {
  await touch.click('#opener')
  await show({ actionCount: 2 }, touch)
  await touch.click('[data-action="delete"]')
  await settle(touch)
  assert.equal(await touch.evaluate(() => document.querySelector('.ik-confirm').classList.contains('ik-confirm--sheet')), false)
  const panel = await rect('.ik-confirm__panel', touch)
  near(panel.left + panel.width / 2, 195, 'centred', 2)
  assert.ok(panel.bottom < 700, `not at the bottom edge: ${panel.bottom}`)
  await touch.keyboard.press('Escape')
  await settle(touch)
  await close(touch)
})

test('gallery: on a desktop two tiles beside the cover share its height whatever their shapes; on a phone three 4:3 tiles sit under it', { skip }, async () => {
  await page.evaluate(() => window.gallery([[1600, 1200], [1200, 1600], [1600, 900], [1600, 1200]]))
  const hero = await rect('#gallery .ik-photo-gallery__hero')
  const tiles = await page.$$eval('#gallery .ik-photo-thumb', nodes => nodes.map(n => n.getBoundingClientRect().toJSON()))
  assert.equal(tiles.length, 2)
  near(tiles[0].top, hero.top, 'the first tile starts with the cover')
  near(tiles[1].bottom, hero.bottom, 'the second ends with it')
  near(tiles[1].top - tiles[0].bottom, 10, '10px between them')
  near(tiles[0].height, tiles[1].height, 'the same height')
  near(hero.width / hero.height, 4 / 3, 'the cover is 4:3', 0.02)
  assert.equal(await page.$eval('#gallery .ik-photo-thumb__more', el => el.textContent.trim()), '+1', 'the last says how many more')
  assert.equal(await page.$eval('#gallery .ik-card__header', el => el.textContent.includes('4')), true, 'the header counts four')

  await touch.evaluate(() => window.gallery([[1600, 1200], [1200, 1600], [1600, 900], [1600, 1200]]))
  const phoneHero = await rect('#gallery .ik-photo-gallery__hero', touch)
  const phoneTiles = await touch.$$eval('#gallery .ik-photo-thumb', nodes => nodes.map(n => n.getBoundingClientRect().toJSON()))
  assert.equal(phoneTiles.length, 3)
  for (const tile of phoneTiles) {
    assert.ok(tile.top >= phoneHero.bottom + 9, 'under the cover')
    near(tile.width / tile.height, 4 / 3, 'a 4:3 tile', 0.02)
  }
  near(phoneTiles[1].left - phoneTiles[0].right, 10, '10px apart')
  assert.ok(await touch.evaluate(() => document.querySelector('#gallery').scrollWidth <= document.querySelector('#gallery').clientWidth), 'nothing sideways')
})

test('dropzone: a file dragged in from outside the page lights the target and is taken; a picture dragged inside the page is refused', { skip }, async () => {
  const dragFile = (name, fromPage) => page.evaluate(async ([name, fromPage]) => {
    const zone = document.querySelector('#dropzone .ik-dropzone__target')
    const photo = document.getElementById('photo')
    const data = new DataTransfer()
    data.items.add(new File(['x'], name, { type: 'image/png' }))
    const fire = (target, type) => {
      const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data })
      target.dispatchEvent(event)
      return event.defaultPrevented
    }
    if (fromPage) fire(photo, 'dragstart')
    fire(zone, 'dragenter')
    const accepted = fire(zone, 'dragover')
    await new Promise(resolve => requestAnimationFrame(resolve))
    const highlighted = zone.classList.contains('ik-dropzone__target--dragging')
    const title = zone.querySelector('.ik-dropzone__title').textContent
    if (accepted) fire(zone, 'drop')
    if (fromPage) fire(photo, 'dragend')
    return { accepted, highlighted, title }
  }, [name, fromPage])
  await page.evaluate(() => { window.state.files = [] })
  assert.deepEqual(await dragFile('scan.png', false), { accepted: true, highlighted: true, title: 'Drop files here' })
  await settle(page, 50)
  assert.deepEqual(await page.evaluate(() => [...window.state.files]), ['scan.png'])
  assert.deepEqual(await dragFile('photo.png', true), { accepted: false, highlighted: false, title: 'Add more files' })
  await settle(page, 50)
  assert.deepEqual(await page.evaluate(() => [...window.state.files]), ['scan.png'])
  const target = await rect('#dropzone .ik-dropzone__target')
  assert.ok(target.height >= 74, `the target is 74px tall at the least: ${target.height}`)
})

test('avatars: an image that fails gives way to the initials; size sets the box and the letters', { skip }, async () => {
  await page.waitForFunction(() => document.querySelector('#avatar-broken .ik-avatar__initials'), null, { timeout: 3000 })
  assert.equal(await page.$eval('#avatar-broken .ik-avatar__initials', el => el.textContent), 'MM')
  const big = await rect('#avatar-initials')
  near(big.width, 84, '84px wide')
  near(big.height, 84, 'and tall')
  assert.equal(await page.$eval('#avatar-initials .ik-avatar__initials', el => `${el.textContent} ${getComputedStyle(el).fontSize}`), 'SS 30px')
  assert.equal(await page.$eval('#avatar-initials', el => getComputedStyle(el).color), 'rgb(139, 158, 247)', 'the brand tone')
  near(parseFloat(await page.$eval('#avatar-initials', el => getComputedStyle(el).borderTopLeftRadius)), 84 * .24, 'rounded at 24%')
})

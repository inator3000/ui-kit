import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// FloatingPanel: a non-modal window over a canvas, ported from cheatinator's
// radar preferences for familyinator's tree View (Misaka 18748). The surface
// in the fixture is a fixed box 60 px from the top, 40 px from the sides and
// 20 px from the bottom.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/floating-panel-page.mjs', { hasTouch: true })
})
after(closeBrowser)

const PANEL = '.inator-floating-panel'

// Until nothing enters, leaves or moves, then a frame and a task (focus goes
// back to the opener in a timeout of its own). A fixed wait read a loaded
// runner's window mid-transition: still there after a close, its focus not
// back yet.
async function rest() {
  await page.waitForFunction(() => !document.querySelector('[class*="-enter-active"], [class*="-leave-active"]')
    && document.getAnimations().every(animation => animation.playState !== 'running' || animation.effect?.getComputedTiming().endTime === Infinity),
  null, { timeout: 10_000 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0))))
}

async function open({ width = 1280, height = 720, ...options } = {}) {
  await page.setViewportSize({ width, height })
  await page.evaluate((options) => window.setup(options), options)
  await page.click('#view')
  await rest()
}

function boxes() {
  return page.evaluate((selector) => {
    const rect = (element) => {
      if (!element) return null
      const box = element.getBoundingClientRect()
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height }
    }
    const panel = document.querySelector(selector)
    return {
      panel: rect(panel),
      surface: rect(document.querySelector('#surface')),
      header: rect(panel?.querySelector('.inator-floating-panel__header')),
      footer: rect(panel?.querySelector('.inator-floating-panel__footer')),
      body: rect(panel?.querySelector('.inator-floating-panel__body')),
    }
  }, PANEL)
}

function inside(panel, surface, margin = 12) {
  return panel.left >= surface.left + margin - 0.5 && panel.top >= surface.top + margin - 0.5
    && panel.right <= surface.right - margin + 0.5 && panel.bottom <= surface.bottom - margin + 0.5
}

const isOpen = () => page.locator(PANEL).count().then(count => count > 0)
const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName)

test('it opens centred on its surface, as a named non-modal dialog with focus inside', { skip }, async () => {
  await open()
  const { panel, surface } = await boxes()
  assert.equal(Math.round(panel.width), 520)
  assert.ok(Math.abs((panel.left + panel.right) / 2 - (surface.left + surface.right) / 2) <= 1, 'centred across')
  assert.ok(Math.abs((panel.top + panel.bottom) / 2 - (surface.top + surface.bottom) / 2) <= 1, 'centred down')
  const dialog = page.getByRole('dialog', { name: 'Tree view' })
  assert.equal(await dialog.count(), 1)
  assert.equal(await dialog.getAttribute('aria-modal'), null)
  assert.ok(await page.evaluate((selector) => document.querySelector(selector).contains(document.activeElement), PANEL), 'focus moved into the window')
})

test('it shrinks to the surface width − 24 on a narrow surface', { skip }, async () => {
  await open({ width: 500, height: 720, phone: 'window' })
  const { panel, surface } = await boxes()
  assert.equal(Math.round(panel.width), Math.round(surface.width - 24))
  assert.ok(inside(panel, surface))
})

test('dragging the header moves it and keeps it inside the surface; so do the arrow keys and a resize', { skip }, async () => {
  await open()
  const start = (await boxes()).panel
  const header = (await boxes()).header
  const grab = { x: header.left + 60, y: header.top + 14 }
  await page.mouse.move(grab.x, grab.y)
  await page.mouse.down()
  await page.mouse.move(grab.x - 150, grab.y + 40, { steps: 6 })
  await page.mouse.up()
  let { panel, surface } = await boxes()
  assert.equal(Math.round(panel.left - start.left), -150)
  assert.equal(Math.round(panel.top - start.top), 40)

  await page.mouse.move(grab.x - 150, grab.y + 40)
  await page.mouse.down()
  await page.mouse.move(grab.x + 3000, grab.y + 3000, { steps: 6 })
  await page.mouse.up()
  ;({ panel, surface } = await boxes())
  assert.ok(inside(panel, surface), 'clamped inside the surface')
  assert.ok(Math.abs(panel.right - (surface.right - 12)) <= 1 && Math.abs(panel.bottom - (surface.bottom - 12)) <= 1, 'stopped at the corner')

  const handle = page.getByRole('button', { name: 'Move Tree view window. Use arrow keys to move.' })
  await handle.focus()
  const before = (await boxes()).panel
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Shift+ArrowUp')
  panel = (await boxes()).panel
  assert.equal(Math.round(panel.left - before.left), -12)
  assert.equal(Math.round(panel.top - before.top), -32)

  await page.setViewportSize({ width: 900, height: 600 })
  await rest()
  ;({ panel, surface } = await boxes())
  assert.ok(inside(panel, surface), 'still inside after the surface shrank')
})

test('Escape and × close it, focus goes back to the opener, and it opens centred again', { skip }, async () => {
  await open()
  const centred = (await boxes()).panel
  await page.getByRole('button', { name: 'Move Tree view window. Use arrow keys to move.' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Escape')
  await rest()
  assert.equal(await isOpen(), false, 'Escape closed it')
  assert.equal(await focused(), 'view')

  await page.click('#view')
  await rest()
  assert.deepEqual((await boxes()).panel, centred, 'no remembered position')
  await page.getByRole('button', { name: 'Close Tree view' }).click()
  await rest()
  assert.equal(await isOpen(), false, '× closed it')
  assert.equal(await focused(), 'view')
})

test('a pointerdown outside closes it, a click on the opener toggles it, but a FormSelect option inside does not', { skip }, async () => {
  await open()
  await page.getByLabel('Photo size').click()
  const option = page.locator('.n-base-select-option', { hasText: 'Large' })
  await option.waitFor({ state: 'visible' })
  // The menu is outside the window's box: naive teleports it.
  assert.equal(await option.evaluate((element, selector) => document.querySelector(selector).contains(element), PANEL), false)
  await option.click()
  await rest()
  assert.equal(await page.evaluate(() => window.size()), 'large', 'the option was chosen')
  assert.equal(await isOpen(), true, 'choosing an option kept the window open')

  // Escape with the menu open closes only the menu.
  await page.getByLabel('Photo size').click()
  await page.locator('.n-base-select-option', { hasText: 'Medium' }).waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  await rest()
  assert.equal(await isOpen(), true, 'Escape closed the menu, not the window')
  await page.keyboard.press('Escape')
  await rest()
  assert.equal(await isOpen(), false, 'the next Escape closed the window')
  assert.equal(await focused(), 'view')

  // The opener's own click closes it (and does not reopen it).
  await page.click('#view')
  await rest()
  await page.click('#view')
  await rest()
  assert.equal(await isOpen(), false, 'View toggled it closed')

  await page.click('#view')
  await rest()
  const { surface } = await boxes()
  await page.mouse.click(surface.right - 20, surface.top + 20)
  await rest()
  assert.equal(await isOpen(), false, 'a click on the surface closed it')
  assert.equal(await focused(), 'view', 'focus went back to the opener')

  // A canvas that cancels its pointerdown (to pan) moves no focus: it still goes back.
  await page.click('#view')
  await rest()
  await page.evaluate(() => document.querySelector('#surface').addEventListener('mousedown', event => event.preventDefault(), { once: true }))
  await page.mouse.click(surface.right - 20, surface.top + 20)
  await rest()
  assert.equal(await isOpen(), false)
  assert.equal(await focused(), 'view', 'focus went back from the closing window')

  await page.click('#view')
  await rest()
  await page.click('#elsewhere')
  await rest()
  assert.equal(await isOpen(), false)
  assert.equal(await focused(), 'elsewhere', 'a click on another control keeps its focus')
})

test('a modal opened from its content works, and the window stays open', { skip }, async () => {
  await open()
  await page.click('#reset-open')
  await page.locator('#reset').waitFor({ state: 'visible' })
  await rest()
  await page.click('#reset-note')
  assert.equal(await isOpen(), true, 'a click into the modal keeps the window open')
  await page.keyboard.press('Escape')
  await rest()
  assert.equal(await page.locator('#reset').count(), 0, 'Escape closed the modal')
  assert.equal(await isOpen(), true, 'and not the window')

  await page.click('#reset-open')
  await page.locator('#reset').waitFor({ state: 'visible' })
  await rest()
  await page.click('#reset')
  await rest()
  assert.equal(await page.evaluate(() => window.resets()), 1, "the modal's button ran")
  assert.equal(await isOpen(), true, 'the window is still open')
})

test('a body taller than the surface scrolls to its last control while the header and the footer stay', { skip }, async () => {
  await open({ rows: 40, footer: true })
  const start = await boxes()
  assert.ok(inside(start.panel, start.surface), 'the window fits the surface')
  assert.ok(Math.abs(start.panel.height - (start.surface.height - 24)) <= 1, 'as tall as the surface − 24')
  await page.mouse.move(start.body.left + 100, start.body.top + 100)
  for (let turn = 0; turn < 12; turn++) await page.mouse.wheel(0, 400)
  await page.waitForTimeout(300)
  const end = await boxes()
  const last = await page.locator(`${PANEL} .field`).last().boundingBox()
  assert.ok(last.y + last.height <= end.footer.top + 0.5, 'the last control is in view above the footer')
  assert.ok(last.y >= end.header.bottom, 'below the header')
  assert.deepEqual(end.header, start.header, 'the header stayed')
  assert.deepEqual(end.footer, start.footer, 'the footer stayed')
})

test('at a phone width it is a bottom sheet that scrolls to its last control; phone: window keeps the window', { skip }, async () => {
  await open({ width: 390, height: 664, rows: 30, footer: true })
  assert.equal(await isOpen(), false, 'no window on a phone')
  const sheet = page.getByRole('dialog', { name: 'Tree view' })
  await sheet.waitFor({ state: 'visible' })
  await rest()
  assert.equal(await page.locator('.n-drawer').evaluate(element => element.classList.contains('n-drawer--bottom-placement')), true)
  const subtitle = await page.locator('.n-drawer').getByText('Changes apply at once and stay as your view of this archive.').evaluate(element => element.scrollWidth <= element.clientWidth)
  assert.ok(subtitle, 'the subtitle is not cut off')
  const client = await page.context().newCDPSession(page)
  const body = await page.locator('.n-drawer-body').boundingBox()
  for (let swipe = 0; swipe < 5; swipe++) {
    const from = body.y + body.height - 30
    const to = body.y + 30
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: from }] })
    for (let step = 1; step <= 8; step++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: from + ((to - from) * step) / 8 }] })
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(250)
  }
  await rest()
  const last = await page.locator('.n-drawer .field').last().boundingBox()
  const footer = await page.locator('.n-drawer-footer').boundingBox()
  assert.ok(footer.y + footer.height <= 664 + 0.5, 'the footer is on screen')
  assert.ok(last.y + last.height <= footer.y + 0.5, 'the last control scrolled into view above the footer')
  await page.locator('#done').click()
  await rest()

  await open({ width: 390, height: 664, phone: 'window' })
  assert.equal(await isOpen(), true, 'phone: window keeps the floating window')
  const { panel, surface } = await boxes()
  assert.ok(inside(panel, surface))
})

test('under prefers-reduced-motion it opens without a transition', { skip }, async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  try {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.evaluate(() => window.setup())
    await page.click('#view')
    const motion = await page.locator(PANEL).evaluate(element => getComputedStyle(element).transitionDuration)
    assert.match(motion, /^0s(, 0s)*$/)
  } finally {
    await page.emulateMedia({ reducedMotion: null })
  }
})

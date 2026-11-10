import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 AppScaffold where a layout engine and the top layer matter. The
// phone's nav is a drawer on a modal dialog: the ☰ opens it with focus on its
// first link, the keyboard cannot leave it, Escape and a choice close it and
// focus is back on the ☰. Its geometry is the root shell's: a 200px sidebar
// (64px collapsed) beside a pane 12px in whose scrollbar's room is kept, rows 42px tall and 6px apart with
// the icon 32px in and the label 8px after it; on a phone a 57px bar over a
// pane 16px in; nothing wider than the window at 1280px or 390px.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-app-scaffold-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 800 }

async function show(viewport, props = {}) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (props) => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    location.hash = '#/things'
    await window.show(props)
    await document.fonts.ready
  }, props)
}

const focused = () => page.evaluate(() => {
  const element = document.activeElement
  // Nothing focused: the document (where a window's own chrome would be).
  if (!element || element === document.body) return { inDrawer: false, name: null }
  return {
    inDrawer: !!element.closest('dialog[open]'),
    name: element.getAttribute('aria-label') || element.textContent.replace(/\s+/g, ' ').trim(),
  }
})

const drawerOpen = () => page.evaluate(() => !!document.querySelector('dialog[open]'))

test('the phone\'s ☰ opens the nav in a drawer that keeps the keyboard inside, and Escape gives focus back', { skip }, async () => {
  await show(PHONE)
  await page.focus('button[aria-label="Open menu"]')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(350)
  assert.equal(await drawerOpen(), true)
  assert.deepEqual(await focused(), { inDrawer: true, name: 'Go to home' }, 'focus starts on its first link')
  assert.equal(await page.getAttribute('button[aria-label="Open menu"]', 'aria-expanded'), 'true')

  const visited = new Set()
  for (let step = 0; step < 16; step += 1) {
    await page.keyboard.press('Tab')
    const now = await focused()
    // Past the drawer's last control the browser's own chrome may take the
    // focus (it does in a window); the page under the drawer never does.
    if (now.name) assert.equal(now.inDrawer, true, `Tab ${step + 1} left the drawer for ${now.name}`)
    visited.add(now.name)
  }
  assert.ok(visited.has('Settings') && visited.has('Things'), [...visited].join())

  await page.keyboard.press('Escape')
  await page.waitForTimeout(350)
  assert.equal(await drawerOpen(), false)
  assert.deepEqual(await focused(), { inDrawer: false, name: 'Open menu' })
})

test('a link chosen in the drawer takes the user there and closes the drawer, the current page\'s link too', { skip }, async () => {
  await show(PHONE)
  await page.click('button[aria-label="Open menu"]')
  await page.waitForTimeout(350)
  await page.click('dialog[open] a[href="#/places"]')
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(() => window.state.route), '/places')
  assert.equal(await drawerOpen(), false)
  assert.equal((await focused()).name, 'Open menu')
  await page.click('button[aria-label="Open menu"]')
  await page.waitForTimeout(350)
  assert.equal(await page.getAttribute('dialog[open] [aria-current="page"]', 'href'), '#/places')
  // The current page's own entry changes no route, and still closes the drawer.
  await page.click('dialog[open] a[href="#/places"]')
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(() => window.state.route), '/places')
  assert.equal(await drawerOpen(), false, 'a choice of the page already shown closes the drawer')
  await page.click('button[aria-label="Open menu"]')
  await page.waitForTimeout(350)
  // A tap on the scrim, beside the panel, closes it too.
  await page.mouse.click(360, 400)
  await page.waitForTimeout(350)
  assert.equal(await drawerOpen(), false)
})

async function geometry() {
  return page.evaluate(() => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const rows = [...document.querySelectorAll('.ik-app__sidebar .ik-app-nav__row')].map(row => ({
      rect: rect(row),
      icon: rect(row.querySelector('.ik-app-nav__icon')),
      label: rect(row.querySelector('.ik-app-nav__label')),
    }))
    const label = document.querySelector('a[href="#/long"] .ik-app-nav__label')
    return {
      sidebar: rect(document.querySelector('.ik-app__sidebar')),
      bar: rect(document.querySelector('.ik-app__bar')),
      page: rect(document.querySelector('#page')),
      rows,
      longCut: label ? label.scrollWidth > label.clientWidth : null,
      longRight: label ? rect(label).right : null,
      overflow: document.documentElement.scrollWidth - innerWidth,
      gutter: (() => { const pane = document.querySelector('.ik-app__scroll'); return pane ? pane.offsetWidth - pane.clientWidth : 0 })(),
      scrolls: (() => { const pane = document.querySelector('.ik-app__scroll'); return pane ? pane.scrollHeight > pane.clientHeight : false })(),
    }
  })
}

test('desktop: the sidebar is 200px, its rows 42px and 6px apart, the page 12px from the pane\'s edge', { skip }, async () => {
  await show(DESKTOP)
  const g = await geometry()
  assert.equal(g.sidebar.width, 200)
  assert.equal(g.sidebar.height, DESKTOP.height)
  assert.equal(g.page.left, 212)
  assert.equal(g.page.top, 12)
  assert.equal(g.page.right, DESKTOP.width - 12 - g.gutter)
  for (const row of g.rows) assert.equal(row.rect.height, 42)
  assert.equal(g.rows[1].rect.top - g.rows[0].rect.bottom, 6)
  assert.equal(g.rows[0].icon.left, 32)
  assert.equal(g.rows[0].label.left - g.rows[0].icon.right, 8)
  assert.equal(g.longCut, true, 'a long label is cut with an ellipsis')
  assert.ok(g.longRight <= 200 - 18, `and ends 18px in (${g.longRight})`)
  assert.equal(g.overflow, 0)
})

test('desktop collapsed: the sidebar is 64px with the icons centred, the page beside it', { skip }, async () => {
  await show(DESKTOP)
  await page.click('button[aria-label="Collapse sidebar"]')
  await page.waitForTimeout(100)
  const g = await geometry()
  assert.equal(g.sidebar.width, 64)
  assert.equal(g.page.left, 64 + 12)
  for (const row of g.rows) assert.ok(Math.abs((row.icon.left + row.icon.right) / 2 - 32) <= 0.5, `icon centred at ${(row.icon.left + row.icon.right) / 2}`)
  assert.equal(g.overflow, 0)
})

// The collapse toggle is a row at the sidebar's foot (Misaka's choice), not
// a round button halfway down its edge: under the bottom nav, over the
// credits, a nav row's geometry; collapsed, its glyph centred in the 64px.
const foot = () => page.evaluate(() => {
  const rect = element => element && element.getBoundingClientRect().toJSON()
  const sidebar = document.querySelector('.ik-app__sidebar')
  const toggle = [...sidebar.querySelectorAll('button')].find(button => /sidebar$/.test(button.getAttribute('aria-label') ?? ''))
  const rows = [...sidebar.querySelectorAll('.ik-app-nav__row')]
  return {
    sidebar: rect(sidebar),
    toggle: rect(toggle),
    glyph: rect(toggle.querySelector('svg')),
    name: toggle.getAttribute('aria-label'),
    lastNav: rect(rows.at(-1)),
    credits: rect(sidebar.querySelector('.ik-app__footer')),
  }
})

test('desktop: the collapse toggle is a 42px row at the sidebar\'s foot, under the bottom nav and over the credits; collapsed, its glyph is centred', { skip }, async () => {
  await show(DESKTOP)
  let g = await foot()
  assert.equal(g.name, 'Collapse sidebar')
  assert.equal(g.toggle.height, 42)
  assert.equal(g.toggle.left, g.sidebar.left)
  assert.ok(g.toggle.right <= g.sidebar.right, 'inside the sidebar, not on its edge')
  assert.ok(g.toggle.top >= g.lastNav.bottom, `under the bottom nav (${g.toggle.top} vs ${g.lastNav.bottom})`)
  assert.ok(g.toggle.bottom <= g.credits.top + 0.5, 'over the credits')
  assert.ok(g.credits.bottom >= g.sidebar.bottom - 0.5, 'the credits last, at the foot')
  assert.ok(g.toggle.top > g.sidebar.top + g.sidebar.height / 2, 'in the bottom half, not the middle')
  assert.ok(Math.abs((g.glyph.left + g.glyph.right) / 2 - (32 + 11)) <= 0.5, `the glyph in a nav row's icon box, 32px in (${g.glyph.left})`)
  await page.click('button[aria-label="Collapse sidebar"]')
  await page.waitForTimeout(100)
  g = await foot()
  assert.equal(g.name, 'Expand sidebar')
  assert.equal(g.sidebar.width, 64)
  assert.equal(g.toggle.height, 42)
  assert.ok(Math.abs((g.glyph.left + g.glyph.right) / 2 - 32) <= 0.5, `the glyph centred (${(g.glyph.left + g.glyph.right) / 2})`)
  assert.equal(g.toggle.bottom, g.sidebar.bottom - 8, '8px off the bottom with no credits under it')
  assert.ok(g.toggle.top >= g.lastNav.bottom, 'still under the bottom nav')
})

test('phone: a 57px bar over the page, 16px in', { skip }, async () => {
  await show(PHONE, { rows: 40 })
  const g = await geometry()
  assert.equal(g.bar.height, 57)
  assert.equal(g.page.left, 16)
  assert.equal(g.page.top, 57 + 16)
  // A phone's scrollbar draws over the page (0); a narrow desktop window keeps its room.
  assert.equal(g.page.right, PHONE.width - 16 - g.gutter)
  assert.equal(g.overflow, 0)
})

test('desktop: a page that grows past the pane moves nothing sideways', { skip }, async () => {
  await show(DESKTOP, { rows: 3 })
  const short = await geometry()
  await show(DESKTOP, { rows: 80 })
  const tall = await geometry()
  assert.ok(tall.scrolls && !short.scrolls, 'one page scrolls and the other does not')
  // Headless Chromium hides scrollbars, so a scrolling page takes no room
  // here by itself; the room the pane keeps for one shows on the short page.
  assert.ok(short.gutter > 0, `the short page keeps the scrollbar's room (${short.gutter}px)`)
  assert.equal(tall.gutter, short.gutter)
  assert.equal(tall.page.left, short.page.left)
  assert.equal(tall.page.right, short.page.right)
})

test('surface content fills the pane edge to edge, on a desktop and a phone', { skip }, async () => {
  for (const viewport of [DESKTOP, PHONE]) {
    await show(viewport, { contentMode: 'surface' })
    const g = await geometry()
    const left = viewport === DESKTOP ? 200 : 0
    const top = viewport === DESKTOP ? 0 : 57
    assert.equal(g.page.left, left)
    assert.equal(g.page.top, top)
    assert.equal(g.page.right, viewport.width)
    assert.equal(g.page.bottom, viewport.height)
  }
})

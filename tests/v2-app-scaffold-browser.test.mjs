import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 AppScaffold where a layout engine and the top layer matter. The
// phone's nav is a drawer on a modal dialog: the ☰ opens it with focus on its
// first link, the keyboard cannot leave it, Escape and a choice close it and
// focus is back on the ☰. Its geometry is the root shell's: a 200px sidebar
// (64px collapsed) beside a pane 12px in whose scrollbar's room is kept, rows 40px tall and 4px apart with
// the 18px icon 22px in (12px inside its pill, which is 10px in from the
// sidebar's edges on a 10px radius) and the label 12px after it, 14px at
// weight 500, 600 on the current page; on a phone a 57px bar over a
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
  await show(PHONE, { brandName: 'Pace' })
  assert.equal(await page.getByRole('link', { name: /Paceinator3000.*home/i }).count(), 1)
  await page.focus('button[aria-label="Open menu"]')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(350)
  assert.equal(await drawerOpen(), true)
  assert.deepEqual(await focused(), { inDrawer: true, name: 'Paceinator3000 — Go to home' }, 'focus starts on its first link')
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

test('desktop: a `notice` slot that renders nothing takes no room above the account', { skip }, async () => {
  // The account sits at the sidebar's foot, so an empty box above it would
  // shrink the nav rather than move it: measure the room between the two.
  const accountTop = () => page.evaluate(() =>
    document.querySelector('aside .ik-app-account').getBoundingClientRect().top
      - document.querySelector('aside nav').getBoundingClientRect().bottom)
  await show(DESKTOP, { account: { name: 'jordan' } })
  const bare = await accountTop()
  await show(DESKTOP, { account: { name: 'jordan' }, notice: 'empty' })
  const empty = await accountTop()
  assert.ok(Math.abs(empty - bare) < 0.5, `nothing between the nav and the account, as without the slot (${empty} vs ${bare})`)
  await show(DESKTOP, { account: { name: 'jordan' }, notice: true })
  assert.ok(await accountTop() > bare + 10, 'a real line sits between them')
})

test('phone without tabs: the `notice` slot is in the drawer above the account, told it is on a phone', { skip }, async () => {
  await show(PHONE, { notice: true, account: { name: 'jordan' } })
  await page.click('button[aria-label="Open menu"]')
  await page.waitForTimeout(350)
  const where = await page.evaluate(() => {
    const drawer = document.querySelector('dialog[open]')
    const line = drawer?.querySelector('#notice')
    const account = drawer?.querySelector('.ik-app-account')
    return {
      text: line?.textContent,
      beforeAccount: !!line && !!account && !!(line.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING),
      outsideDrawer: document.querySelectorAll('#notice').length - (drawer?.querySelectorAll('#notice').length ?? 0),
    }
  })
  assert.deepEqual(where, { text: 'on a phone', beforeAccount: true, outsideDrawer: 0 })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(350)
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
    const rows = [...document.querySelectorAll('.ik-app__sidebar .ik-app-nav__row')].map(row => {
      const pill = getComputedStyle(row, '::before')
      const box = row.getBoundingClientRect()
      return {
        rect: rect(row),
        icon: rect(row.querySelector('.ik-app-nav__icon')),
        label: rect(row.querySelector('.ik-app-nav__label')),
        current: row.getAttribute('aria-current') === 'page',
        weight: getComputedStyle(row.querySelector('.ik-app-nav__label')).fontWeight,
        fontSize: getComputedStyle(row.querySelector('.ik-app-nav__label')).fontSize,
        pill: { left: box.left + parseFloat(pill.left), right: box.right - parseFloat(pill.right), radius: pill.borderTopLeftRadius },
      }
    })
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

test('desktop: the sidebar is 200px, its rows 40px and 4px apart on a pill 10px in, the page 12px from the pane\'s edge', { skip }, async () => {
  await show(DESKTOP)
  const g = await geometry()
  assert.equal(g.sidebar.width, 200)
  assert.equal(g.sidebar.height, DESKTOP.height)
  assert.equal(g.page.left, 212)
  assert.equal(g.page.top, 12)
  assert.equal(g.page.right, DESKTOP.width - 12 - g.gutter)
  for (const row of g.rows) assert.equal(row.rect.height, 40)
  assert.equal(g.rows[1].rect.top - g.rows[0].rect.bottom, 4)
  for (const row of g.rows.filter(row => row.icon)) {
    assert.equal(row.icon.width, 18)
    assert.equal(row.icon.left, 22, 'the icon 12px inside a pill 10px in')
    assert.equal(row.label.left - row.icon.right, 12)
  }
  const current = g.rows.find(row => row.current)
  // The sidebar's inner edge is 199: its 1px border is the line beside the pane.
  assert.deepEqual(current.pill, { left: 10, right: current.rect.right - 10, radius: '10px' }, 'the pill 10px in from the sidebar\'s edges')
  assert.equal(current.rect.right, 199)
  assert.equal(current.weight, '600', 'the current page in 600')
  assert.ok(g.rows.filter(row => !row.current).every(row => row.weight === '500'), 'the others in 500')
  assert.equal(current.fontSize, '14px')
  assert.equal(g.longCut, true, 'a long label is cut with an ellipsis')
  assert.ok(g.longRight <= 200 - 22, `and ends 22px in, inside its pill (${g.longRight})`)
  assert.equal(g.overflow, 0)
})

test('desktop collapsed: the sidebar is 64px with the icons centred, the page beside it', { skip }, async () => {
  await show(DESKTOP)
  await page.click('button[aria-label="Collapse sidebar"]')
  await page.waitForTimeout(300) // past the sidebar's .18s collapse
  const g = await geometry()
  assert.equal(g.sidebar.width, 64)
  assert.equal(g.page.left, 64 + 12)
  for (const row of g.rows) assert.ok(Math.abs((row.icon.left + row.icon.right) / 2 - 32) <= 0.5, `icon centred at ${(row.icon.left + row.icon.right) / 2}`)
  for (const row of g.rows) assert.equal(row.rect.height, 40, 'the same 40px rows')
  assert.equal(g.rows[1].rect.top - g.rows[0].rect.bottom, 4, '4px apart')
  for (const row of g.rows) assert.equal(row.icon.width, 18)
  assert.equal(g.overflow, 0)
  await page.click('button[aria-label="Expand sidebar"]')
  await page.waitForTimeout(300)
})

test('desktop: a group\'s entries keep their indent, 32px further in than the group\'s own row', { skip }, async () => {
  // The fixture's group (Lists) holds the current page's neighbours and is open.
  await show(DESKTOP)
  const g = await page.evaluate(() => {
    const group = document.querySelector('.ik-app__sidebar button.ik-app-nav__row[aria-expanded="true"]')
    const child = group.parentElement.querySelector('.ik-app-nav .ik-app-nav .ik-app-nav__row')
    const inset = row => parseFloat(getComputedStyle(row).paddingLeft)
    return { group: inset(group), child: inset(child), height: child.getBoundingClientRect().height }
  })
  assert.equal(g.child - g.group, 32)
  assert.equal(g.height, 40)
})

test('phone: the drawer\'s rows are the sidebar\'s, 40px and 4px apart, the 18px icon 12px before the label', { skip }, async () => {
  await show(PHONE)
  await page.click('button[aria-label="Open menu"]')
  await page.waitForTimeout(350)
  const rows = await page.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-app-nav__row')].map(row => ({
    rect: row.getBoundingClientRect().toJSON(),
    icon: row.querySelector('.ik-app-nav__icon')?.getBoundingClientRect().toJSON() ?? null,
    label: row.querySelector('.ik-app-nav__label').getBoundingClientRect().toJSON(),
  })))
  assert.ok(rows.length >= 4, 'the drawer holds the nav')
  for (const row of rows) assert.equal(row.rect.height, 40)
  assert.equal(rows[1].rect.top - rows[0].rect.bottom, 4)
  for (const row of rows.filter(row => row.icon)) {
    assert.equal(row.icon.width, 18)
    assert.equal(row.label.left - row.icon.right, 12)
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(350)
})

// The collapse toggle is a small button beside the credits (a
// choice of 1.50.0), not a row of its own: at their right end, centred on
// them, inside the sidebar; collapsed, a » centred under the bottom nav.
const foot = () => page.evaluate(() => {
  const rect = element => element && element.getBoundingClientRect().toJSON()
  const sidebar = document.querySelector('.ik-app__sidebar')
  const toggle = [...sidebar.querySelectorAll('button')].find(button => /sidebar$/.test(button.getAttribute('aria-label') ?? ''))
  const rows = [...sidebar.querySelectorAll('.ik-app-nav__row')]
  return {
    sidebar: rect(sidebar),
    toggle: rect(toggle),
    name: toggle.getAttribute('aria-label'),
    lastNav: rect(rows.at(-1)),
    credits: rect(sidebar.querySelector('.ik-brand-footer')),
  }
})

test('desktop: the collapse toggle is a 28px button at the credits\' right end; collapsed, a » centred under the bottom nav', { skip }, async () => {
  await show(DESKTOP)
  let g = await foot()
  assert.equal(g.name, 'Collapse sidebar')
  assert.equal(g.toggle.height, 28)
  assert.equal(g.toggle.width, 28)
  assert.ok(g.toggle.left >= g.credits.right, 'right of the credits')
  assert.ok(g.toggle.right <= g.sidebar.right - 6, 'inside the sidebar, not on its edge')
  assert.ok(Math.abs((g.toggle.top + g.toggle.bottom) / 2 - (g.credits.top + g.credits.bottom) / 2) <= 0.5, 'centred on the credits')
  assert.ok(g.toggle.top >= g.lastNav.bottom, 'under the bottom nav')
  assert.ok(g.credits.bottom <= g.sidebar.bottom && g.credits.bottom >= g.sidebar.bottom - 24, `the credits last, at the foot (${g.sidebar.bottom - g.credits.bottom}px up)`)
  await page.click('button[aria-label="Collapse sidebar"]')
  await page.waitForTimeout(300)
  g = await foot()
  assert.equal(g.name, 'Expand sidebar')
  assert.equal(g.sidebar.width, 64)
  assert.equal(g.credits, null, 'no credits')
  assert.ok(Math.abs((g.toggle.left + g.toggle.right) / 2 - 32) <= 0.5, `the » centred (${(g.toggle.left + g.toggle.right) / 2})`)
  assert.ok(g.toggle.top >= g.lastNav.bottom, 'still under the bottom nav')
})

// The « is as quiet as the version line beside it (1.51.3: it was
// the muted text colour, brighter than the credits), in the collapsed
// sidebar too, and brightens under the pointer.
test('desktop: the collapse button\'s glyph is the version line\'s colour, collapsed too; hovered it brightens', { skip }, async (t) => {
  await page.evaluate(() => {
    const original = window.fetch
    window.restoreFetch = () => { window.fetch = original }
    window.fetch = async (url, init) => String(url).endsWith('/api/version')
      ? new Response(JSON.stringify({ version: '0.1.0+393.g93352e0a' }), { headers: { 'content-type': 'application/json' } })
      : original(url, init)
  })
  const still = await page.addStyleTag({ content: '.ik-app__collapse { transition: none !important }' })
  t.after(async () => {
    await page.evaluate(() => window.restoreFetch())
    await still.evaluate(element => element.remove())
  })
  await show(DESKTOP)
  await page.waitForSelector('.ik-app__sidebar .ik-brand-footer__version')
  await page.mouse.move(900, 400)
  const colours = () => page.evaluate(() => {
    const glyph = document.querySelector('.ik-app__collapse > svg')
    const line = document.querySelector('.ik-app__sidebar .ik-brand-footer__version')
    return { glyph: getComputedStyle(glyph).color, version: line && getComputedStyle(line).color }
  })
  const open = await colours()
  assert.equal(open.glyph, open.version, `the « (${open.glyph}) in the version's colour (${open.version})`)
  await page.hover('.ik-app__collapse')
  const hovered = await colours()
  assert.notEqual(hovered.glyph, open.version, 'hovered: brighter than the version line')
  await page.click('.ik-app__collapse')
  await page.mouse.move(900, 400)
  await page.waitForTimeout(100)
  const shut = await colours()
  assert.equal(shut.version, null, 'collapsed: no credits')
  assert.equal(shut.glyph, open.version, `collapsed: the » (${shut.glyph}) in the version's colour`)
  await page.hover('.ik-app__collapse')
  assert.notEqual((await colours()).glyph, open.version, 'collapsed and hovered: brighter')
  await page.click('.ik-app__collapse')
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

test('the explicit home name is used on desktop, phone bar and drawer', { skip }, async () => {
  const homeAriaLabel = 'My studio — Start'
  const home = page.getByRole('link', { name: homeAriaLabel, exact: true })
  await show(DESKTOP, { homeAriaLabel })
  assert.equal(await home.count(), 1)
  await show(PHONE, { homeAriaLabel })
  assert.equal(await home.count(), 1)
  await page.click('button[aria-label="Open menu"]')
  await page.waitForSelector('dialog[open]')
  assert.equal(await page.getByRole('dialog').getByRole('link', { name: homeAriaLabel, exact: true }).count(), 1)
})

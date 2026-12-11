import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'
import { contrast, dividerOnSurface } from './support/contrast.mjs'
import { popupAtRest, popupMidway, sameBoxes } from './support/popup-motion.mjs'

// The account at the foot of the v2 AppScaffold (`account`, `workspaces`,
// `activeWorkspace`): a block that opens a menu of the user, the workspaces
// to switch to and the application's bottom entries (Settings, Sign out),
// on a desktop, in the collapsed sidebar and in the phone's drawer; the
// small collapse button beside the credits; and the bottom nav as rows
// when no account is given.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-app-scaffold-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 800 }
const ACCOUNT = { name: 'jordan', subtitle: 'jordan.test · owner' }
const WORKSPACES = [{ id: 1, name: 'Home' }, { id: 2, name: 'Office' }, { id: 3, name: "Parents' house" }]

async function show(viewport, props = {}) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (props) => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    location.hash = '#/things'
    await window.show(props)
    await document.fonts.ready
  }, props)
}

const withAccount = (more = {}) => ({ account: ACCOUNT, workspaces: WORKSPACES, activeWorkspace: 1, ...more })
const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.state)))

// The account's button and its menu (scoped by `aria-controls`: a closed
// popover keeps its rows in the DOM).
const block = (scope = 'body') => `${scope} button[aria-haspopup="menu"]`
async function menu(scope = 'body') {
  return page.evaluate((selector) => {
    const button = document.querySelector(selector)
    const list = button && document.getElementById(button.getAttribute('aria-controls'))
    const panel = list?.closest('[popover]')
    const open = !!panel?.matches(':popover-open')
    // What a screen reader reads: the words, a space between the boxes,
    // nothing under `aria-hidden` (the initials on a badge).
    const text = (element) => {
      const parts = []
      const walk = (node) => {
        if (node.nodeType === Node.TEXT_NODE) parts.push(node.textContent)
        if (node.nodeType !== Node.ELEMENT_NODE || node.getAttribute('aria-hidden') === 'true') return
        const box = getComputedStyle(node).display !== 'inline'
        if (box) parts.push(' ')
        node.childNodes.forEach(walk)
        if (box) parts.push(' ')
      }
      element.childNodes.forEach(walk)
      return parts.join('').replace(/\s+/g, ' ').trim()
    }
    return {
      expanded: button?.getAttribute('aria-expanded'),
      open,
      label: list?.getAttribute('aria-label') ?? null,
      header: panel ? text(panel.firstElementChild) : null,
      items: open ? [...list.querySelectorAll('[role^="menuitem"]')].map(item => ({
        role: item.getAttribute('role'),
        name: text(item),
        href: item.getAttribute('href'),
        checked: item.getAttribute('aria-checked'),
      })) : [],
      headings: open ? [...list.querySelectorAll('.ik-action-menu__heading')].map(text) : [],
      rect: open ? panel.getBoundingClientRect().toJSON() : null,
      name: button ? text(button) : null,
      button: button?.getBoundingClientRect().toJSON(),
    }
  }, block(scope))
}

const focused = () => page.evaluate(() => {
  const element = document.activeElement
  if (!element || element === document.body) return null
  if (element.getAttribute('aria-haspopup') === 'menu') return 'account'
  return [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE || (node.nodeType === Node.ELEMENT_NODE && node.getAttribute('aria-hidden') !== 'true'))
    .map(node => node.textContent).join(' ').replace(/\s+/g, ' ').trim()
})

const settle = (ms = 250) => page.waitForTimeout(ms)

test('desktop: the account block names the workspace and the user, and opens a menu of the user, the workspaces and Settings and Sign out', { skip }, async () => {
  await show(DESKTOP, withAccount())
  assert.equal((await menu()).name, 'Home jordan')
  // The bottom entries are in the menu now, not rows in the nav.
  assert.equal(await page.locator('.ik-app__sidebar nav a[href="#/settings"]').count(), 0)

  await page.click(block())
  await settle()
  const m = await menu()
  assert.equal(m.open, true)
  assert.equal(m.expanded, 'true')
  assert.equal(m.label, 'Account')
  assert.match(m.header, /jordan/)
  assert.match(m.header, /jordan\.test · owner/)
  assert.doesNotMatch(m.header, /Home/, 'the workspace is said once, on the block and in its list')
  assert.deepEqual(m.headings, ['Workspaces'])
  assert.deepEqual(m.items.map(item => item.name), ['Home', 'Office', "Parents' house", 'Settings', 'Sign out'])
  assert.deepEqual(m.items.slice(0, 3).map(item => [item.role, item.checked]), [['menuitemradio', 'true'], ['menuitemradio', 'false'], ['menuitemradio', 'false']])
  assert.equal(m.items[3].href, '#/settings', 'Settings is a link')
  // The workspaces' badges and the Settings and Sign out glyphs, at the nav's glyph size.
  const glyphs = await page.evaluate((selector) => {
    const list = document.getElementById(document.querySelector(selector).getAttribute('aria-controls'))
    // The glyph's own box, or a workspace's badge in its place: whatever is drawn there.
    const menuIcons = [...list.querySelectorAll('.ik-action-menu__icon')].map(icon => (icon.firstElementChild ?? icon).getBoundingClientRect().width)
    const navIcon = document.querySelector('.ik-app__sidebar .ik-app-nav__icon').getBoundingClientRect().width
    return { menuIcons, navIcon }
  }, block())
  assert.ok(glyphs.menuIcons.length >= 5, 'the workspaces and the bottom entries carry their glyphs')
  for (const width of glyphs.menuIcons) assert.equal(width, glyphs.navIcon, `a menu glyph ${width}px, the nav's ${glyphs.navIcon}px`)
  assert.ok(m.rect.bottom <= m.button.top, 'the menu stands above the block')
  assert.equal(await focused(), 'Home', 'focus on the first item')

  await page.click(`#${await page.getAttribute(block(), 'aria-controls')} a[href="#/settings"]`)
  await settle()
  assert.equal((await state()).route, '/settings')
  assert.equal((await menu()).open, false)
  assert.equal(await focused(), 'account', 'focus back on the block')
})

test('Sign out in the account menu signs out with `signOut`', { skip }, async () => {
  await show(DESKTOP, withAccount({ signOut: true }))
  await page.click(block())
  await settle()
  await page.locator('[role="menu"] button', { hasText: 'Sign out' }).click()
  await settle()
  const s = await state()
  assert.equal(s.signOuts, 1)
  assert.equal(s.route, '/login')
  assert.deepEqual(s.selected, [], 'not reported as `select`')
})

test('a workspace chosen is reported with its id and closes the menu; the one in use reports nothing', { skip }, async () => {
  await show(DESKTOP, withAccount())
  await page.click(block())
  await settle()
  await page.locator('[role="menuitemradio"]', { hasText: 'Office' }).click()
  await settle()
  assert.deepEqual((await state()).workspaces, [2])
  assert.equal((await menu()).open, false)
  assert.equal(await focused(), 'account')

  // By the keyboard: the block reached with Tab (the focus the click left is
  // the pointer's, whose arrows are the page's), ArrowDown opens with the
  // first item focused, Enter chooses.
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  assert.equal(await focused(), 'account')
  await page.keyboard.press('ArrowDown')
  await settle()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await settle()
  assert.deepEqual((await state()).workspaces, [2, 3])

  await page.click(block())
  await settle()
  await page.locator('[role="menuitemradio"]', { hasText: 'Home' }).click()
  await settle()
  assert.deepEqual((await state()).workspaces, [2, 3], 'Home is in use: nothing to report')
})

test('with one workspace the menu has no workspace list; with none, the block is the user', { skip }, async () => {
  await show(DESKTOP, withAccount({ workspaces: [{ id: 'w1', name: 'Home' }], activeWorkspace: 'w1' }))
  assert.equal((await menu()).name, 'Home jordan')
  await page.click(block())
  await settle()
  let m = await menu()
  assert.deepEqual(m.headings, [])
  assert.deepEqual(m.items.map(item => item.name), ['Settings', 'Sign out'])

  await show(DESKTOP, { account: ACCOUNT })
  assert.equal((await menu()).name, 'jordan jordan.test · owner')
  await page.click(block())
  await settle()
  m = await menu()
  assert.deepEqual(m.items.map(item => item.name), ['Settings', 'Sign out'])
})

test('a badge on a bottom entry stays: at its row\'s end in the menu, and a dot on the closed block', { skip }, async () => {
  const bottomNav = [{ label: 'Settings', key: '/settings', icon: null, badge: '2' }, { label: 'Sign out', key: '__logout', icon: null }]
  await show(DESKTOP, withAccount({ bottomNav }))
  const dot = () => page.locator(`${block()} .ik-app-account__dot`).count()
  assert.equal(await dot(), 1, 'the closed block says something waits')
  assert.equal((await menu()).name, 'Home jordan Settings 2', 'and says what, to a screen reader')
  await page.click(block())
  await settle()
  assert.deepEqual((await menu()).items.slice(3).map(item => item.name), ['Settings 2', 'Sign out'])

  // A group's own badge has no row in the menu, so no dot either; its entries' do.
  const group = { label: 'More', key: 'more', icon: null, badge: '5', children: [{ label: 'Help', key: '/help', icon: null }] }
  await show(DESKTOP, withAccount({ bottomNav: [group] }))
  assert.equal(await dot(), 0, 'no row with a count, no dot')
  assert.equal((await menu()).name, 'Home jordan')

  await show(DESKTOP, withAccount())
  assert.equal(await dot(), 0, 'no badge, no dot')
})

test('Escape closes the account menu with focus back on the block; a press outside closes it', { skip }, async () => {
  await show(DESKTOP, withAccount())
  await page.focus(block())
  await page.keyboard.press('Enter')
  await settle()
  assert.equal((await menu()).open, true)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal((await menu()).open, false)
  assert.equal((await menu()).expanded, 'false')
  assert.equal(await focused(), 'account')

  await page.click(block())
  await settle()
  assert.equal((await menu()).open, true)
  await page.mouse.click(700, 300)
  await settle()
  assert.equal((await menu()).open, false)
})

// thinginator's account menu (no workspaces): opened with a click, focus is
// on Settings without the ring, and Shift alone lit it.
test('opened with a click, Shift or Caps Lock alone leave the focused row without the ring; ArrowDown brings it', { skip }, async () => {
  await show(DESKTOP, { account: ACCOUNT })
  await page.click(block())
  await settle()
  const ring = () => page.evaluate(() => {
    const style = getComputedStyle(document.activeElement)
    return { ring: style.boxShadow !== 'none', lit: style.backgroundColor !== 'rgba(0, 0, 0, 0)' }
  })
  assert.equal(await focused(), 'Settings')
  assert.deepEqual(await ring(), { ring: false, lit: false }, 'a click: no ring')
  for (const key of ['Shift', 'CapsLock', 'CapsLock']) {
    await page.keyboard.press(key)
    assert.deepEqual(await ring(), { ring: false, lit: false }, `${key} alone: still no ring`)
  }
  await page.keyboard.press('ArrowDown')
  assert.equal(await focused(), 'Sign out')
  assert.deepEqual(await ring(), { ring: true, lit: true }, 'ArrowDown: the ring')
  await page.keyboard.press('Escape')
  await settle()
})

// The line under the name and the one between the workspaces and the
// bottom entries were --color-divider, about 1:1 on the menu's surface.
test('the account menu\'s lines are seen on it: under the name, between the workspaces and Settings', { skip }, async () => {
  await show(DESKTOP, withAccount())
  await page.click(block())
  await settle()
  const panel = `[id="${await page.getAttribute(block(), 'aria-controls')}"]`
  const lines = {
    'under the name': `.ik-app-account__menu:has(> ${panel}) > .ik-action-menu__divider`,
    'between the workspaces and Settings': `${panel} > .ik-action-menu__divider`,
  }
  for (const [where, selector] of Object.entries(lines)) {
    const seen = await page.evaluate(dividerOnSurface, selector)
    assert.ok(seen, `${where}: a line`)
    assert.ok(Math.abs(seen.height - 1) <= 0.5, `${where}: 1px (${seen.height})`)
    const ratio = contrast(seen.line, seen.surface)
    assert.ok(ratio >= 1.5, `${where}: ${seen.line} on ${seen.surface} is ${ratio.toFixed(2)}:1`)
  }
  await page.keyboard.press('Escape')
  await settle()
})

// The open menu's rows in order: a line as '—', a heading as '# <words>',
// an item by its words.
const rowsInOrder = () => page.evaluate((selector) => {
  const list = document.getElementById(document.querySelector(selector).getAttribute('aria-controls'))
  return [...list.children].map((row) => {
    if (row.getAttribute('role') === 'separator') return '—'
    if (row.classList.contains('ik-action-menu__heading')) return `# ${row.textContent.trim()}`
    return row.querySelector('.ik-action-menu__label')?.textContent.trim() ?? row.textContent.trim()
  })
}, block())

async function openRows(props) {
  await show(DESKTOP, props)
  await page.click(block())
  await settle()
  const rows = await rowsInOrder()
  await page.keyboard.press('Escape')
  await settle()
  return rows
}

test('Sign out stands apart: a line between it and Settings, the same line as between the workspaces and Settings', { skip }, async () => {
  await show(DESKTOP, withAccount())
  await page.click(block())
  await settle()
  assert.deepEqual(await rowsInOrder(), ['# Workspaces', 'Home', 'Office', "Parents' house", '—', 'Settings', '—', 'Sign out'])
  // Drawn alike: the line above Sign out is the one above Settings.
  const look = await page.evaluate((selector) => {
    const list = document.getElementById(document.querySelector(selector).getAttribute('aria-controls'))
    const lines = [...list.querySelectorAll(':scope > [role="separator"]')]
    return lines.map((line) => {
      const style = getComputedStyle(line)
      return [line.getBoundingClientRect().height, style.backgroundColor, style.marginTop, style.marginBottom].join(' ')
    })
  }, block())
  assert.equal(look.length, 2)
  assert.equal(look[1], look[0], `the lines: ${JSON.stringify(look)}`)
  await page.keyboard.press('Escape')
  await settle()

  const settings = { label: 'Settings', key: '/settings', icon: null }
  const signOut = { label: 'Sign out', key: '__logout', icon: null }
  const help = { label: 'Help', key: '/help', icon: null }
  // One workspace, no list: Settings, a line, Sign out.
  assert.deepEqual(await openRows({ account: ACCOUNT, bottomNav: [settings, signOut] }), ['Settings', '—', 'Sign out'])
  // The application's own line there is the one line.
  assert.deepEqual(await openRows({ account: ACCOUNT, bottomNav: [settings, { type: 'divider', key: 'line' }, signOut] }), ['Settings', '—', 'Sign out'])
  // An entry after Sign out keeps its place, under a line of its own.
  assert.deepEqual(await openRows({ account: ACCOUNT, bottomNav: [settings, signOut, help] }), ['Settings', '—', 'Sign out', '—', 'Help'])
  // Nothing under Sign out: no line under it either, the application's dropped.
  assert.deepEqual(await openRows({ account: ACCOUNT, bottomNav: [settings, signOut, { type: 'divider', key: 'end' }] }), ['Settings', '—', 'Sign out'])
  // Sign out alone: nothing to set it apart from.
  assert.deepEqual(await openRows({ account: ACCOUNT, bottomNav: [signOut] }), ['Sign out'])
  // A menu without Sign out is as before: no line among its entries.
  assert.deepEqual(await openRows(withAccount({ bottomNav: [settings, help] })), ['# Workspaces', 'Home', 'Office', "Parents' house", '—', 'Settings', 'Help'])
  // Its stray lines are drawn once: none under the workspaces' own, one for two in a row, none at the end.
  const line = key => ({ type: 'divider', key })
  assert.deepEqual(
    await openRows(withAccount({ bottomNav: [line('start'), settings, line('a'), line('b'), help, line('end')] })),
    ['# Workspaces', 'Home', 'Office', "Parents' house", '—', 'Settings', '—', 'Help'],
  )
})

// Where each row's words begin, by name, from the open menu's left edge.
const labelStarts = () => page.evaluate((selector) => {
  const list = document.getElementById(document.querySelector(selector).getAttribute('aria-controls'))
  const left = list.getBoundingClientRect().left
  return Object.fromEntries([...list.querySelectorAll('[role^="menuitem"]')].map(item => {
    const label = item.querySelector('.ik-action-menu__label')
    return [label.textContent.trim(), Math.round((label.getBoundingClientRect().left - left) * 10) / 10]
  }))
}, block())

test('the account menu\'s words stand in one column, rows without a glyph among rows with one too (thinginator\'s New workspace under Settings\' cog)', { skip }, async () => {
  const workspaceNav = [{ label: 'New workspace', key: 'new-workspace', icon: null }, { label: 'Manage workspaces', key: '/settings/workspaces', icon: null }]
  let column
  for (const props of [withAccount({ workspaceNav }), { account: ACCOUNT, workspaceNav }]) {
    await show(DESKTOP, props)
    await page.click(block())
    await settle()
    const starts = await labelStarts()
    assert.ok('New workspace' in starts && 'Settings' in starts, `the rows: ${Object.keys(starts)}`)
    assert.equal(new Set(Object.values(starts)).size, 1, `every row's words begin at one x: ${JSON.stringify(starts)}`)
    column = starts.Settings
    await page.keyboard.press('Escape')
    await settle()
  }

  // No glyph on any row: no empty room for one either, the words start where the glyphs would.
  const bottomNav = [{ label: 'Settings', key: '/settings', icon: null }, { label: 'Sign out', key: '__logout', icon: null }]
  await show(DESKTOP, { account: ACCOUNT, bottomNav })
  await page.click(block())
  await settle()
  const plain = await labelStarts()
  assert.equal(new Set(Object.values(plain)).size, 1, `one column: ${JSON.stringify(plain)}`)
  assert.ok(plain.Settings <= column - 18, `no room kept for a glyph: ${plain.Settings}px, ${column}px with glyphs`)
  await page.keyboard.press('Escape')
  await settle()
})

test('collapsed: the account is its badge, which opens the same menu beside the sidebar', { skip }, async () => {
  await show(DESKTOP, withAccount())
  await page.click('button[aria-label="Collapse sidebar"]')
  await settle(100)
  const b = await menu()
  assert.ok(b.button.width <= 40, `the badge alone (${b.button.width}px)`)
  assert.equal(b.name, 'Home jordan', 'still named by the workspace and the user')
  await page.click(block())
  await settle()
  const m = await menu()
  assert.equal(m.open, true)
  assert.deepEqual(m.items.map(item => item.name), ['Home', 'Office', "Parents' house", 'Settings', 'Sign out'])
  assert.ok(m.rect.left >= 64, `right of the sidebar (${m.rect.left})`)
  assert.ok(Math.abs(m.rect.bottom - m.button.bottom) <= 1, `its foot on the button's (${m.rect.bottom} vs ${m.button.bottom})`)
  await page.locator('[role="menuitemradio"]', { hasText: 'Office' }).click()
  await settle()
  assert.deepEqual((await state()).workspaces, [2])
})

test('phone: the drawer has the account block; its menu opens over the drawer, Escape closes the menu alone, a choice closes both', { skip }, async () => {
  await show(PHONE, withAccount())
  await page.click('button[aria-label="Open menu"]')
  await settle(350)
  const drawerOpen = () => page.evaluate(() => !!document.querySelector('dialog[open]'))
  await page.click(block('dialog[open]'))
  await settle()
  let m = await menu('dialog[open]')
  assert.equal(m.open, true)
  assert.deepEqual(m.items.map(item => item.name), ['Home', 'Office', "Parents' house", 'Settings', 'Sign out'])
  assert.ok(m.rect.left >= 0 && m.rect.right <= PHONE.width, 'inside the screen')
  await page.keyboard.press('Escape')
  await settle(350)
  m = await menu('dialog[open]')
  assert.equal(m.open, false)
  assert.equal(await drawerOpen(), true, 'the drawer stays')
  assert.equal(await focused(), 'account')

  await page.click(block('dialog[open]'))
  await settle()
  await page.click(`#${await page.getAttribute(block('dialog[open]'), 'aria-controls')} a[href="#/settings"]`)
  await settle(350)
  assert.equal((await state()).route, '/settings')
  assert.equal(await drawerOpen(), false)
})

test('without `account`, the bottom nav is rows at the foot of the nav, as before', { skip }, async () => {
  await show(DESKTOP)
  assert.equal(await page.locator(block()).count(), 0, 'no account block')
  await page.click('.ik-app__sidebar a[href="#/settings"]')
  await settle()
  assert.equal((await state()).route, '/settings')
  await page.locator('.ik-app__sidebar button', { hasText: 'Sign out' }).click()
  await settle()
  assert.deepEqual((await state()).selected, ['__logout'])

  await show(PHONE)
  await page.click('button[aria-label="Open menu"]')
  await settle(350)
  assert.equal(await page.locator('dialog[open] a[href="#/settings"]').count(), 1)
})

// A long workspace list in the desktop menu (an account can have twenty): the list
// scrolls on its own, a cut row under the last whole one saying there is
// more, and the rows after it never leave the panel.
const MANY = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `Workspace ${i + 1}` }))
const MANAGE = [{ label: 'Manage workspaces', key: '/settings/workspaces', icon: null }]

async function longMenu(scrollTo) {
  return page.evaluate(({ selector, scrollTo }) => {
    const button = document.querySelector(selector)
    const list = document.getElementById(button.getAttribute('aria-controls'))
    const panel = list.closest('[popover]')
    const name = item => [...item.childNodes]
      .filter(node => node.nodeType === Node.TEXT_NODE || (node.nodeType === Node.ELEMENT_NODE && node.getAttribute('aria-hidden') !== 'true'))
      .map(node => node.textContent).join(' ').replace(/\s+/g, ' ').trim()
    const items = [...list.querySelectorAll('[role^="menuitem"]')]
    const row = label => items.find(item => name(item) === label)
    const radios = items.filter(item => item.getAttribute('role') === 'menuitemradio')
    // What scrolls the workspaces, short of the panel itself.
    let scroller = radios[0].parentElement
    while (scroller && scroller !== panel) {
      const overflow = getComputedStyle(scroller).overflowY
      if ((overflow === 'auto' || overflow === 'scroll') && scroller.scrollHeight > scroller.clientHeight + 1) break
      scroller = scroller.parentElement
    }
    if (scroller === panel) scroller = null
    if (scroller && scrollTo === 'top') scroller.scrollTop = 0
    if (scroller && scrollTo === 'bottom') scroller.scrollTop = scroller.scrollHeight
    // Seen: the points down a row's middle (top, centre, foot) are the row's
    // own, nothing scrolled over it or clipping it. Part seen: one of them is.
    const points = (item) => {
      const r = item.getBoundingClientRect()
      return [r.top + 3, r.top + r.height / 2, r.bottom - 3].map(y => item.contains(document.elementFromPoint(r.left + r.width / 2, y)))
    }
    const seen = item => !!item && points(item).every(Boolean)
    const partly = item => !!item && points(item).some(Boolean) && !seen(item)
    // How much of each cut row the list shows, in tenths.
    const box = scroller?.getBoundingClientRect()
    const shown = (item) => {
      const r = item.getBoundingClientRect()
      return Math.round(10 * (Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top)) / r.height)
    }
    return {
      scroller: !!scroller,
      cutShown: box ? radios.filter(partly).map(shown) : [],
      rows: scroller ? scroller.clientHeight / radios[0].getBoundingClientRect().height : null,
      whole: radios.filter(seen).map(name),
      cut: radios.filter(partly).map(name),
      panelScrolls: panel.scrollHeight > panel.clientHeight + 1,
      foot: ['Manage workspaces', 'Settings', 'Sign out'].filter(label => seen(row(label))),
      signOutTop: row('Sign out')?.getBoundingClientRect().top,
    }
  }, { selector: block(), scrollTo })
}

test('desktop, 20 workspaces: the list scrolls on its own at about 7½ rows, opens on the current one, and Manage workspaces, Settings and Sign out stay in view', { skip }, async () => {
  await show(DESKTOP, withAccount({ workspaces: MANY, activeWorkspace: 15, workspaceNav: MANAGE }))
  await page.click(block())
  await settle()
  const opened = await longMenu()
  assert.equal(opened.scroller, true, 'the workspaces scroll inside the menu')
  assert.ok(opened.rows > 7.2 && opened.rows < 7.8, `about 7½ rows in view (${opened.rows})`)
  assert.ok(opened.whole.includes('Workspace 15'), `the current one is in view as the menu opens (${opened.whole})`)
  assert.deepEqual(opened.cutShown, [5], 'and half a row under the whole ones says there is more')
  assert.equal(opened.panelScrolls, false, 'the panel itself does not scroll')
  assert.deepEqual(opened.foot, ['Manage workspaces', 'Settings', 'Sign out'])

  const top = await longMenu('top')
  assert.deepEqual(top.whole, MANY.slice(0, 7).map(one => one.name))
  assert.deepEqual(top.cut, ['Workspace 8'], 'the row under the last whole one is cut: there is more')
  assert.deepEqual(top.foot, ['Manage workspaces', 'Settings', 'Sign out'])

  const bottom = await longMenu('bottom')
  assert.ok(bottom.whole.includes('Workspace 20'), 'the last one is reached by scrolling the list')
  assert.deepEqual(bottom.foot, ['Manage workspaces', 'Settings', 'Sign out'])
  assert.equal(bottom.signOutTop, top.signOutTop, 'Sign out does not move as the list scrolls')

  await page.locator('[role="menuitemradio"]', { hasText: 'Workspace 20' }).click()
  await settle()
  assert.deepEqual((await state()).workspaces, [20])

  // A short window: the list gives way, the rows under it stay.
  await show({ width: 1280, height: 460 }, withAccount({ workspaces: MANY, activeWorkspace: 15, workspaceNav: MANAGE }))
  await page.click(block())
  await settle()
  const short = await longMenu()
  assert.equal(short.panelScrolls, false, 'the panel itself does not scroll')
  assert.ok(short.rows >= 2.4 && short.rows < 7.2, `fewer rows of workspaces (${short.rows})`)
  assert.ok(short.whole.includes('Workspace 15'), 'the current one still in view')
  assert.deepEqual(short.foot, ['Manage workspaces', 'Settings', 'Sign out'])
})

test('desktop, 3 workspaces: nothing scrolls and nothing is cut', { skip }, async () => {
  await show(DESKTOP, withAccount({ workspaceNav: MANAGE }))
  await page.click(block())
  await settle()
  const m = await longMenu()
  assert.equal(m.scroller, false)
  assert.deepEqual(m.whole, ['Home', 'Office', "Parents' house"])
  assert.deepEqual(m.cut, [])
})

// The menu fades out as it came in: halfway out it is the open menu, a
// little paler and lower, not a row of the user beside the entries (the
// column was the open menu's alone, so the fade drew the name beside them).
// The block's own name stays where it was all the while.
const WIDE = { width: 1440, height: 900 }
const MENU = '.ik-app__sidebar .ik-app-account__menu'
const NAMES = ['.ik-app-account__who', '.ik-app-account__who .ik-app-account__primary', '.ik-app-account__who .ik-app-account__secondary', '.ik-action-menu__list']
const label = () => page.evaluate(() => document.querySelector('.ik-app__sidebar .ik-app-account__block .ik-app-account__primary').getBoundingClientRect().toJSON())
const sameLabel = (actual, expected, when) => {
  for (const side of ['x', 'y', 'width', 'height']) {
    assert.ok(Math.abs(actual[side] - expected[side]) <= 1, `the block's name ${when}: ${side} ${actual[side]} against ${expected[side]}`)
  }
}

for (const [who, props] of [['the user alone (thinginator)', { account: ACCOUNT }], ['with workspaces', withAccount()]]) {
  test(`desktop, ${who}: the menu fades out as the open menu, the name over the entries, and the block's name stays put`, { skip }, async () => {
    await show(WIDE, props)
    const before = await label()
    await page.click(block())
    await settle()
    const open = await popupAtRest(page, MENU, NAMES)
    await page.keyboard.press('Escape')
    const halfway = await popupMidway(page, MENU, NAMES)
    assert.ok(halfway.opacity > 0 && halfway.opacity < 1, `halfway out: opacity ${halfway.opacity}`)
    // It leaves the way ActionMenu sends a panel at its placement: one
    // above its button (the sidebar's foot) down, one below it up.
    const away = halfway.placement === 'top' ? halfway.shift.y : -halfway.shift.y
    assert.ok(away > 0 && away < 4, `halfway out (${halfway.placement}): ${halfway.shift.y}px`)
    sameBoxes(assert, halfway, open, 'halfway out')
    sameLabel(await label(), before, 'halfway out')
    await settle()
    assert.equal((await menu()).open, false)
    sameLabel(await label(), before, 'closed again')
  })
}

test('desktop: the menu still fades in, every time, laid out as it will stay', { skip }, async () => {
  await show(WIDE, { account: ACCOUNT })
  for (const time of ['first', 'second']) {
    await page.click(block())
    const halfway = await popupMidway(page, MENU, NAMES)
    await settle()
    const open = await popupAtRest(page, MENU, NAMES)
    assert.ok(halfway.running > 0, `${time} open: a transition runs`)
    assert.ok(halfway.opacity > 0 && halfway.opacity < 1, `${time} open, halfway in: opacity ${halfway.opacity}`)
    assert.ok(halfway.shift.y !== 0 && Math.abs(halfway.shift.y) < 4, `${time} open, halfway in: ${halfway.shift.y}px`)
    assert.equal(open.opacity, 1)
    assert.deepEqual(open.shift, { x: 0, y: 0 })
    sameBoxes(assert, halfway, open, `${time} open, halfway in`)
    await page.keyboard.press('Escape')
    await settle()
  }
})

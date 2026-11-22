import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'
import { contrast, dividerOnSurface } from './support/contrast.mjs'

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
const ACCOUNT = { name: 'misaka', subtitle: 'misaka.eth · owner' }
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
  assert.equal((await menu()).name, 'Home misaka')
  // The bottom entries are in the menu now, not rows in the nav.
  assert.equal(await page.locator('.ik-app__sidebar nav a[href="#/settings"]').count(), 0)

  await page.click(block())
  await settle()
  const m = await menu()
  assert.equal(m.open, true)
  assert.equal(m.expanded, 'true')
  assert.equal(m.label, 'Account')
  assert.match(m.header, /misaka/)
  assert.match(m.header, /misaka\.eth · owner/)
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
  assert.equal((await menu()).name, 'Home misaka')
  await page.click(block())
  await settle()
  let m = await menu()
  assert.deepEqual(m.headings, [])
  assert.deepEqual(m.items.map(item => item.name), ['Settings', 'Sign out'])

  await show(DESKTOP, { account: ACCOUNT })
  assert.equal((await menu()).name, 'misaka misaka.eth · owner')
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
  assert.equal((await menu()).name, 'Home misaka Settings 2', 'and says what, to a screen reader')
  await page.click(block())
  await settle()
  assert.deepEqual((await menu()).items.slice(3).map(item => item.name), ['Settings 2', 'Sign out'])

  // A group's own badge has no row in the menu, so no dot either; its entries' do.
  const group = { label: 'More', key: 'more', icon: null, badge: '5', children: [{ label: 'Help', key: '/help', icon: null }] }
  await show(DESKTOP, withAccount({ bottomNav: [group] }))
  assert.equal(await dot(), 0, 'no row with a count, no dot')
  assert.equal((await menu()).name, 'Home misaka')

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
  assert.equal(b.name, 'Home misaka', 'still named by the workspace and the user')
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

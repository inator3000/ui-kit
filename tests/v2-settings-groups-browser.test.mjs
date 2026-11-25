import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The SettingsDialog's nav in groups (Account, Workspace with its switcher,
// Instance only when the application lists its sections), an application's
// own page in the group it names, and the kit's pages behind one flat URL
// each.
after(closeBrowser)

const FIXTURE = '../fixtures/v2-settings-groups-page.mjs'
const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }

async function open(path, viewport = DESKTOP) {
  const page = await openRoutedPage(FIXTURE, path, { viewport })
  await page.evaluate(() => window.ready)
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 320)))
  return page
}

const nav = page => page.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-settings-dialog__group')].map(group => ({
  label: group.querySelector('.ik-settings-dialog__group-label')?.textContent.trim() ?? '',
  switcher: group.querySelector('.ik-settings-dialog__switcher .ik-button__label')?.textContent.trim() ?? null,
  rows: [...group.querySelectorAll('.ik-settings-dialog__row')].map(row => row.textContent.trim()),
})))

for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  test(`${name}: the nav is in groups, the Workspace one with its switcher; Instance only while its sections are listed`, { skip }, async () => {
    const page = await open(viewport === PHONE ? '/settings' : '/settings/account', viewport)
    const admin = await nav(page)
    await page.evaluate(() => { window.state.admin = false })
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
    const member = await nav(page)
    await page.close()

    assert.deepEqual(admin, [
      { label: 'Account', switcher: null, rows: ['Account', 'API tokens', 'Invites'] },
      { label: 'Workspace', switcher: 'Home', rows: ['General', 'Members', 'Devices'] },
      { label: 'Instance', switcher: null, rows: ['Users', 'Registration'] },
    ])
    assert.deepEqual(member.map(group => group.label), ['Account', 'Workspace'], 'no Instance heading without its sections')
  })
}

test('desktop: an application\'s own section is a page of its group, at its own URL', { skip }, async () => {
  const page = await open('/settings/account')
  await page.click('.ik-settings-dialog__row[data-section="devices"]')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)))
  const shown = await page.evaluate(() => ({ path: location.pathname, text: document.getElementById('devices')?.textContent, current: document.querySelector('dialog[open] [aria-current="page"]')?.textContent.trim() }))
  await page.close()
  assert.deepEqual(shown, { path: '/settings/devices', text: 'The workspace’s devices.', current: 'Devices' })
})

test('desktop: the switcher picks a workspace; the one in use is checked', { skip }, async () => {
  const page = await open('/settings/general')
  await page.click('.ik-settings-dialog__switcher .ik-action-menu__trigger')
  await page.waitForSelector('.ik-settings-dialog__switcher [role="menuitemradio"]')
  const rows = await page.$$eval('.ik-settings-dialog__switcher [role^="menuitem"]', items => items.map(item => [item.textContent.trim(), item.getAttribute('aria-checked')]))
  await page.click('.ik-settings-dialog__switcher [role="menuitemradio"]:has-text("Office")')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)))
  const after = await page.evaluate(() => ({ selected: [...window.state.selected], label: document.querySelector('.ik-settings-dialog__switcher .ik-button__label').textContent.trim() }))
  await page.close()
  assert.deepEqual(rows.map(([text, checked]) => [text.replace(/^[A-Z]{2}/, ''), checked]), [['Home', 'true'], ['Office', 'false'], ['New workspace', null]])
  assert.deepEqual(after, { selected: ['office'], label: 'Office' })
})

test("desktop: the switcher shows each workspace's picture, or its initials, and the one in use on its button", { skip }, async () => {
  const page = await open('/settings/general')
  const pictureOf = selector => page.$eval(selector, element => {
    const avatar = element.querySelector('.ik-avatar')
    return { rounded: avatar?.classList.contains('ik-avatar--rounded') ?? null, picture: avatar?.querySelector('img')?.getAttribute('src')?.startsWith('data:') ?? false, initials: avatar?.querySelector('.ik-avatar__initials')?.textContent ?? null }
  })
  const home = await pictureOf('.ik-settings-dialog__switcher .ik-action-menu__trigger')
  await page.click('.ik-settings-dialog__switcher .ik-action-menu__trigger')
  await page.waitForSelector('.ik-settings-dialog__switcher [role="menuitemradio"]')
  const office = await pictureOf('.ik-settings-dialog__switcher [role="menuitemradio"]:has-text("Office")')
  await page.click('.ik-settings-dialog__switcher [role="menuitemradio"]:has-text("Office")')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)))
  const inUse = await pictureOf('.ik-settings-dialog__switcher .ik-action-menu__trigger')
  await page.close()
  assert.deepEqual(home, { rounded: true, picture: false, initials: 'HO' })
  assert.deepEqual(office, { rounded: true, picture: true, initials: null })
  assert.deepEqual(inUse, { rounded: true, picture: true, initials: null })
})

test('desktop: General draws the application\'s rows from its slot after Name, in the same group', { skip }, async () => {
  const page = await open('/settings/general')
  const rows = await page.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-settings-dialog__body .ik-settings-group')].map(group => ({
    title: group.querySelector('.ik-settings-group__title')?.textContent.trim(),
    rows: [...group.querySelectorAll('.ik-settings-row')].map(row => row.querySelector('.ik-settings-row__label')?.textContent.trim()),
  })))
  const currency = await page.evaluate(() => document.getElementById('currency')?.textContent)
  const description = await page.evaluate(() => document.querySelector('dialog[open] .ik-settings-dialog__head .ik-settings-page-head__description')?.textContent.trim())
  await page.close()
  assert.deepEqual(rows[0], { title: 'Home', rows: ['Name', 'Default currency'] })
  assert.equal(currency, 'EUR')
  assert.equal(description, 'How Home is set up, and leaving it.', 'the page\'s description in the dialog\'s header')
})

test('desktop: General draws the application\'s own groups from `#groups`, each framed under its heading, after the workspace\'s group and before the danger zone', { skip }, async () => {
  const page = await open('/settings/general')
  await page.evaluate(() => { window.state.groups = true; window.state.removable = true })
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const groups = await page.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-settings-dialog__body .ik-settings-group')].map(group => ({
    title: group.querySelector('.ik-settings-group__title')?.textContent.trim(),
    framed: !!group.querySelector(':scope > .ik-settings-group__frame .ik-settings-row'),
    danger: group.classList.contains('ik-settings-group--danger'),
    rows: [...group.querySelectorAll('.ik-settings-row__label')].map(label => label.textContent.trim()),
  })))
  await page.close()
  assert.deepEqual(groups.map(({ title, rows }) => ({ title, rows })), [
    { title: 'Home', rows: ['Name', 'Default currency'] },
    { title: 'Warranties', rows: ['Warranty ends soon'] },
    { title: 'Contents', rows: ['Things'] },
    { title: groups.at(-1)?.title, rows: ['Delete workspace'] },
  ])
  assert.deepEqual(groups.map(group => [group.framed, group.danger]), [[true, false], [true, false], [true, false], [true, true]])
})

test('desktop: General\'s Name with canRename false is off and says the server\'s reason under its label', { skip }, async () => {
  const page = await open('/settings/general')
  const name = () => page.evaluate(() => {
    const row = [...document.querySelectorAll('dialog[open] .ik-settings-row')].find(one => one.querySelector('.ik-settings-row__label')?.textContent.trim() === 'Name')
    const input = row.querySelector('input')
    return { disabled: input.disabled, title: input.title, description: row.querySelector('.ik-settings-row__description')?.textContent.trim() }
  })
  const on = await name()
  await page.evaluate(() => { window.state.canRename = false })
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const off = await name()
  await page.close()
  assert.deepEqual(on, { disabled: false, title: '', description: 'Shown in the switcher, the account menu and to every member.' })
  assert.deepEqual(off, { disabled: true, title: 'The workspace’s owners change it.', description: 'The workspace’s owners change it.' })
})

test('desktop: a member whose can_remove is false cannot be removed; the action is off and says why', { skip }, async () => {
  const page = await open('/settings/members')
  await page.waitForSelector('[data-row-id="m2"]')
  await page.click('[data-row-id="m2"] .ik-action-menu__trigger')
  await page.waitForSelector('[role="menuitem"]:visible')
  const item = await page.evaluate(() => {
    const row = [...document.querySelectorAll('[role="menuitem"]')].find(one => one.textContent.includes('Remove from workspace') && one.getClientRects().length)
    return { disabled: row.disabled, title: row.title, text: row.textContent.trim() }
  })
  await page.click('[role="menuitem"]:visible:has-text("Remove from workspace")', { force: true })
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))
  const asked = await page.locator('.ik-confirm[open]').count()
  if (await page.locator('[role="menuitem"]:visible').count()) await page.click('dialog[open] .ik-settings-dialog__heading')
  // In selection mode its box is off too, with the same reason.
  await page.click('.ik-settings-list__select')
  const box = await page.evaluate(() => { const input = document.querySelector('[data-row-id="m2"] .ik-settings-list-table__check input'); return { disabled: input.disabled, title: input.closest('[title]')?.title } })
  const calls = await page.evaluate(() => [...window.calls])
  await page.close()
  assert.deepEqual(item, { disabled: true, title: 'The last other owner stays', text: 'Remove from workspaceThe last other owner stays' })
  assert.equal(asked, 0, 'no confirm opens')
  assert.deepEqual(calls, [], 'nothing was asked of the routes')
  assert.deepEqual(box, { disabled: true, title: 'The last other owner stays' })
})

const segments = page => page.$$eval('dialog[open] .ik-settings-list .ik-segments__option', options => options.map(option => option.getAttribute('aria-label')))
const rowIds = page => page.$$eval('dialog[open] .ik-settings-list-table__row', rows => rows.map(row => row.dataset.rowId))

// The switcher reloads Members for the workspace picked. A slow answer for
// a workspace left behind must not land under the next one's name, where
// its rows would go to that workspace's routes.
test('desktop: Members after a fast switch shows the workspace in use, never an earlier one\'s late answer', { skip }, async () => {
  const page = await open('/settings/members')
  await page.waitForSelector('[data-row-id="m1"]')
  await page.evaluate(() => { window.memberDelay.office = 400; window.state.workspace = 'office' })
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const during = await rowIds(page)
  await page.evaluate(() => { window.state.workspace = 'home' })
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 700)))
  const settled = await rowIds(page)
  await page.close()
  assert.deepEqual(during, [], 'Office loading: Home\'s people are not shown as Office\'s')
  assert.deepEqual([...settled].sort(), ['m1', 'm2', 'm3', 'm4', 'm5'], 'Home\'s, not Office\'s late answer')
})

// Invite is the form's default button: a second click or Enter while the
// first request is out must not send the invite again.
test('desktop: Members\' Invite sends once while its request is out, however often it is pressed', { skip }, async () => {
  const page = await open('/settings/members')
  await page.waitForSelector('[data-row-id="m1"]')
  await page.click('dialog[open] button:has-text("Invite member")')
  await page.waitForSelector('.ik-modal input')
  await page.fill('.ik-modal input', 'toji')
  const invite = page.locator('.ik-modal .ik-button--primary:has-text("Invite")')
  await invite.click()
  await invite.click({ force: true }).catch(() => undefined)
  await page.keyboard.press('Enter')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 700)))
  const result = await page.evaluate(() => ({ calls: window.calls.filter(call => call[0] === 'invite'), rows: [...document.querySelectorAll('dialog[open] .ik-settings-list-table__row')].filter(row => row.textContent.includes('toji')).length }))
  await page.close()
  assert.deepEqual(result, { calls: [['invite', 'toji', 'viewer']], rows: 1 })
})

// A bulk action that the server refuses for some rows says how many went,
// keeps the refused ones picked for another try, and never reports a
// refusal as a success ("0 disabled").
test('desktop: Users\' Disable N reports what went: a refused row stays picked, no "0 disabled" success', { skip }, async () => {
  const page = await open('/settings/users')
  await page.waitForSelector('[data-row-id="u3"]')
  const disable = async ids => {
    if (!(await page.$('dialog[open] .ik-settings-list__bulk:not([inert])'))) await page.click('dialog[open] .ik-settings-list__select')
    for (const id of ids) await page.click(`[data-row-id="${id}"] .ik-settings-list-table__check input`, { force: true })
    await page.click('dialog[open] .ik-settings-list__bulk button:has-text("Disable")')
    await page.waitForSelector('.ik-confirm[open]')
    await page.click('.ik-confirm[open] .ik-button--danger')
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 400)))
    const read = await page.evaluate(() => ({
      success: [...document.querySelectorAll('.ik-toast--success .ik-toast__text')].map(one => one.textContent.trim()),
      picked: [...document.querySelectorAll('dialog[open] tbody .ik-settings-list-table__check input:checked')].map(input => input.closest('tr').dataset.rowId),
    }))
    await page.evaluate(() => document.querySelectorAll('.ik-toast__close').forEach(button => button.click()))
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 400)))
    return read
  }
  try {
    assert.deepEqual(await disable(['u2', 'u3']), { success: ['1 of 2 disabled'], picked: ['u2'] }, 'shinji went; rei, refused, stays picked')
    assert.deepEqual(await disable([]), { success: [], picked: ['u2'] }, 'every row refused: no success, rei still picked')
  } finally {
    await page.close()
  }
})

// Users is drawn as Members is: an AccountIdentity per account, All /
// Admins / Disabled with counts that follow the search, a Role column.
test('desktop: Users: All / Admins / Disabled with counts that follow the search; each name has its avatar, a disabled one its chip; the Role column says Admin or User', { skip }, async () => {
  const page = await open('/settings/users')
  await page.waitForSelector('[data-row-id="u4"]')
  const counts = await segments(page)
  const all = await rowIds(page)
  const rows = await page.$$eval('dialog[open] .ik-settings-list-table__row', rows => Object.fromEntries(rows.map(row => [row.dataset.rowId, {
    avatar: row.querySelector('.ik-account-identity .ik-avatar__initials')?.textContent ?? null,
    chips: [...row.querySelectorAll('.ik-account-identity .ik-chip')].map(chip => chip.textContent.trim()),
    role: row.querySelector('.ik-settings-people-role')?.textContent.trim(),
  }])))
  const headers = await page.$$eval('dialog[open] thead th', cells => cells.map(cell => cell.textContent.replace(/[↑↓]/g, '').trim()))
  await page.click('dialog[open] .ik-segments__option:has-text("Admins")')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const admins = await rowIds(page)
  await page.click('dialog[open] .ik-segments__option:has-text("Disabled")')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const disabled = await rowIds(page)
  await page.fill('dialog[open] .ik-settings-list__search input', 'i')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const searched = await segments(page)
  await page.close()
  assert.deepEqual(counts, ['All, 4', 'Admins, 1', 'Disabled, 1'])
  assert.deepEqual([...all].sort(), ['u1', 'u2', 'u3', 'u4'], 'All is the first filter and shows everyone')
  assert.deepEqual(rows, {
    u1: { avatar: 'MI', chips: [], role: 'Admin' },
    u2: { avatar: 'RE', chips: [], role: 'User' },
    u3: { avatar: 'SH', chips: [], role: 'User' },
    u4: { avatar: 'KA', chips: ['Disabled'], role: 'User' },
  })
  assert.deepEqual(headers, ['Name', 'Role', 'Joined', 'Last seen', 'Actions'], 'Members\' columns')
  assert.deepEqual(admins, ['u1'])
  assert.deepEqual(disabled, ['u4'])
  assert.deepEqual(searched, ['All, 3', 'Admins, 1', 'Disabled, 0'], 'misaka, rei, shinji')
})

// A row's ⋮ holds every action, as Members' does: one that cannot be done
// is off and says why — the server's words where its row has flags, the
// kit's own (backend-kit's words) where it has none — and choosing it does nothing.
test('desktop: Users: a ⋮ action that cannot be done is there, off, with its reason; choosing it asks nothing', { skip }, async () => {
  const page = await open('/settings/users')
  await page.waitForSelector('[data-row-id="u4"]')
  const menuOf = async (id) => {
    await page.click(`[data-row-id="${id}"] .ik-action-menu__trigger`)
    await page.waitForSelector('[role="menuitem"]:visible')
    const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].filter(one => one.getClientRects().length).map(one => ({ text: one.textContent.trim(), disabled: one.disabled, title: one.title })))
    return items
  }
  const own = await menuOf('u1')
  await page.click('[role="menuitem"]:visible:has-text("Disable")', { force: true })
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))
  const asked = await page.locator('.ik-confirm[open]').count()
  if (await page.locator('[role="menuitem"]:visible').count()) await page.click('dialog[open] .ik-settings-dialog__heading')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)))
  const off = await menuOf('u4')
  const calls = await page.evaluate(() => [...window.calls])
  await page.close()
  const OWN = 'That’s you: another admin can do this'
  assert.deepEqual(own, [
    { text: `Remove admin${OWN}`, disabled: true, title: OWN },
    { text: 'Reset passwordYour own password: change it under Account → Change password', disabled: true, title: 'Your own password: change it under Account → Change password' },
    { text: `Disable${OWN}`, disabled: true, title: OWN },
  ])
  assert.deepEqual(off, [
    { text: 'Make adminEnable the account first', disabled: true, title: 'Enable the account first' },
    { text: 'Reset passwordEnable the account first', disabled: true, title: 'Enable the account first' },
    { text: 'Enable', disabled: false, title: '' },
  ])
  assert.equal(asked, 0, 'no confirm opens for an action that is off')
  assert.deepEqual(calls, [], 'nothing was asked of the routes')
})

// On a phone Users has Members' columns: the name with its role and
// "joined" under it (beside the avatar), then Last seen and the ⋮.
test('phone: Users has Members\' phone layout: Name with the role and joined under it, Last seen, ⋮', { skip }, async () => {
  const read = async (path, id) => {
    const page = await open(path, PHONE)
    await page.waitForSelector(`[data-row-id="${id}"]`)
    const shape = await page.evaluate((id) => {
      const row = document.querySelector(`[data-row-id="${id}"]`)
      const identity = row.querySelector('.ik-account-identity')
      const name = identity.querySelector('.ik-account-identity__name').getBoundingClientRect()
      const sub = identity.querySelector('.ik-account-identity__sub')
      return {
        headers: [...document.querySelectorAll('dialog[open] thead th')].map(cell => cell.textContent.replace(/[↑↓]/g, '').trim()),
        cells: row.children.length,
        sub: sub?.textContent.replace(/joined .*/, 'joined …') ?? null,
        subUnderName: sub ? Math.abs(sub.getBoundingClientRect().left - name.left) < 1 : null,
        sideways: document.documentElement.scrollWidth > window.innerWidth,
      }
    }, id)
    await page.close()
    return shape
  }
  const members = await read('/settings/members', 'm1')
  const users = await read('/settings/users', 'u1')
  assert.deepEqual(users.headers, members.headers)
  assert.deepEqual(users.headers, ['Name', 'Last seen', 'Actions'])
  assert.equal(users.cells, members.cells)
  assert.equal(users.sub, 'Admin · joined …')
  assert.equal(users.subUnderName, true, 'the sub-line starts under the name, beside the avatar')
  assert.equal(users.sideways, false)
})

test('desktop: Members: All / Owners / Editors / Viewers, backend-kit\'s workspace roles, each counting what the search finds; the chips and Change role say them', { skip }, async () => {
  const page = await open('/settings/members')
  await page.waitForSelector('[data-row-id="m4"]')
  const counts = await segments(page)
  const chips = await page.$$eval('dialog[open] .ik-settings-list-table__row', rows => Object.fromEntries(rows.map(row => [row.dataset.rowId, row.querySelector('.ik-settings-people-role')?.textContent.trim()])))
  await page.fill('dialog[open] .ik-settings-list__search input', 'a')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const searched = await segments(page)
  await page.click('dialog[open] .ik-segments__option:has-text("Viewers")')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const viewers = await rowIds(page)
  await page.fill('dialog[open] .ik-settings-list__search input', '')
  await page.click('[data-row-id="m3"] .ik-action-menu__trigger')
  await page.hover('[role="menuitem"]:visible:has-text("Change role")')
  await page.waitForSelector('.ik-action-menu__flyout [role^="menuitem"]:visible')
  const offered = await page.$$eval('.ik-action-menu__flyout [role^="menuitem"]', items => items.filter(item => item.getClientRects().length).map(item => item.textContent.trim()))
  await page.close()
  assert.deepEqual(counts, ['All, 5', 'Owners, 2', 'Editors, 1', 'Viewers, 2'])
  assert.deepEqual(chips, { m1: 'Owner', m2: 'Owner', m3: 'Viewer', m4: 'Editor', m5: 'Viewer' })
  assert.deepEqual(searched, ['All, 3', 'Owners, 1', 'Editors, 1', 'Viewers, 1'], 'misaka, asuka, kaworu')
  assert.deepEqual(viewers, ['m5'])
  assert.deepEqual(offered, ['Owner', 'Editor', 'Viewer'])
})

test('desktop: API tokens over a TokenManager: Active by default, a row revoked from its ⋮ after one question leaves Active', { skip }, async () => {
  const page = await open('/settings/tokens')
  await page.waitForSelector('[data-row-id="t1"]')
  const before = await rowIds(page)
  await page.click('[data-row-id="t1"] .ik-action-menu__trigger')
  await page.click('[role="menuitem"]:visible:has-text("Revoke")')
  await page.waitForSelector('.ik-confirm[open]')
  await page.click('.ik-confirm[open] .ik-button--danger')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 400)))
  const after = await page.evaluate(() => ({ rows: [...document.querySelectorAll('dialog[open] .ik-settings-list-table__row')].map(row => row.dataset.rowId), calls: [...window.calls] }))
  await page.close()
  assert.deepEqual(before, ['t1', 't3'], 'the active ones, newest first')
  assert.deepEqual(after, { rows: ['t3'], calls: [['revokeToken', 't1']] })
})

test('desktop: API tokens: the filters count what the search finds; Unused 90+ days; a sort by Name says so in the footer until Reset', { skip }, async () => {
  const page = await open('/settings/tokens')
  await page.waitForSelector('[data-row-id="t1"]')
  const counts = await segments(page)
  await page.fill('dialog[open] .ik-settings-list__search input', 'box')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const searched = await segments(page)
  await page.fill('dialog[open] .ik-settings-list__search input', '')
  await page.click('dialog[open] .ik-settings-list__idle')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const idle = { rows: await rowIds(page), count: await page.textContent('dialog[open] .ik-settings-list__idle-count') }
  await page.click('dialog[open] .ik-settings-list__idle')
  await page.click('dialog[open] .ik-segments__option:has-text("All")')
  await page.click('dialog[open] .ik-settings-list-table__sort:has-text("Name")')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const sorted = { rows: await rowIds(page), foot: (await page.textContent('dialog[open] .ik-settings-list__order')).trim() }
  await page.click('dialog[open] .ik-settings-list__reset')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const reset = { rows: await rowIds(page), foot: (await page.textContent('dialog[open] .ik-settings-list__order')).trim() }
  await page.close()
  assert.deepEqual(counts, ['Active, 2', 'Expired, 1', 'All, 4'], 'backend-kit\'s filters; a revoked one under All')
  assert.deepEqual(searched, ['Active, 1', 'Expired, 0', 'All, 1'])
  assert.deepEqual(idle, { rows: ['t3'], count: '1' })
  assert.deepEqual(sorted, { rows: ['t3', 't1', 't4', 't2'], foot: 'Sorted by Name ↑ · Reset' })
  assert.deepEqual(reset, { rows: ['t1', 't3', 't2', 't4'], foot: 'Newest first' })
})

test('desktop: API tokens: the bulk action says what the rows picked get — Revoke N, Delete N, Remove N for a mix', { skip }, async () => {
  const page = await open('/settings/tokens')
  await page.waitForSelector('[data-row-id="t1"]')
  await page.click('dialog[open] .ik-segments__option:has-text("All")')
  await page.click('dialog[open] .ik-settings-list__select')
  const pick = id => page.click(`[data-row-id="${id}"] .ik-settings-list-table__check input`, { force: true })
  const label = async () => (await page.textContent('dialog[open] .ik-settings-list__bulk .ik-button--danger')).trim()
  await pick('t1'); const live = await label()
  await pick('t1'); await pick('t4'); const dead = await label()
  await pick('t1'); const mixed = await label()
  await page.click('dialog[open] .ik-settings-list__bulk .ik-button--danger')
  await page.waitForSelector('.ik-confirm[open]')
  const question = await page.textContent('.ik-confirm[open] .ik-confirm__title')
  await page.click('.ik-confirm[open] .ik-button--danger')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 500)))
  const calls = await page.evaluate(() => [...window.calls])
  await page.close()
  assert.deepEqual([live, dead, mixed], ['Revoke 1', 'Delete 1', 'Remove 2'])
  assert.equal(question, 'Remove 2 tokens?')
  assert.deepEqual(calls, [['revokeToken', 't1'], ['removeToken', 't4']])
})

test('desktop: Invites over an InviteManager shows a hashed code in its whole shape with its last four', { skip }, async () => {
  const page = await open('/settings/invites')
  await page.waitForSelector('[data-row-id="i1"]')
  const code = await page.$eval('[data-row-id="i1"] .ik-settings-list-table__id', cell => ({ text: cell.textContent.trim(), cut: cell.scrollWidth > cell.clientWidth + 1 }))
  await page.close()
  assert.deepEqual(code, { text: 'THING-••••-••••-M2QD', cut: false })
})

for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  test(`${name}: every row of the grouped nav has its 18px icon place in one column, the workspace avatar in it; the kit's pages have their icons`, { skip }, async () => {
    const page = await open(viewport === PHONE ? '/settings' : '/settings/account', viewport)
    const m = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('dialog[open] .ik-settings-dialog__row')].map(row => {
        const icon = row.querySelector('.ik-settings-dialog__icon')
        const box = icon?.getBoundingClientRect()
        return { label: row.querySelector('.ik-settings-dialog__label').textContent.trim(), left: box && Math.round(box.left), width: box && Math.round(box.width), drawn: Boolean(icon?.querySelector('svg')), label_left: Math.round(row.querySelector('.ik-settings-dialog__label').getBoundingClientRect().left) }
      })
      const avatar = document.querySelector('dialog[open] .ik-settings-dialog__switcher .ik-avatar, dialog[open] .ik-settings-dialog__switcher .ik-button__icon > *')?.getBoundingClientRect()
      return { rows, avatar: avatar && { left: Math.round(avatar.left), width: Math.round(avatar.width) } }
    })
    await page.close()
    const lefts = new Set(m.rows.map(row => row.left))
    assert.equal(lefts.size, 1, `one icon column: ${JSON.stringify(m.rows)}`)
    assert.ok(m.rows.every(row => row.width === 18), 'each place 18px')
    assert.equal(new Set(m.rows.map(row => row.label_left)).size, 1, 'the labels line up, Devices too')
    assert.deepEqual(m.rows.filter(row => !row.drawn).map(row => row.label), ['Devices'], 'the kit\'s pages have their icons; an application\'s section without one keeps the empty place')
    assert.deepEqual(m.avatar, { left: [...lefts][0], width: 18 }, 'the workspace avatar in the same column')
  })
}

test('desktop: Invites: Active / Expired / Used / All with counts; a used one cannot be picked; a mix is Remove N', { skip }, async () => {
  const page = await open('/settings/invites')
  await page.waitForSelector('[data-row-id="i1"]')
  const counts = await segments(page)
  await page.click('dialog[open] .ik-segments__option:has-text("All")')
  await page.click('dialog[open] .ik-settings-list__select')
  const used = await page.$eval('[data-row-id="i3"] .ik-settings-list-table__check input', input => ({ disabled: input.disabled, title: input.closest('[title]')?.title }))
  await page.click('dialog[open] th.ik-settings-list-table__check input', { force: true })
  const picked = await page.$$eval('dialog[open] tbody .ik-settings-list-table__check input:checked', inputs => inputs.map(input => input.closest('tr').dataset.rowId))
  const label = (await page.textContent('dialog[open] .ik-settings-list__bulk .ik-button--danger')).trim()
  await page.close()
  assert.deepEqual(counts, ['Active, 1', 'Expired, 1', 'Used, 1', 'All, 3'])
  assert.deepEqual(used, { disabled: true, title: 'Used: nothing to revoke or delete' })
  assert.deepEqual(picked, ['i1', 'i2'], 'select all picks the active and the expired, not the used')
  assert.equal(label, 'Remove 2')
})

// A single row's question names the row, as Members' does ("Remove rei from
// Office?"): a token by its name, an invite by its note, else by its masked
// code. "Revoke this token?" over a list of a hundred did not say which.
test('desktop: a single row\'s confirm names it — a token by its name, an invite by its note or else its masked code', { skip }, async () => {
  const page = await open('/settings/tokens')
  const ask = async (row, action) => {
    await page.click(`[data-row-id="${row}"] .ik-action-menu__trigger`)
    await page.click(`[role="menuitem"]:visible:has-text("${action}")`)
    await page.waitForSelector('.ik-confirm[open]')
    const title = (await page.textContent('.ik-confirm[open] .ik-confirm__title')).trim()
    await page.keyboard.press('Escape')
    await page.waitForSelector('.ik-confirm[open]', { state: 'detached' })
    return title
  }
  await page.waitForSelector('[data-row-id="t1"]')
  const token = await ask('t1', 'Revoke')
  await page.click('dialog[open] .ik-settings-dialog__row:has-text("Invites")')
  await page.waitForSelector('[data-row-id="i1"]')
  const noted = await ask('i1', 'Revoke')
  await page.click('dialog[open] .ik-segments__option:has-text("All")')
  await page.waitForSelector('[data-row-id="i2"]')
  const bare = await ask('i2', 'Delete')
  const calls = await page.evaluate(() => [...window.calls])
  await page.close()
  assert.equal(token, 'Revoke backup server?')
  assert.equal(noted, 'Revoke invite for rei?')
  assert.equal(bare, 'Delete invite THING-••••-••••-K7Q2?')
  assert.deepEqual(calls, [], 'Escape sends nothing')
})

// A workspace named with one long unbroken string (Name takes 80): the
// switcher, its menu and the other one-line places cut it with an ellipsis
// and say it whole in a tooltip; nothing scrolls sideways or leaves the
// screen. Prose that says the name wraps.
const LONG = 'asdiaspodiposaidpoaspdipas'.repeat(4).slice(0, 80)

const cut = (page, selector) => page.evaluate((selector) => {
  const element = [...document.querySelectorAll(selector)].find(one => one.getClientRects().length)
  return element ? { cut: element.clientWidth < element.scrollWidth, text: element.textContent.trim(), ellipsis: getComputedStyle(element).textOverflow } : null
}, selector)

for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  test(`${name}: a long workspace name is cut with an ellipsis, its menu fits the screen and does not scroll sideways`, { skip }, async () => {
    // A phone shows the switcher on the dialog's index.
    const page = await open(viewport === PHONE ? '/settings' : '/settings/general', viewport)
    await page.evaluate((name) => { window.state.names.home = name }, LONG)
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
    const trigger = '.ik-settings-dialog__switcher .ik-action-menu__trigger'
    const triggerLabel = await cut(page, `${trigger} .ik-button__label`)
    await page.hover(trigger)
    const triggerTitle = await page.getAttribute(trigger, 'title')
    const triggerNamed = await page.getByRole('button', { name: LONG, exact: true }).count()

    await page.click(trigger)
    await page.waitForSelector('.ik-settings-dialog__switcher [role="menuitemradio"]:visible')
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 350)))
    const menu = await page.evaluate(() => {
      const list = [...document.querySelectorAll('.ik-settings-dialog__switcher [role="menu"]')].find(one => one.getClientRects().length)
      const panel = list.closest('.ik-action-menu__menu, .ik-action-menu__panel')
      const box = panel.getBoundingClientRect()
      const button = document.querySelector('.ik-settings-dialog__switcher .ik-action-menu__trigger').getBoundingClientRect()
      return {
        panelScrolls: panel.scrollWidth > panel.clientWidth,
        listScrolls: list.scrollWidth > list.clientWidth,
        inside: box.left >= 0 && box.right <= window.innerWidth,
        fromLeftEnd: Math.abs(box.left - button.left) <= 1,
        width: Math.round(box.width),
      }
    })
    const row = '.ik-settings-dialog__switcher [role="menuitemradio"][aria-checked="true"]'
    const rowLabel = await cut(page, `${row} .ik-action-menu__label`)
    const visibleRow = page.locator(`${row}:visible .ik-action-menu__label`)
    await visibleRow.hover()
    const rowTitle = await visibleRow.getAttribute('title')
    const rowNamed = await page.getByRole('menuitemradio', { name: LONG, exact: true }).filter({ visible: true }).count()
    await page.keyboard.press('Escape')
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 350)))
    if (viewport === PHONE) {
      await page.evaluate(() => window.router.push('/settings/general'))
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 350)))
    }

    // General's group heading is a label (cut); the prose that says the
    // name (the page's description, a row's, a group's) wraps inside the
    // dialog's body, which does not scroll sideways.
    const heading = await cut(page, 'dialog[open] .ik-settings-dialog__body .ik-settings-group__title')
    const inBody = selector => page.evaluate((selector) => {
      const body = document.querySelector('dialog[open] .ik-settings-dialog__body')
      const prose = [...document.querySelectorAll(`dialog[open] ${selector}`)].find(one => one.textContent.includes('asdias') && one.getClientRects().length)
      if (!prose) return { found: false }
      // Its box inside the body's, and its words inside its box.
      const box = prose.getBoundingClientRect()
      const bounds = body.getBoundingClientRect()
      const inside = box.left >= bounds.left - 1 && box.right <= bounds.right + 1 && prose.scrollWidth <= prose.clientWidth
      return { found: true, inside, sideways: body.scrollWidth > body.clientWidth }
    }, selector)
    const pageDescription = await inBody('.ik-settings-page-head__description')
    const rowDescription = await inBody('.ik-settings-row__description')
    await page.evaluate(() => window.router.push('/settings/devices'))
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 350)))
    const groupDescription = await inBody('.ik-settings-group__description')
    await page.close()

    const fits = { panelScrolls: false, listScrolls: false, inside: true }
    assert.deepEqual({ panelScrolls: menu.panelScrolls, listScrolls: menu.listScrolls, inside: menu.inside }, fits, 'the menu fits and does not scroll sideways')
    if (viewport === DESKTOP) {
      // The phone's sheet spans the screen instead.
      assert.ok(menu.fromLeftEnd, 'the menu hangs from the switcher\'s left end')
      assert.equal(menu.width, 360, 'a long name widens the menu to 360px and no further')
    }
    assert.deepEqual(triggerLabel, { cut: true, text: LONG, ellipsis: 'ellipsis' }, 'the switcher cuts the name')
    assert.equal(triggerTitle, LONG, 'the switcher says the whole name in its tooltip')
    assert.equal(triggerNamed, 1, 'its accessible name is the whole name')
    assert.deepEqual(rowLabel, { cut: true, text: LONG, ellipsis: 'ellipsis' }, 'the row cuts the name')
    assert.equal(rowTitle, LONG, 'the row says the whole name in its tooltip')
    assert.equal(rowNamed, 1, 'its accessible name is the whole name')
    assert.deepEqual(heading, { cut: true, text: LONG, ellipsis: 'ellipsis' }, 'General\'s group heading cuts the name')
    const wraps = { found: true, inside: true, sideways: false }
    assert.deepEqual(pageDescription, wraps, 'the page\'s description wraps the name')
    assert.deepEqual(rowDescription, wraps, 'a row\'s description wraps the name')
    assert.deepEqual(groupDescription, wraps, 'a group\'s description wraps the name')
  })
}

test('desktop: with a short name the switcher\'s menu is as wide as the switcher, from its left end', { skip }, async () => {
  const page = await open('/settings/general')
  await page.click('.ik-settings-dialog__switcher .ik-action-menu__trigger')
  await page.waitForSelector('.ik-settings-dialog__switcher [role="menuitemradio"]:visible')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 350)))
  const menu = await page.evaluate(() => {
    const box = document.querySelector('.ik-settings-dialog__switcher .ik-action-menu__menu').getBoundingClientRect()
    const button = document.querySelector('.ik-settings-dialog__switcher .ik-action-menu__trigger').getBoundingClientRect()
    return { asWide: box.width >= button.width - 0.5, fromLeftEnd: Math.abs(box.left - button.left) <= 1 }
  })
  await page.close()
  assert.deepEqual(menu, { asWide: true, fromLeftEnd: true })
})

test('desktop: the sidebar\'s account block cuts a long workspace name and its menu fits', { skip }, async () => {
  const page = await open('/')
  await page.evaluate((name) => { window.state.names.home = name }, LONG)
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)))
  const block = await cut(page, '.ik-app-account__block .ik-app-account__primary')
  await page.hover('.ik-app-account__block')
  const title = await page.getAttribute('.ik-app-account__block', 'title')
  await page.click('.ik-app-account__block')
  await page.waitForSelector('.ik-app-account__menu [role="menuitemradio"]:visible')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 350)))
  const menu = await page.evaluate(() => {
    const panel = document.querySelector('.ik-app-account__menu')
    const list = panel.querySelector('[role="menu"]')
    const box = panel.getBoundingClientRect()
    return { panelScrolls: panel.scrollWidth > panel.clientWidth, listScrolls: list.scrollWidth > list.clientWidth, inside: box.left >= 0 && box.right <= window.innerWidth }
  })
  const row = await cut(page, '.ik-app-account__menu [role="menuitemradio"][aria-checked="true"] .ik-action-menu__label')
  await page.close()
  assert.deepEqual(menu, { panelScrolls: false, listScrolls: false, inside: true })
  assert.deepEqual(block, { cut: true, text: LONG, ellipsis: 'ellipsis' })
  assert.equal(title, `${LONG} · misaka`, 'the block says the whole name in its tooltip')
  assert.deepEqual(row, { cut: true, text: LONG, ellipsis: 'ellipsis' })
})

// Quiet buttons with a label have a thin frame at rest (2.17.0), but the
// Workspace switcher is a row of the dialog's nav (full width, its avatar in
// the rows' icon column): a frame would set it apart from the rows under it.
// The selection tools' Done and Clear are actions at a list's end and keep
// the frame; Select, its icon alone, keeps none.
test('desktop: the Workspace switcher has no frame like the nav rows; Done and Clear while selecting have one, the Select square none', { skip }, async () => {
  const page = await open('/settings/members')
  await page.waitForSelector('[data-row-id="m1"]')
  const frame = selector => page.evaluate(sel => {
    const el = document.querySelector(sel)
    const style = getComputedStyle(el)
    const alpha = style.borderTopColor.match(/rgba?\(([^)]+)\)/)[1].split(',').map(Number)[3] ?? 1
    return { width: style.borderTopWidth, shows: alpha > 0 }
  }, selector)
  const switcher = await frame('dialog[open] .ik-settings-dialog__switcher .ik-action-menu__trigger')
  const select = await frame('dialog[open] .ik-settings-list__select')
  await page.click('dialog[open] .ik-settings-list__select')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)))
  const done = await frame('dialog[open] .ik-settings-list__select')
  const clear = await frame('dialog[open] .ik-settings-list__bulk .ik-button--quiet')
  await page.close()
  assert.deepEqual(switcher, { width: '1px', shows: false }, 'the switcher, a nav row, has no frame (its box unchanged)')
  assert.deepEqual(select, { width: '1px', shows: false }, 'Select, its icon alone, has no frame')
  assert.deepEqual(done, { width: '1px', shows: true }, 'Done has the quiet frame')
  assert.deepEqual(clear, { width: '1px', shows: true }, 'Clear has the quiet frame')
})

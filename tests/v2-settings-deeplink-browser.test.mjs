import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// A settings link names a setting, not only its page:
// `/settings/general#default-search` (`settingsLink`, a SettingsRow's
// `anchor`) opens Settings on that page, waits for the field to be drawn
// (a page that loads first draws it later), scrolls it into the pane, marks
// it a moment and focuses its control, on a desktop and on a phone. The
// search finds a setting by its name and lists it under its section, a link
// to the field; Enter on a search that only a setting matches opens it.
after(closeBrowser)

const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }
const FIXTURE = '../fixtures/v2-settings-deeplink-page.mjs'

async function open(path, viewport = DESKTOP) {
  const page = await openRoutedPage(FIXTURE, path, { viewport })
  await page.evaluate(() => window.ready)
  return page
}

// Where the field is once the link has done its work (or a few seconds pass).
const field = (page, id) => page.waitForFunction((id) => {
  const input = document.getElementById(id)
  return input && document.activeElement === input
}, id, { timeout: 5000 }).then(() => page.evaluate((id) => {
  const input = document.getElementById(id)
  const row = input.closest('[data-settings-anchor]')
  const box = row.getBoundingClientRect()
  return {
    path: location.pathname,
    hash: location.hash,
    focused: document.activeElement?.id ?? null,
    anchor: row.dataset.settingsAnchor,
    flashed: row.classList.contains('ik-settings-anchor--flash'),
    inView: box.top >= 0 && box.bottom <= window.innerHeight,
  }
}, id))

test('desktop: a link to a setting opens its page, scrolled to it, marked and focused, once the page has drawn it', { skip }, async () => {
  const page = await open('/settings/general#default-search')
  const at = await field(page, 'default-search')
  assert.deepEqual(at, { path: '/settings/general', hash: '#default-search', focused: 'default-search', anchor: 'default-search', flashed: true, inView: true })
  // The mark is for a moment.
  await page.waitForFunction(() => !document.querySelector('.ik-settings-anchor--flash'), null, { timeout: 4000 })
  await page.close()
})

test('desktop: following a setting link from another section, and a group anchor without a control', { skip }, async () => {
  const page = await open('/settings/account')
  await page.evaluate(() => window.router.push('/settings/general#currency'))
  const at = await field(page, 'currency')
  assert.equal(at.focused, 'currency')
  assert.equal(at.flashed, true)
  // A group has no control of its own to focus: the group itself takes it.
  await page.evaluate(() => window.router.push('/settings/general#danger'))
  await page.waitForFunction(() => document.activeElement?.dataset?.settingsAnchor === 'danger', null, { timeout: 5000 })
  await page.close()
})

test('desktop: the search lists a setting under its section, a link to it; Enter opens a setting only it matches', { skip }, async () => {
  const page = await open('/settings/account')
  const search = page.locator('.ik-settings-dialog__search input')
  await search.fill('default search')
  const link = page.locator('.ik-settings-dialog__row--anchor')
  assert.deepEqual(await link.evaluateAll(all => all.map(one => [one.textContent.trim(), one.getAttribute('href')])), [['Default search', '/settings/general#default-search']])
  assert.deepEqual(await page.locator('.ik-settings-dialog__aside [data-section]:not([data-anchor])').evaluateAll(all => all.map(one => one.dataset.section)), ['general'], 'its section is listed, the others are not')
  await link.click()
  assert.equal((await field(page, 'default-search')).focused, 'default-search')
  // A search only a setting matches (its keyword): Enter opens that setting.
  await page.goto('https://kit.test/settings/account')
  await page.evaluate(() => window.ready)
  await page.locator('.ik-settings-dialog__search input').fill('query')
  await page.locator('.ik-settings-dialog__search input').press('Enter')
  assert.equal((await field(page, 'default-search')).hash, '#default-search')
  // Without a query no setting is listed.
  await page.locator('.ik-settings-dialog__search input').fill('')
  assert.equal(await page.locator('.ik-settings-dialog__row--anchor').count(), 0)
  await page.close()
})

test('phone: a link to a setting opens the sheet on its page, scrolled to it and focused', { skip }, async () => {
  const page = await open('/settings/general#default-search', PHONE)
  const at = await field(page, 'default-search')
  assert.equal(at.focused, 'default-search')
  assert.equal(at.inView, true)
  assert.equal(at.flashed, true)
  await page.close()
})

// Preferences is a section of the dialog (`settingsSections.preferences`,
// `SettingsPreferencesPage`): in the Account group after Account, its rows
// each a setting a link and the search name, the application's rows in its
// Date and time group and its own groups after.
const focusedAnchor = page => page.waitForFunction(() => document.activeElement?.closest('[data-settings-anchor]')?.dataset.settingsAnchor, null, { timeout: 5000 }).then(handle => handle.jsonValue())

test('desktop: Preferences is a section in the Account group; a link to its Time zone opens it there, focused', { skip }, async () => {
  const page = await open('/settings/preferences#time-zone')
  assert.equal(await focusedAnchor(page), 'time-zone')
  const nav = await page.evaluate(() => [...document.querySelectorAll('.ik-settings-dialog__group')].map(group => ({
    group: group.querySelector('.ik-settings-dialog__group-label')?.textContent.trim() ?? '',
    sections: [...group.querySelectorAll('[data-section]:not([data-anchor])')].map(one => ({ key: one.dataset.section, current: one.getAttribute('aria-current'), icon: Boolean(one.querySelector('.ik-settings-dialog__icon svg')) })),
  })))
  assert.deepEqual(nav[0], { group: 'Account', sections: [{ key: 'account', current: null, icon: true }, { key: 'preferences', current: 'page', icon: true }] })
  const page2 = await page.evaluate(() => ({
    heading: document.querySelector('.ik-settings-dialog__heading-text')?.textContent.trim(),
    groups: [...document.querySelectorAll('.ik-settings-dialog__body .ik-settings-group')].map(group => ({
      title: group.querySelector('.ik-settings-group__title')?.textContent.trim(),
      rows: [...group.querySelectorAll('.ik-settings-row__label')].map(label => label.textContent.trim()),
    })),
    anchors: [...document.querySelectorAll('.ik-settings-dialog__body [data-settings-anchor]')].map(one => one.dataset.settingsAnchor),
  }))
  assert.equal(page2.heading, 'Preferences')
  assert.deepEqual(page2.groups, [
    { title: 'Date and time', rows: ['Date format', 'Time', 'First day of the week', 'Time zone', 'Week numbers'] },
    { title: 'Scan', rows: ['Scanner sound'] },
  ])
  assert.deepEqual(page2.anchors, ['date-format', 'time-format', 'week-start', 'time-zone'])
  await page.close()
})

// The mark is a wash and a ring. A row lies edge to edge in its group's
// frame, and the frame clips what passes its border (for its rounded
// corners): a ring drawn outside the row lost its two sides (thinginator's
// Time zone, 2026-11-29). Held while it is fully drawn and read from the
// screen, the ring shows on all four sides, each well apart from the wash
// inside it.
test('desktop: the mark rings the setting on all four sides, inside its group\'s frame', { skip }, async () => {
  const page = await open('/settings/preferences#time-zone')
  assert.equal(await focusedAnchor(page), 'time-zone')
  // The dialog's entrance (its panel scaling in) is over: the row is where the screen draws it.
  await page.waitForFunction(() => !document.getAnimations().some(one => one instanceof CSSTransition))
  const box = await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (animation.animationName !== 'ik-settings-anchor-flash') continue
      animation.pause()
      animation.currentTime = 200
    }
    const { x, y, width, height } = document.querySelector('[data-settings-anchor="time-zone"]').getBoundingClientRect()
    return { x, y, width, height }
  })
  const clip = { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width) + 1, height: Math.ceil(box.height) + 1 }
  const png = await page.screenshot({ clip })
  const left = box.x - clip.x
  const top = box.y - clip.y
  const middle = Math.round(top + box.height / 2)
  const points = {
    wash: [Math.round(left + 6), middle],
    left: [Math.round(left + 1), middle],
    right: [Math.round(left + box.width - 2), middle],
    top: [Math.round(left + 24), Math.round(top + 1)],
    bottom: [Math.round(left + 24), Math.round(top + box.height - 2)],
  }
  const colours = await page.evaluate(async ({ data, points }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0)
    return Object.fromEntries(Object.entries(points).map(([name, [x, y]]) => [name, [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]]))
  }, { data: png.toString('base64'), points })
  const apart = (one, other) => Math.hypot(...one.map((value, index) => value - other[index]))
  for (const side of ['left', 'right', 'top', 'bottom']) {
    assert.ok(apart(colours[side], colours.wash) >= 40, `the ring shows on the ${side}: ${colours[side]} against the wash ${colours.wash}`)
  }
  await page.close()
})

test('desktop: the search finds a date and time setting under Preferences, a link to it', { skip }, async () => {
  const page = await open('/settings/account')
  await page.locator('.ik-settings-dialog__search input').fill('time zone')
  const links = await page.locator('.ik-settings-dialog__row--anchor').evaluateAll(all => all.map(one => [one.textContent.trim(), one.getAttribute('href')]))
  assert.deepEqual(links, [['Time zone', '/settings/preferences#time-zone']])
  await page.locator('.ik-settings-dialog__search input').fill('first day')
  assert.deepEqual(await page.locator('.ik-settings-dialog__row--anchor').evaluateAll(all => all.map(one => one.getAttribute('href'))), ['/settings/preferences#week-start'])
  await page.close()
})

// A link in a hint reads as the hint: its colour, with a faint underline at
// rest (a link is still seen as one without hover: WCAG 1.4.1), a full one
// when it is pointed at or focused. `.ik-quiet-link` is that look for a line
// of the application's own.
const linkLook = (page, id) => page.evaluate((id) => {
  const link = document.getElementById(id)
  const style = getComputedStyle(link)
  // The underline's alpha as drawn: a transparent one would be no cue at all.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const paint = canvas.getContext('2d')
  paint.fillStyle = style.textDecorationColor
  paint.fillRect(0, 0, 1, 1)
  const seen = paint.getImageData(0, 0, 1, 1).data[3] > 0
  return { color: style.color, line: style.textDecorationLine, full: style.textDecorationColor === style.color, seen, parent: getComputedStyle(link.parentElement).color }
}, id)
const REST = { line: 'underline', full: false, seen: true }
const POINTED = { line: 'underline', full: true, seen: true }
const look = async (page, id) => {
  const { line, full, seen } = await linkLook(page, id)
  return { line, full, seen }
}

test('desktop: a link in a settings hint has the hint\'s colour, a faint underline at rest and a full one on hover and focus; .ik-quiet-link the same in a line of its own', { skip }, async () => {
  const page = await open('/settings/account')
  await page.waitForSelector('#hint-link')
  const rest = await linkLook(page, 'hint-link')
  assert.equal(rest.color, rest.parent, 'the hint\'s colour')
  assert.deepEqual(await look(page, 'hint-link'), REST)
  await page.hover('#hint-link')
  assert.deepEqual(await look(page, 'hint-link'), POINTED)
  await page.mouse.move(0, 0)
  assert.deepEqual(await look(page, 'hint-link'), REST)
  // The hint is before its row's field: Shift+Tab from the field reaches it.
  await page.focus('#name')
  await page.keyboard.press('Shift+Tab')
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'hint-link')
  assert.deepEqual(await look(page, 'hint-link'), POINTED)
  const own = await linkLook(page, 'own-link')
  assert.deepEqual(own, { color: 'rgb(10, 120, 30)', line: 'underline', full: false, seen: true, parent: 'rgb(10, 120, 30)' })
  await page.click('#hint-link')
  assert.equal(await focusedAnchor(page), 'time-zone')
  assert.equal(await page.evaluate(() => location.pathname), '/settings/preferences')
  await page.close()
})

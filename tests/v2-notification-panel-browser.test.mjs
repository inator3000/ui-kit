import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, settled, until } from './support/browser.mjs'

// The notification bell in a real browser: beside Search at the sidebar's
// top (under the magnifier when folded) with the account block keeping the
// sidebar's width; its panel opening on Unread with no × on a desktop,
// closed by Escape (the bell gets its focus back) or a press outside; Mark
// all as read leaving "All caught up" with nothing to press; the gear only
// for an application that listens; the badge readable on the orange; and on
// a phone the kit's sheet with its title and ×.
after(closeBrowser)

const entry = '../fixtures/v2-notification-panel-page.mjs'
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }

async function ready(page) {
  await page.waitForSelector('.ik-app__sidebar .ik-app__search')
  await page.evaluate(() => document.fonts.ready)
}

const boxes = page => page.evaluate(() => {
  const box = (selector) => {
    const one = document.querySelector(selector)?.getBoundingClientRect()
    return one ? { left: one.left, right: one.right, top: one.top, bottom: one.bottom, width: one.width } : null
  }
  return {
    sidebar: box('.ik-app__sidebar'),
    search: box('.ik-app__sidebar .ik-app__search'),
    bell: box('.ik-app__sidebar .ik-notification-bell__button'),
    account: box('.ik-app__sidebar .ik-app-account'),
  }
})

const near = (actual, expected, what) =>
  assert.ok(Math.abs(actual - expected) <= 1, `${what}: ${actual} against ${expected}`)

const panelOpen = page => page.evaluate(() => !!document.querySelector('.ik-notification-bell__panel:popover-open'))
const dialogButtons = page => page.evaluate(() =>
  [...document.querySelectorAll('[role="dialog"] button')].map(one => one.getAttribute('aria-label') || one.textContent.trim()))

async function openBell(page) {
  await page.click('.ik-app__sidebar .ik-notification-bell__button')
  await page.waitForSelector('.ik-notification-list__row')
}

test('the bell sits beside Search at the sidebar\'s top, and the account block keeps the sidebar\'s width', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  await ready(page)
  const at = await boxes(page)
  near((at.bell.top + at.bell.bottom) / 2, (at.search.top + at.search.bottom) / 2, 'the bell\'s middle on Search\'s')
  assert.ok(at.bell.left >= at.search.right, 'the bell after Search')
  assert.ok(at.bell.right <= at.sidebar.right, 'inside the sidebar')
  const plain = await openRoutedPage(entry, '/?bell=0')
  await ready(plain)
  const without = await boxes(plain)
  near(at.account.width, without.account.width, 'the account block\'s width')
  await page.close()
  await plain.close()
})

test('folded, the bell is under the magnifier and the account block is as wide as without it', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  const plain = await openRoutedPage(entry, '/?bell=0')
  for (const one of [page, plain]) {
    await ready(one)
    await one.click('.ik-app__collapse')
    await one.waitForSelector('.ik-app--collapsed')
    await settled(one, 50)
  }
  const at = await boxes(page)
  const without = await boxes(plain)
  assert.ok(at.bell.top >= at.search.bottom, 'the bell under the magnifier')
  near((at.bell.left + at.bell.right) / 2, (at.search.left + at.search.right) / 2, 'the bell\'s centre on the magnifier\'s')
  near(at.account.width, without.account.width, 'the account block\'s width')
  await page.close()
  await plain.close()
})

test('the panel opens on Unread with no ×; Escape closes it and gives the bell its focus back', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  await ready(page)
  await openBell(page)
  const selected = await page.textContent('[role="dialog"] [role="tab"][aria-selected="true"]')
  assert.match(selected.trim(), /^Unread\s*3$/)
  assert.equal(await page.locator('.ik-notification-list__row').count(), 3, 'the unread only')
  const names = await dialogButtons(page)
  assert.ok(!names.some(name => /close|×/i.test(name)), `no close button: ${names.join(', ')}`)
  await page.keyboard.press('Escape')
  assert.equal(await until(page, () => !!document.querySelector('.ik-notification-bell__panel'), false), false)
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('ik-notification-bell__button')), true)
  await page.close()
})

test('a press outside closes the panel', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  await ready(page)
  await openBell(page)
  assert.equal(await panelOpen(page), true)
  const card = await page.locator('main .ik-card').boundingBox()
  await page.mouse.click(card.x + card.width - 20, card.y + card.height - 10)
  assert.equal(await until(page, () => !!document.querySelector('.ik-notification-bell__panel'), false), false)
  await page.close()
})

test('Mark all as read leaves "All caught up" with nothing to press, and Escape still closes to the bell', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  await ready(page)
  await openBell(page)
  await page.focus('[role="dialog"] button[aria-label="Mark all as read"]')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.ik-notification-list__caught-up')
  assert.match(await page.textContent('.ik-notification-list__caught-up'), /All caught up/)
  assert.equal(await page.locator('.ik-notification-list__caught-up button').count(), 0)
  assert.equal(await page.locator('[role="dialog"] button[aria-label="Mark all as read"]').count(), 0)
  await page.keyboard.press('Escape')
  assert.equal(await until(page, () => !!document.querySelector('.ik-notification-bell__panel'), false), false)
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('ik-notification-bell__button')), true)
  await page.close()
})

test('the gear is there only for an application that listens; it closes the panel and tells it', { skip }, async () => {
  const quiet = await openRoutedPage(entry, '/')
  await ready(quiet)
  await openBell(quiet)
  assert.equal(await quiet.locator('[role="dialog"] button[aria-label="Settings"]').count(), 0)
  await quiet.close()
  const page = await openRoutedPage(entry, '/?settings=1')
  await ready(page)
  await openBell(page)
  await page.click('[role="dialog"] button[aria-label="Settings"]')
  assert.equal(await until(page, () => !!document.querySelector('.ik-notification-bell__panel'), false), false)
  assert.equal(await page.evaluate(() => window.settingsOpened), 1)
  await page.close()
})

test('the badge\'s count reads at 4.5:1 or better on its colour', { skip }, async () => {
  const page = await openRoutedPage(entry, '/')
  await ready(page)
  await page.waitForSelector('.ik-app__sidebar .ik-notification-bell__badge')
  const ratio = await page.evaluate(() => {
    const badge = document.querySelector('.ik-app__sidebar .ik-notification-bell__badge')
    const style = getComputedStyle(badge)
    // Any CSS colour to sRGB through a canvas pixel.
    const rgb = (color) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const context = canvas.getContext('2d')
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
    }
    const luminance = (channels) => {
      const [r, g, b] = channels.map((value) => {
        const c = value / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const [a, b] = [luminance(rgb(style.color)), luminance(rgb(style.backgroundColor))]
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  })
  assert.ok(ratio >= 4.5, `the badge's contrast is ${ratio.toFixed(2)}:1`)
  await page.close()
})

test('390px: the bell opens the kit\'s sheet with its title, its × and the same tabs', { skip }, async () => {
  const page = await openRoutedPage(entry, '/', phone)
  await page.waitForSelector('.ik-app__actions--bar .ik-notification-bell__button')
  await page.tap('.ik-app__actions--bar .ik-notification-bell__button')
  await page.waitForSelector('dialog.ik-modal--sheet[open] .ik-notification-list__row')
  const sheet = await page.evaluate(() => {
    const dialog = document.querySelector('dialog.ik-modal--sheet[open]')
    return {
      title: dialog.querySelector('.ik-modal__title')?.textContent.trim(),
      listTitle: dialog.querySelector('.ik-notification-list__title')?.textContent ?? null,
      selected: dialog.querySelector('[role="tab"][aria-selected="true"]')?.textContent.replace(/\s+/g, '').trim(),
      close: !!dialog.querySelector('button[aria-label="Close"]'),
    }
  })
  assert.deepEqual(sheet, { title: 'Notifications', listTitle: null, selected: 'Unread3', close: true })
  await page.tap('dialog.ik-modal--sheet[open] button[aria-label="Close"]')
  assert.equal(await until(page, () => !!document.querySelector('dialog[open] .ik-notification-list'), false), false)
  await page.close()
})

async function openSheet(page) {
  await page.tap('.ik-app__actions--bar .ik-notification-bell__button')
  await page.waitForSelector('dialog.ik-modal--sheet[open] .ik-notification-list__row')
  await settled(page, 50)
}

async function closeSheet(page) {
  await page.tap('dialog.ik-modal--sheet[open] button[aria-label="Close"]')
  assert.equal(await until(page, () => !!document.querySelector('dialog[open] .ik-notification-list'), false), false)
}

const sheetState = page => page.evaluate(() => {
  const dialog = document.querySelector('dialog.ik-modal--sheet[open]')
  return {
    selected: dialog.querySelector('[role="tab"][aria-selected="true"]')?.textContent.replace(/\s+/g, ''),
    rows: [...dialog.querySelectorAll('.ik-notification-list__name')].map(one => one.textContent.trim()),
  }
})

test('390px: each opening of the sheet starts on Unread, without the rows read last time', { skip }, async () => {
  const page = await openRoutedPage(entry, '/', phone)
  await page.waitForSelector('.ik-app__actions--bar .ik-notification-bell__button')
  await openSheet(page)
  await page.tap('dialog.ik-modal--sheet[open] .ik-notification-list__mark')
  await until(page, () => document.querySelector('dialog[open] .ik-notification-list__mark')?.getAttribute('aria-label'), 'Mark as unread')
  assert.equal((await sheetState(page)).rows.length, 3, 'held while the sheet is open, so it can be undone')
  await closeSheet(page)
  await openSheet(page)
  assert.deepEqual(await sheetState(page), { selected: 'Unread2', rows: ['Ladder check is overdue', 'Filter change'] })
  await page.tap('dialog.ik-modal--sheet[open] [role="tab"]:not([aria-selected="true"])')
  await until(page, () => document.querySelector('dialog[open] [role="tab"][aria-selected="true"]')?.textContent.trim(), 'All')
  await closeSheet(page)
  await openSheet(page)
  assert.equal((await sheetState(page)).selected, 'Unread2')
  await page.close()
})

test('390px: the sheet\'s tabs carry the app\'s title, translated', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?title=Meldungen', phone)
  await page.waitForSelector('.ik-app__actions--bar .ik-notification-bell__button')
  await openSheet(page)
  const names = await page.evaluate(() => {
    const dialog = document.querySelector('dialog.ik-modal--sheet[open]')
    return [dialog.querySelector('.ik-modal__title')?.textContent.trim(), dialog.querySelector('[role="tablist"]')?.getAttribute('aria-label')]
  })
  assert.deepEqual(names, ['Meldungen', 'Meldungen'])
  await page.close()
})

test('390px: a notification arriving shows in the open sheet; the closed sheet fetches nothing until it opens', { skip }, async () => {
  const page = await openRoutedPage(entry, '/', phone)
  await page.waitForSelector('.ik-app__actions--bar .ik-notification-bell__button')
  await openSheet(page)
  await page.evaluate(() => { window.arrive('Gas meter reading is due'); return window.inbox.refreshCount() })
  assert.equal(await until(page, () => document.querySelector('dialog[open] .ik-notification-list__name')?.textContent.trim(), 'Gas meter reading is due'), 'Gas meter reading is due')
  await closeSheet(page)
  const gets = await page.evaluate(() => window.listGets)
  await page.evaluate(() => { window.arrive('Smoke alarm test is due'); return window.inbox.refreshCount() })
  await settled(page, 100)
  assert.equal(await page.evaluate(() => window.listGets), gets, 'no fetch behind the closed sheet')
  await openSheet(page)
  assert.equal((await sheetState(page)).rows[0], 'Smoke alarm test is due')
  await page.close()
})

// The panel's actions sit on its title's row in every state, so they never
// move: ✓ (while something is unread) then ⚙, right-aligned, ⚙ last on a
// desktop and before the × on a phone's sheet. The Unread / All tabs have a
// row of their own under the title, holding only the tabs: no row holds
// only actions.
const headLayout = page => page.evaluate(() => {
  const dialog = document.querySelector('dialog.ik-modal--sheet[open]') ?? document.querySelector('.ik-notification-bell__panel')
  const box = (one) => {
    const at = one?.getBoundingClientRect()
    return at ? { left: at.left, right: at.right, top: at.top, bottom: at.bottom, middle: (at.top + at.bottom) / 2 } : null
  }
  const title = [...dialog.querySelectorAll('h2')].find(one => one.textContent.trim() && one.getClientRects().length)
  const tablist = dialog.querySelector('[role="tablist"]')
  const button = label => dialog.querySelector(`button[aria-label="${label}"]`)
  const tabsBox = box(tablist)
  // Buttons outside the tablist on the tabs' line.
  const besideTabs = tabsBox
    ? [...dialog.querySelectorAll('button')].filter(one => !tablist.contains(one) && one.getClientRects().length)
        .filter(one => { const at = box(one); return at.middle > tabsBox.top && at.middle < tabsBox.bottom })
        .map(one => one.getAttribute('aria-label'))
    : []
  return {
    title: box(title),
    tabs: tabsBox,
    besideTabs,
    markAll: box(button('Mark all as read')),
    settings: box(button('Settings')),
    close: box(button('Close')),
  }
})

const onTitleRow = (at, button, what) =>
  assert.ok(button && button.middle > at.title.top && button.middle < at.title.bottom, `${what} on the title's row: ${JSON.stringify(button)} against ${JSON.stringify(at.title)}`)

for (const [name, options, open] of [
  ['desktop', {}, async (page) => { await ready(page); await page.click('.ik-app__sidebar .ik-notification-bell__button') }],
  ['390px', phone, page => page.tap('.ik-app__actions--bar .ik-notification-bell__button')],
]) {
  test(`${name}: ✓ and ⚙ are on the title's row in every state, the tabs' row holds only the tabs`, { skip }, async () => {
    const states = {}
    const empty = await openRoutedPage(entry, '/?empty=1&settings=1', options)
    await open(empty)
    await empty.waitForSelector('[role="dialog"] button[aria-label="Settings"], dialog[open] button[aria-label="Settings"]')
    await settled(empty, 50)
    states.empty = await headLayout(empty)
    await empty.close()

    const page = await openRoutedPage(entry, '/?settings=1', options)
    await open(page)
    await page.waitForSelector('.ik-notification-list__row')
    await settled(page, 50)
    states.unread = await headLayout(page)
    await page.click('[role="tab"]:has-text("All")')
    await settled(page, 50)
    states.all = await headLayout(page)
    await page.click('[role="tab"]:has-text("Unread")')
    await page.click('button[aria-label="Mark all as read"]')
    await page.waitForSelector('.ik-notification-list__caught-up')
    await settled(page, 50)
    states.caughtUp = await headLayout(page)
    await page.close()

    for (const [state, at] of Object.entries(states)) {
      onTitleRow(at, at.settings, `${state}: ⚙`)
      if (at.markAll) {
        onTitleRow(at, at.markAll, `${state}: ✓`)
        assert.ok(at.markAll.right <= at.settings.left, `${state}: ✓ before ⚙`)
      }
      if (name === '390px') {
        onTitleRow(at, at.close, `${state}: ×`)
        assert.ok(at.settings.right <= at.close.left, `${state}: ⚙ before ×`)
      }
      if (at.tabs) {
        assert.ok(at.tabs.top >= at.title.bottom, `${state}: the tabs under the title`)
        assert.deepEqual(at.besideTabs, [], `${state}: nothing but the tabs on their row`)
      }
      // ⚙ stays put on the title's row whether ✓ shows or not, whether the
      // tabs show or not (a sheet's height follows its rows: measured from the title).
      near(at.settings.left, states.unread.settings.left, `${state}: ⚙'s left`)
      near(at.settings.top - at.title.top, states.unread.settings.top - states.unread.title.top, `${state}: ⚙'s height on the title's row`)
    }
    assert.ok(states.unread.markAll && !states.caughtUp.markAll && !states.empty.markAll, '✓ only while something is unread')
    assert.ok(!states.empty.tabs && states.unread.tabs, 'tabs only over rows')
  })
}

test('390px: a tap on the sheet header\'s ⚙ (the header is the swipe handle) closes the sheet and tells the application', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?settings=1', phone)
  await openSheet(page)
  await page.tap('dialog.ik-modal--sheet[open] button[aria-label="Settings"]')
  assert.equal(await until(page, () => !!document.querySelector('dialog[open] .ik-notification-list'), false), false)
  assert.equal(await page.evaluate(() => window.settingsOpened), 1)
  await page.close()
})

test('a withdrawn row with a long body cuts the body, never the state after it', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?withdrawn=1')
  await ready(page)
  await page.click('.ik-app__sidebar .ik-notification-bell__button')
  await page.click('[role="dialog"] [role="tab"]:has-text("All")')
  await page.waitForSelector('.ik-notification-list__state')
  const at = await page.evaluate(() => {
    const row = document.querySelector('.ik-notification-list__open').getBoundingClientRect()
    const state = document.querySelector('.ik-notification-list__state')
    const body = document.querySelector('.ik-notification-list__body-text')
    const box = state.getBoundingClientRect()
    return { rowRight: row.right, left: box.left, right: box.right, text: state.textContent.trim(), cut: body.scrollWidth > body.clientWidth }
  })
  assert.equal(at.text, '· Resolved')
  assert.ok(at.cut, 'the body is the one cut')
  assert.ok(at.right <= at.rowRight + 0.5 && at.right > at.left, `the state is whole inside the row: ${JSON.stringify(at)}`)
  await page.close()
})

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

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The v2 SettingsDialog on a modal route (`modalRoute`, `installModalRoutes`,
// `PageRouterView`): settings opened from the account menu are a URL
// (`/settings/<section>/<sub>`) drawn over the page the user was on, which
// stays mounted, keeps its own route and its scroll; closing goes back to
// it through the history; a deep link and a reload open over a page; on a
// phone the dialog is a sheet with an index, one back button that agrees
// with the browser's back. Focus stays inside while it is open.
after(closeBrowser)

const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }
const FIXTURE = '../fixtures/v2-settings-dialog-page.mjs'

async function open(path, viewport = DESKTOP, options = {}) {
  const page = await openRoutedPage(FIXTURE, path, { viewport, ...options })
  await page.evaluate(() => window.ready)
  return page
}

const settle = page => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 320)))

const look = page => page.evaluate(() => {
  const dialog = document.querySelector('dialog.ik-settings-dialog')
  const scroll = [...document.querySelectorAll('.ik-app__scroll')].find(element => element.getClientRects().length)
  const visible = element => element && element.getClientRects().length > 0
  return {
    path: location.pathname,
    position: history.state?.position,
    open: Boolean(dialog?.open),
    pageRoute: document.getElementById('page-route')?.textContent ?? null,
    mounts: window.state.mounts,
    scroll: scroll ? Math.round(scroll.scrollTop) : null,
    current: dialog?.querySelector('[aria-current="page"]')?.textContent.trim() ?? null,
    // The heading's words, a space between its parts (the crumb, the screen's name).
    heading: (() => {
      const heading = dialog?.querySelector('.ik-settings-dialog__heading, .ik-settings-dialog__bar-title')
      if (!heading) return null
      const parts = heading.querySelectorAll('a, .ik-settings-dialog__heading-text')
      return (parts.length ? [...parts].map(part => part.textContent.trim()).join(' ') : heading.textContent.trim())
    })(),
    back: visible(dialog?.querySelector('.ik-settings-dialog__back')) ? dialog.querySelector('.ik-settings-dialog__back').textContent.trim() : null,
    index: [...(dialog?.querySelectorAll('.ik-settings-dialog__index a') ?? [])].map(link => link.textContent.trim()),
    focusInside: Boolean(dialog?.contains(document.activeElement)),
    active: document.activeElement?.className || document.activeElement?.id || null,
    selected: [...window.state.selected],
  }
})

async function openAccountMenu(page) {
  await page.click('.ik-app--desktop button[aria-haspopup="menu"]')
  await page.waitForSelector('.ik-app-account__menu:popover-open')
}

const menuItem = (page, name) => page.locator('.ik-app-account__menu:popover-open [role^="menuitem"]', { hasText: name })

test('desktop: Settings opens over the page, which keeps its route, its mount and its scroll; Escape goes back to it', { skip }, async () => {
  const page = await open('/things/7')
  await page.evaluate(() => { document.querySelector('.ik-app__scroll').scrollTop = 600 })
  const before = await look(page)
  assert.equal(before.open, false)

  await openAccountMenu(page)
  await menuItem(page, 'Settings').click()
  await settle(page)
  const shown = await look(page)
  assert.equal(shown.path, '/settings/account')
  assert.equal(shown.open, true)
  assert.equal(shown.position, before.position + 1, 'the dialog is a new history entry')
  assert.equal(shown.pageRoute, '/things/7', 'useRoute() in the page is still its own route')
  assert.equal(shown.mounts, before.mounts, 'the page under the dialog is not mounted again')
  assert.equal(shown.scroll, 600, 'the page keeps its scroll under the dialog')
  assert.equal(shown.current, 'Account')
  assert.equal(shown.heading, 'Account')
  assert.ok(shown.focusInside, 'focus moved into the dialog')

  await page.keyboard.press('Escape')
  await settle(page)
  const closed = await look(page)
  assert.equal(closed.path, '/things/7')
  assert.equal(closed.open, false)
  assert.equal(closed.position, before.position, 'closing went back through the history')
  assert.equal(closed.mounts, before.mounts)
  assert.equal(closed.scroll, 600)
  assert.equal(closed.focusInside, false)
  await page.close()
})

test('desktop: sections and a screen under one are URLs; the × goes back past all of them to the page', { skip }, async () => {
  const page = await open('/things')
  const start = await look(page)
  await page.evaluate(() => window.router.push('/settings/account'))
  await settle(page)

  await page.click('.ik-settings-dialog__nav a:has-text("Workspaces")')
  await settle(page)
  assert.equal((await look(page)).path, '/settings/workspaces')
  assert.equal((await look(page)).current, 'Workspaces')

  await page.click('#open-home')
  await settle(page)
  let state = await look(page)
  assert.equal(state.path, '/settings/workspaces/home')
  assert.equal(state.heading, 'Workspaces Home', 'the heading reads Section › name')
  assert.equal(state.current, 'Workspaces', 'the section stays current under its screen')
  assert.ok(await page.isVisible('.ik-settings-group--danger'), 'the danger zone is there')

  // The browser's back steps back through the screens, the dialog stays.
  await page.goBack()
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/settings/workspaces')
  assert.equal(state.open, true)

  await page.click('.ik-settings-dialog__close')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/things')
  assert.equal(state.open, false)
  assert.equal(state.position, start.position, 'back to the page entry itself, not a new one')
  await page.close()
})

test('desktop: a deep link opens over the fallback page, survives a reload, and closes to that page', { skip }, async () => {
  const page = await open('/settings/workspaces/home')
  await settle(page)
  let state = await look(page)
  assert.equal(state.open, true)
  assert.equal(state.heading, 'Workspaces Home')
  assert.equal(state.pageRoute, '/things', 'the route\'s fallback page is under it')

  await page.reload()
  await page.evaluate(() => window.ready)
  await settle(page)
  state = await look(page)
  assert.equal(state.open, true)
  assert.equal(state.path, '/settings/workspaces/home')
  assert.equal(state.pageRoute, '/things')

  await page.keyboard.press('Escape')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/things')
  assert.equal(state.open, false)
  await page.close()
})

test('desktop: a reload keeps the page the dialog was opened over', { skip }, async () => {
  const page = await open('/things/42')
  const start = await look(page)
  await page.evaluate(() => window.router.push('/settings/tokens'))
  await settle(page)
  await page.reload()
  await page.evaluate(() => window.ready)
  await settle(page)
  let state = await look(page)
  assert.equal(state.open, true)
  assert.equal(state.pageRoute, '/things/42')
  await page.click('.ik-settings-dialog__close')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/things/42')
  assert.equal(state.position, start.position)
  await page.close()
})

test('desktop: Tab stays inside the dialog; the search filters by keywords and Enter opens the match', { skip }, async () => {
  const page = await open('/things')
  await page.evaluate(() => window.router.push('/settings/workspaces'))
  await settle(page)
  for (let step = 0; step < 14; step += 1) {
    await page.keyboard.press('Tab')
    const inside = await page.evaluate(() => {
      const active = document.activeElement
      return !active || active === document.body || document.querySelector('dialog.ik-settings-dialog').contains(active)
    })
    assert.ok(inside, `Tab ${step + 1} left the dialog`)
  }
  assert.equal(await page.evaluate(() => document.getElementById('page-button').matches(':focus')), false)

  await page.fill('.ik-settings-dialog__search input', 'pass')
  const rows = await page.$$eval('.ik-settings-dialog__nav a', links => links.map(link => link.textContent.trim()))
  assert.deepEqual(rows, ['Account'])
  await page.press('.ik-settings-dialog__search input', 'Enter')
  await settle(page)
  assert.equal((await look(page)).path, '/settings/account')
  await page.close()
})

test('the search sits in the column of the title and the rows under it, as far from either side', { skip }, async () => {
  for (const [viewport, path, list] of [
    [DESKTOP, '/settings/workspaces', '.ik-settings-dialog__nav .ik-settings-dialog__list'],
    [PHONE, '/settings', '.ik-settings-dialog__index .ik-settings-dialog__list'],
  ]) {
    const page = await open('/things', viewport)
    await page.evaluate(to => window.router.push(to), path)
    await settle(page)
    const [search, rows] = await page.evaluate(selector => [
      document.querySelector('.ik-settings-dialog__search'),
      document.querySelector(selector),
    ].map(node => {
      const { left, right } = node.getBoundingClientRect()
      return [Math.round(left), Math.round(right)]
    }), list)
    assert.deepEqual(search, rows, `${viewport.width}: the search's edges against the rows'`)
    await page.close()
  }
})

test('desktop: a screen that grows past the height keeps its width when the scrollbar comes (classic scrollbars)', { skip }, async () => {
  const page = await open('/things', DESKTOP, { scrollbars: true })
  await page.evaluate(() => window.router.push('/settings/tokens'))
  await settle(page)
  const measure = () => page.evaluate(() => {
    const body = document.querySelector('.ik-settings-dialog__body')
    return { width: body.firstElementChild.getBoundingClientRect().width, scrolls: body.scrollHeight > body.clientHeight, bar: body.offsetWidth - body.clientWidth }
  })
  const fits = await measure()
  assert.equal(fits.scrolls, false, 'the tokens screen fits at first')
  // The list grows, as a long one does when its rows load.
  await page.evaluate(() => document.querySelector('.ik-settings-dialog__body').append(Object.assign(document.createElement('div'), { style: 'height: 3000px' })))
  const grown = await measure()
  assert.ok(grown.scrolls && grown.bar > 0, `it scrolls now, beside a scrollbar that takes width (${grown.bar}px)`)
  assert.equal(grown.width, fits.width, 'the content is as wide as before')
  await page.close()
})

test('desktop: the menu\'s scrollbar shows under the pointer and hides when it leaves, also after a click on a section; a keyboard focus keeps it', { skip }, async () => {
  const page = await open('/settings/account', DESKTOP, { scrollbars: true })
  await settle(page)
  // Shown is a visible thumb colour; hidden is a transparent one (the bar keeps its width).
  const bar = () => page.evaluate(() => {
    const thumb = getComputedStyle(document.querySelector('.ik-settings-dialog__nav')).scrollbarColor.split(/ (?![^(]*\))/)[0]
    return thumb === 'transparent' || /^rgba\(.*,\s*0\)$/.test(thumb) ? 'hidden' : 'shown'
  })
  const hidden = 'hidden'
  assert.equal(await bar(), hidden, 'hidden while the pointer is elsewhere')

  const nav = await page.locator('.ik-settings-dialog__nav').boundingBox()
  await page.mouse.move(nav.x + nav.width / 2, nav.y + nav.height / 2)
  assert.notEqual(await bar(), hidden, 'shown under the pointer')

  await page.locator('.ik-settings-dialog__nav .ik-settings-dialog__row').nth(1).click()
  await settle(page)
  const body = await page.locator('.ik-settings-dialog__body').boundingBox()
  await page.mouse.move(body.x + body.width / 2, body.y + body.height / 2)
  assert.equal(await bar(), hidden, 'hidden again once the pointer leaves, though a section was just clicked')

  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.matches('.ik-settings-dialog__nav :focus-visible')), true, 'Tab moves a visible focus along the menu')
  assert.notEqual(await bar(), hidden, 'a keyboard focus in the menu keeps it shown')
  await page.close()
})

test('desktop: the account menu lists New workspace and Manage workspaces under the workspaces', { skip }, async () => {
  const page = await open('/things')
  await openAccountMenu(page)
  const rows = await page.$$eval('.ik-app-account__menu:popover-open [role^="menuitem"] .ik-action-menu__label', labels => labels.map(label => label.textContent.trim()))
  assert.deepEqual(rows.slice(0, 4), ['Home', 'Office', 'New workspace', 'Manage workspaces'])

  await menuItem(page, 'New workspace').click()
  await settle(page)
  assert.deepEqual((await look(page)).selected, ['new-workspace'], 'an action entry is reported as select')

  await openAccountMenu(page)
  await menuItem(page, 'Manage workspaces').click()
  await settle(page)
  const state = await look(page)
  assert.equal(state.path, '/settings/workspaces')
  assert.equal(state.open, true)
  assert.equal(state.pageRoute, '/things')
  await page.close()
})

test('phone: a sheet with the sections\' index; one back button that agrees with the browser\'s back', { skip }, async () => {
  const page = await open('/things', PHONE)
  const start = await look(page)
  await page.evaluate(() => window.router.push('/settings'))
  await settle(page)
  let state = await look(page)
  assert.equal(state.open, true)
  assert.deepEqual(state.index, ['Account', 'Workspaces', 'API tokens', 'Things'])
  assert.equal(state.heading, 'Settings')
  assert.equal(state.back, null, 'no back on the index')
  const box = await page.$eval('.ik-settings-dialog__panel', panel => panel.getBoundingClientRect().toJSON())
  assert.equal(Math.round(box.width), PHONE.width, 'the sheet is as wide as the screen')
  assert.ok(box.height >= PHONE.height - 60, `the sheet takes the whole height (${box.height})`)

  await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/settings/workspaces')
  assert.equal(state.heading, 'Workspaces')
  assert.equal(state.back, 'Settings')
  assert.equal(state.active, 'ik-settings-dialog__bar-title', 'focus on the new screen\'s title')

  await page.click('#open-home')
  await settle(page)
  state = await look(page)
  assert.equal(state.heading, 'Home')
  assert.equal(state.back, 'Workspaces')
  const deep = state.position

  // The back button is the browser's back here: the entry before is its target.
  await page.click('.ik-settings-dialog__back')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/settings/workspaces')
  assert.equal(state.position, deep - 1)

  await page.goBack()
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/settings')
  assert.equal(state.open, true)

  await page.goBack()
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/things')
  assert.equal(state.open, false)
  assert.equal(state.position, start.position)
  await page.close()
})

test('phone, from More: a section is an entry of its own; back shows the index, back again closes; × and Escape leave no entries; a reload keeps the section', { skip }, async () => {
  const page = await open('/things?tabs', { ...PHONE, hasTouch: true })
  const start = await look(page)
  const fromMore = async () => {
    await page.click('.ik-app-tabs button[aria-haspopup="dialog"]')
    await page.waitForSelector('dialog.ik-app-sheet.ik-app-sheet--open')
    await page.locator('dialog.ik-app-sheet[open]').getByRole('button', { name: 'Settings', exact: true }).click()
    await settle(page)
    await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
    await settle(page)
    const state = await look(page)
    assert.equal(state.path, '/settings/workspaces')
    assert.equal(state.position, start.position + 2, 'the index and the section are an entry each')
  }
  await fromMore()
  await page.goBack()
  await settle(page)
  let state = await look(page)
  assert.deepEqual([state.path, state.open, state.heading], ['/settings', true, 'Settings'], 'back: the index, the sheet still open')
  await page.goBack()
  await settle(page)
  state = await look(page)
  assert.deepEqual([state.path, state.open, state.position], ['/things', false, start.position], 'back again: closed')

  for (const how of ['×', 'Escape']) {
    await fromMore()
    if (how === '×') await page.click('.ik-settings-dialog__bar .ik-settings-dialog__close')
    else await page.keyboard.press('Escape')
    await settle(page)
    state = await look(page)
    assert.deepEqual([state.path, state.open, state.position], ['/things', false, start.position], `${how} went back past the section and the index`)
  }

  await fromMore()
  await page.reload()
  await page.evaluate(() => window.ready)
  await settle(page)
  state = await look(page)
  assert.deepEqual([state.path, state.open, state.heading, state.back], ['/settings/workspaces', true, 'Workspaces', 'Settings'], 'a reload keeps the section')
  await page.goBack()
  await settle(page)
  assert.deepEqual([(await look(page)).path, (await look(page)).open], ['/settings', true])
  await page.goBack()
  await settle(page)
  assert.deepEqual([(await look(page)).path, (await look(page)).open], ['/things', false])
  await page.close()
})

test('phone, an iOS home screen app: a swipe right from the left edge of a section is its back; in a browser tab or another installed app the sheet leaves it to the browser', { skip }, async () => {
  const page = await open('/things', { ...PHONE, hasTouch: true })
  const cdp = await page.context().newCDPSession(page)
  const swipe = async (fromX, toX, y = 420) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y }] })
    for (let step = 1; step <= 8; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fromX + ((toX - fromX) * step) / 8, y: y + step }] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await settle(page)
  }
  await page.evaluate(() => window.router.push('/settings'))
  await settle(page)
  await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
  await settle(page)
  // The kit's own goes back (`router.back()` is `history.go(-1)`); a browser's swipe calls neither.
  await page.evaluate(() => {
    window.kitBacks = 0
    for (const name of ['go', 'back']) {
      const own = history[name].bind(history)
      history[name] = (...args) => { window.kitBacks += 1; return own(...args) }
    }
  })
  const kitBacks = () => page.evaluate(() => window.kitBacks)
  // A browser tab: the browser's own edge swipe (Chromium's, as Safari's) goes back, the sheet's does not.
  await swipe(4, 220)
  assert.deepEqual([(await look(page)).path, (await look(page)).open], ['/settings', true], 'the browser went back, and only once')
  assert.equal(await kitBacks(), 0, 'a browser tab: the sheet did not go back as well')
  // An Android or desktop installed app (`display-mode: standalone`, no `navigator.standalone`): its own back gesture, not the sheet's.
  await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
  await settle(page)
  await page.evaluate(() => {
    const own = window.matchMedia.bind(window)
    window.matchMedia = query => (query.includes('display-mode') ? { ...own('(min-width: 0px)'), matches: true, media: query } : own(query))
  })
  await swipe(4, 220)
  assert.equal(await kitBacks(), 0, 'display-mode standalone alone: the sheet did not go back')
  await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
  await settle(page)

  // An iOS home screen app: no swipe of the browser's (here turned off), the sheet's own.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })
    document.addEventListener('touchmove', event => event.preventDefault(), { passive: false })
  })
  await swipe(4, 220)
  let state = await look(page)
  assert.deepEqual([state.path, state.open, state.heading], ['/settings', true, 'Settings'], 'the edge swipe went back to the index')
  assert.equal(await kitBacks(), 1, 'the sheet went back, once')
  await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
  await settle(page)
  await swipe(120, 340)
  assert.equal((await look(page)).path, '/settings/workspaces', 'not from the edge: nothing')
  await swipe(4, 40)
  assert.equal((await look(page)).path, '/settings/workspaces', 'too short: nothing')
  await swipe(4, 220)
  state = await look(page)
  assert.deepEqual([state.path, state.open, state.heading], ['/settings', true, 'Settings'], 'the edge swipe went back to the index')
  await swipe(4, 220)
  state = await look(page)
  assert.deepEqual([state.path, state.open], ['/settings', true], 'the index has no back: the sheet stays')
  await page.close()
})

// Android's back (Chrome's button and gesture) with a modal dialog open is
// no history back: it is a close request to the dialog, as Escape is on a
// desktop, but with no key pressed (`requestClose()` here). After one that
// was prevented, with no gesture since, Chromium does not ask again: it
// closes the dialog itself (`close()` here).
test('phone, Android Chrome: its back is a close request; on a section it shows the index, on the index it closes, one level each', { skip }, async () => {
  const page = await open('/things', PHONE, { hasTouch: true })
  const start = await look(page)
  await page.evaluate(() => {
    window.kitBacks = 0
    for (const name of ['go', 'back']) {
      const own = history[name].bind(history)
      history[name] = (...args) => { window.kitBacks += 1; return own(...args) }
    }
  })
  const androidBack = async (how = 'requestClose') => {
    const before = await page.evaluate(() => window.kitBacks)
    await page.evaluate((how) => {
      const dialog = document.querySelector('dialog.ik-settings-dialog')
      if (how !== 'unpreventable') return dialog[how]()
      // Chromium's request with no gesture since the last prevented one: a `cancel` that cannot be prevented, then the close.
      dialog.dispatchEvent(new Event('cancel', { cancelable: false }))
      dialog.close()
    }, how)
    await settle(page)
    return (await page.evaluate(() => window.kitBacks)) - before
  }
  const toSection = async () => {
    await page.evaluate(() => window.router.push('/settings'))
    await settle(page)
    await page.tap('.ik-settings-dialog__index a:has-text("Workspaces")')
    await settle(page)
    assert.equal((await look(page)).position, start.position + 2, 'the index and the section are an entry each')
  }

  await toSection()
  assert.equal(await androidBack(), 1, 'one back, one step')
  let state = await look(page)
  assert.deepEqual([state.path, state.open, state.heading, state.position], ['/settings', true, 'Settings', start.position + 1], 'back: the index, the sheet still open')
  assert.equal(await androidBack(), 1)
  state = await look(page)
  assert.deepEqual([state.path, state.open, state.position], ['/things', false, start.position], 'back again: closed')

  // A screen under a section: its section, the index, closed.
  await toSection()
  await page.tap('#open-home')
  await settle(page)
  for (const [path, open] of [['/settings/workspaces', true], ['/settings', true], ['/things', false]]) {
    assert.equal(await androidBack(), 1)
    state = await look(page)
    assert.deepEqual([state.path, state.open], [path, open])
  }
  assert.equal(state.position, start.position)

  // Closed by the browser itself (no gesture since the last back): still one level.
  await toSection()
  assert.equal(await androidBack('close'), 1)
  state = await look(page)
  assert.deepEqual([state.path, state.open, state.heading], ['/settings', true, 'Settings'], 'the sheet is up again, on the index')
  assert.equal(await androidBack('close'), 1)
  state = await look(page)
  assert.deepEqual([state.path, state.open, state.position], ['/things', false, start.position])

  await toSection()
  assert.equal(await androidBack('unpreventable'), 1, 'the cancel and the close that follows it: one step')
  state = await look(page)
  assert.deepEqual([state.path, state.open, state.heading], ['/settings', true, 'Settings'])
  assert.equal(await androidBack('unpreventable'), 1)
  assert.deepEqual([(await look(page)).path, (await look(page)).open], ['/things', false])

  // Escape is still the close, past the section and the index: with focus inside, on the body, and when Chromium
  // does not let its request be prevented.
  for (const how of ['focus inside', 'focus on the body', 'unpreventable']) {
    await toSection()
    if (how === 'focus on the body') await page.evaluate(() => document.activeElement.blur())
    if (how === 'unpreventable') {
      await page.evaluate(() => {
        const dialog = document.querySelector('dialog.ik-settings-dialog')
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        dialog.dispatchEvent(new Event('cancel', { cancelable: false }))
        dialog.close()
      })
    } else await page.keyboard.press('Escape')
    await settle(page)
    state = await look(page)
    assert.deepEqual([state.path, state.open, state.position], ['/things', false, start.position], `Escape, ${how}: closed`)
  }
  await page.close()
})

test('desktop: a close request without a key (a tablet\'s back) closes the dialog to the page', { skip }, async () => {
  const page = await open('/things')
  const start = await look(page)
  await page.evaluate(() => window.router.push('/settings/account'))
  await settle(page)
  await page.click('.ik-settings-dialog__nav a:has-text("Workspaces")')
  await settle(page)
  await page.evaluate(() => document.querySelector('dialog.ik-settings-dialog').requestClose())
  await settle(page)
  const state = await look(page)
  assert.deepEqual([state.path, state.open, state.position], ['/things', false, start.position])
  await page.close()
})

test('phone: the bar is one height on the index and on a section: the title, the × and the line under it stay put', { skip }, async () => {
  for (const width of [390, 360]) {
    const page = await open('/things', { width, height: 800 })
    await page.evaluate(() => window.router.push('/settings'))
    await settle(page)
    const measure = () => page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON()
      const bar = box('.ik-settings-dialog__bar')
      const title = box('.ik-settings-dialog__bar-title')
      return {
        bar: [bar.top, bar.height, bar.bottom].map(Math.round),
        close: Object.values(box('.ik-settings-dialog__bar .ik-settings-dialog__close')).map(Math.round),
        titleMiddle: [Math.round(title.top + title.height / 2), Math.round(title.left + title.width / 2)],
        // The back slot as wide as the ×'s, empty or not.
        sides: (([back, , close]) => Math.round(parseFloat(back)) === Math.round(parseFloat(close)))(getComputedStyle(document.querySelector('.ik-settings-dialog__bar')).gridTemplateColumns.split(' ')),
      }
    })
    const index = await measure()
    await page.click('.ik-settings-dialog__index a:has-text("Workspaces")')
    await settle(page)
    const section = await measure()
    assert.deepEqual(section, index, `${width}: the bar on a section is the index's`)
    assert.equal(index.sides, true, `${width}: the back slot and the ×'s as wide`)
    assert.equal(index.titleMiddle[1], Math.round(width / 2), `${width}: the title in the middle`)
    await page.close()
  }
})

test('phone: a deep link to a screen goes back to its section with a replace, then to the index', { skip }, async () => {
  const page = await open('/settings/workspaces/home', PHONE)
  await settle(page)
  const start = await look(page)
  assert.equal(start.heading, 'Home')
  await page.click('.ik-settings-dialog__back')
  await settle(page)
  let state = await look(page)
  assert.equal(state.path, '/settings/workspaces')
  assert.equal(state.position, start.position, 'nothing to go back to: a replace')
  await page.click('.ik-settings-dialog__back')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/settings')
  assert.equal(state.heading, 'Settings')
  await page.click('.ik-settings-dialog__close')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/things')
  assert.equal(state.open, false)
  await page.close()
})

test('a page with unsaved changes is not asked to discard them when the dialog opens over it; leaving it still is', { skip }, async () => {
  const page = await open('/edit')
  await page.evaluate(() => { window.router.push('/settings/account') })
  await settle(page)
  let state = await look(page)
  assert.equal(state.path, '/settings/account')
  assert.equal(state.open, true)
  assert.equal(state.pageRoute, 'editing', 'the edit page stays under the dialog')
  assert.equal(await page.locator('.ik-confirm-dialog, dialog[open]:not(.ik-settings-dialog)').count(), 0, 'no "Discard changes?"')

  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal((await look(page)).path, '/edit')
  await page.evaluate(() => { window.router.push('/things') })
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/edit', 'leaving waits for the answer')
  assert.equal(await page.locator('dialog[open]').count(), 1, 'the question is up')
  await page.close()
})

test('a link out of the dialog asks the dirty page under it before it goes', { skip }, async () => {
  const page = await open('/edit')
  await page.evaluate(() => { window.router.push('/settings/account') })
  await settle(page)
  await page.evaluate(() => { window.router.push('/things') })
  await settle(page)
  let state = await look(page)
  assert.equal(state.path, '/settings/account', 'the navigation waits for the answer')
  assert.equal(await page.locator('dialog[open]').count(), 2, 'the question is up over the settings')
  assert.equal(state.pageRoute, 'editing')

  // To another screen of the dialog: nothing is left, nothing is asked.
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal((await look(page)).path, '/settings/account')
  await page.click('.ik-settings-dialog__nav a:has-text("Workspaces")')
  await settle(page)
  state = await look(page)
  assert.equal(state.path, '/settings/workspaces')
  assert.equal(await page.locator('dialog[open]').count(), 1)
  await page.close()
})

test('a page reused for another path is that path under the dialog: a link to its old one asks', { skip }, async () => {
  const page = await open('/edit/a')
  await page.evaluate(() => { window.router.push('/edit/b') })
  await settle(page)
  // The page asks before it is reused; discarding goes on to /edit/b on the same page.
  await page.click('dialog[open] button:has-text("Discard")')
  await settle(page)
  assert.equal((await look(page)).path, '/edit/b')
  await page.evaluate(() => { window.router.push('/settings/account') })
  await settle(page)
  await page.evaluate(() => { window.router.push('/edit/a') })
  await settle(page)
  assert.equal((await look(page)).path, '/settings/account', 'the navigation waits for the answer')
  assert.equal(await page.locator('dialog[open]').count(), 2, 'the question is up over the settings')
  await page.close()
})

// A screen that adds something (API tokens' "+ Create token") has it in the
// header, at the end of the title's line, and that header is as tall as one
// without: the content starts at the same place on every screen.
test('desktop: a header action, a standard Button, leaves the header as tall as one without', { skip }, async () => {
  const page = await open('/settings/account')
  await settle(page)
  const measure = () => page.evaluate(() => {
    const dialog = document.querySelector('dialog.ik-settings-dialog')
    const head = dialog.querySelector('.ik-settings-dialog__head').getBoundingClientRect()
    const body = dialog.querySelector('.ik-settings-dialog__body').getBoundingClientRect()
    const button = document.getElementById('head-action')?.getBoundingClientRect()
    return {
      head: head.height,
      body: body.top - head.top,
      button: button && { height: button.height, inside: button.top >= head.top && button.bottom <= head.bottom && button.right <= head.right },
    }
  })
  const without = await measure()
  await page.evaluate(() => window.router.push('/settings/tokens'))
  await settle(page)
  const withAction = await measure()
  await page.close()

  assert.ok(withAction.button, 'the action is drawn')
  assert.equal(withAction.button.height, 32, 'a standard Button, not shrunk')
  assert.ok(withAction.button.inside, `in the header: ${JSON.stringify(withAction)}`)
  assert.equal(withAction.head, without.head, 'the header is as tall with the action as without')
  assert.equal(withAction.body, without.body, 'the content starts at the same place')
})

// A row deleted from its ⋮ with the keyboard (⋮, Delete, the confirm's
// Delete) takes the ⋮ the confirm would give focus back to: focus goes to
// the ⋮ of the row in its place, else the row before, else (no rows left)
// somewhere in the dialog; never the page's body, which throws a keyboard
// user out to the browser. Cancel gives it back to the ⋮ it came from.
const deleteByKeyboard = async (page, id, answer = 'Delete') => {
  await page.focus(`[data-row-id="${id}"] .ik-action-menu__trigger`)
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role="menuitem"]:visible')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.ik-confirm[open]')
  await settle(page)
  if (answer === 'Delete') await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await settle(page)
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)))
}
const focused = page => page.evaluate(() => {
  const active = document.activeElement
  return {
    body: active === document.body || !active,
    inDialog: Boolean(active?.closest('dialog.ik-settings-dialog')),
    row: active?.closest('[data-row-id]')?.dataset.rowId ?? null,
    menu: Boolean(active?.matches('.ik-action-menu__trigger')),
    tag: active?.tagName,
  }
})

test('desktop: a row deleted by keyboard hands focus to the next row\'s ⋮, the one before it at the end, the dialog when none is left', { skip }, async () => {
  const page = await open('/settings/things')
  await settle(page)

  await deleteByKeyboard(page, 't2', 'Cancel')
  assert.deepEqual(await focused(page), { body: false, inDialog: true, row: 't2', menu: true, tag: 'BUTTON' }, 'Cancel: back on its own ⋮')

  await deleteByKeyboard(page, 't2')
  assert.deepEqual(await focused(page), { body: false, inDialog: true, row: 't3', menu: true, tag: 'BUTTON' }, 'a middle row: the next row\'s ⋮')

  await deleteByKeyboard(page, 't3')
  assert.deepEqual(await focused(page), { body: false, inDialog: true, row: 't1', menu: true, tag: 'BUTTON' }, 'the last row: the one before it')

  await deleteByKeyboard(page, 't1')
  const empty = await focused(page)
  await page.close()
  assert.equal(empty.body, false, `the only row: not the body ${JSON.stringify(empty)}`)
  assert.equal(empty.inDialog, true, 'inside the settings dialog')
  assert.equal(empty.tag, 'H3', 'the screen\'s heading (the screen has no search box)')
})

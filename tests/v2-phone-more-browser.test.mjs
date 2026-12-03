import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, until } from './support/browser.mjs'

// The phone tab bar's More sheet (AppScaffold `phoneTabs`): Sign out there
// asks first, the page you are on is marked, a workspace picked there is
// selected and closes the sheet, a single workspace is listed when Manage
// workspaces is there too (as the desktop menu lists it) and tapping the
// one in use reports nothing, a group there opens to its pages, and with
// many workspaces and pages Sign out is still in view without scrolling
// the sheet, floating or docked.
after(closeBrowser)

const entry = '../fixtures/v2-phone-more-page.mjs'
const phone = { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }
const sheet = 'dialog.ik-app-sheet'

async function openMore(page) {
  await page.click('.ik-app-tabs button[aria-haspopup="dialog"]')
  await until(page, s => document.querySelector(s)?.matches('[open].ik-app-sheet--open') ?? false, true, { arg: sheet })
}

const inSheet = (page, role, name) => page.locator(`${sheet}[open]`).getByRole(role, { name, exact: true })

test('a `notice` slot that renders nothing takes no room at the top of More', { skip }, async () => {
  const top = async (query) => {
    const page = await openRoutedPage(entry, `/${query}`, phone)
    await openMore(page)
    // Inside the sheet, so the sheet's own opening motion does not count.
    const at = await page.evaluate(s => document.querySelector(`${s} .ik-more__card`).getBoundingClientRect().top
      - document.querySelector(`${s} .ik-more`).getBoundingClientRect().top, sheet)
    const shown = await page.locator(`${sheet}[open] .ik-more__notice`).isVisible().catch(() => false)
    await page.close()
    return { at, shown }
  }
  const bare = await top('')
  const empty = await top('?notice=empty')
  assert.equal(empty.shown, false, 'the empty line is not displayed')
  assert.ok(Math.abs(empty.at - bare.at) < 0.5, `the account card starts where it does without the slot (${empty.at} vs ${bare.at})`)
})

test('the `notice` slot is a line at the top of More, above the account, told it is on a phone; none without it', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?notice=1', phone)
  assert.equal(await page.locator('#notice').isVisible(), false, 'not on the page itself: More is closed')
  await openMore(page)
  const line = page.locator(`${sheet}[open] #notice`)
  assert.equal(await line.textContent(), 'Demo · resets hourly')
  assert.equal(await line.isVisible(), true)
  const above = await page.evaluate(s => {
    const line = document.querySelector(`${s} #notice`).getBoundingClientRect()
    const card = document.querySelector(`${s} .ik-more__card`).getBoundingClientRect()
    return line.bottom <= card.top
  }, sheet)
  assert.equal(above, true, 'above the account card')
  await page.close()

  const plain = await openRoutedPage(entry, '/', phone)
  await openMore(plain)
  assert.equal(await plain.locator(`${sheet} .ik-more__notice`).count(), 0)
  await plain.close()
})

test('Sign out in More asks first: Cancel signs nothing out, the answer Sign out does', { skip }, async () => {
  const page = await openRoutedPage(entry, '/', phone)
  await openMore(page)
  await inSheet(page, 'button', 'Sign out').click()
  const confirm = page.locator('dialog.ik-confirm[open]')
  await confirm.waitFor()
  assert.match(await confirm.textContent(), /Sign out\?/)
  assert.match(await confirm.textContent(), /You will need to sign in again to use this app\./)
  assert.equal(await until(page, s => document.querySelector(s).open, false, { arg: sheet }), false, 'More closed under the question')
  await confirm.getByRole('button', { name: 'Cancel', exact: true }).click()
  await until(page, () => document.querySelector('dialog.ik-confirm[open]') === null, true)
  assert.deepEqual(await page.evaluate(() => [...window.state.selected]), [], 'nothing was emitted')

  await openMore(page)
  await inSheet(page, 'button', 'Sign out').click()
  await confirm.getByRole('button', { name: 'Sign out', exact: true }).click()
  assert.deepEqual(await until(page, () => [...window.state.selected], ['__logout']), ['__logout'])
  await page.close()
})

test('the sign-out question speaks the words the app gives it', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?words=uk', phone)
  await openMore(page)
  await inSheet(page, 'button', 'Sign out').click()
  const confirm = page.locator('dialog.ik-confirm[open]')
  await confirm.waitFor()
  assert.match(await confirm.textContent(), /Вийти\?/)
  assert.match(await confirm.textContent(), /Щоб працювати далі, треба буде увійти знову\./)
  await confirm.getByRole('button', { name: 'Вийти', exact: true }).click()
  assert.deepEqual(await until(page, () => [...window.state.selected], ['__logout']), ['__logout'])
  await page.close()
})

test('a page chosen in More is gone to, and More marks it as the current page', { skip }, async () => {
  const page = await openRoutedPage(entry, '/', phone)
  await openMore(page)
  const current = () => page.evaluate(s => [...document.querySelectorAll(`${s} [aria-current="page"]`)]
    .map(row => row.textContent.trim()), sheet)
  assert.deepEqual(await current(), [], 'the Dashboard is a tab, not in More')
  await inSheet(page, 'button', 'Classes').click()
  assert.equal(await until(page, () => document.querySelector('#page-path')?.textContent, '/classes'), '/classes')
  assert.equal(await until(page, s => document.querySelector(s).open, false, { arg: sheet }), false, 'More closed')
  await openMore(page)
  assert.deepEqual(await current(), ['Classes'])
  await page.close()
})

test('a workspace picked in More is selected, and More closes', { skip }, async () => {
  const page = await openRoutedPage(entry, '/', phone)
  await openMore(page)
  await inSheet(page, 'button', 'misaka Home').click()
  await inSheet(page, 'radio', 'Office').click()
  assert.deepEqual(await until(page, () => [...window.state.picked], [2]), [2])
  assert.equal(await until(page, s => document.querySelector(s).open, false, { arg: sheet }), false, 'More closed')
  await openMore(page)
  assert.equal(await inSheet(page, 'radio', 'Office').getAttribute('aria-checked'), 'true')
  await page.close()
})

test('one workspace and Manage workspaces: the fold lists that workspace, checked, over Manage', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?ws=1', phone)
  await openMore(page)
  const profile = inSheet(page, 'button', 'misaka Home')
  await profile.click()
  assert.equal(await profile.getAttribute('aria-expanded'), 'true')
  const home = inSheet(page, 'radio', 'Home')
  assert.equal(await home.count(), 1, 'the one workspace is listed')
  assert.equal(await home.isVisible(), true)
  assert.equal(await home.getAttribute('aria-checked'), 'true', 'and marked as the one in use')
  assert.equal(await inSheet(page, 'button', 'Manage workspaces').isVisible(), true)
  await home.click()
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => [...window.state.picked]), [], 'the one in use is no choice: nothing reported')
  assert.equal(await page.evaluate(s => document.querySelector(s).open, sheet), true, 'More stays open')
  await page.close()
})

test('one workspace and no Manage workspaces: the fold lists no workspaces', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?ws=1&manage=0', phone)
  await openMore(page)
  const profile = inSheet(page, 'button', 'misaka Home')
  await profile.click()
  assert.equal(await profile.getAttribute('aria-expanded'), 'true')
  assert.equal(await page.locator(`${sheet}[open] [role="radio"], ${sheet}[open] [role="radiogroup"]`).count(), 0)
  await page.close()
})

test('a group in More opens to its pages; one chosen is gone to, marked, and its group open when More opens again', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?groups=1', phone)
  await openMore(page)
  const group = inSheet(page, 'button', 'CS2 Farm')
  assert.equal(await group.getAttribute('aria-expanded'), 'false')
  const reachable = () => inSheet(page, 'button', 'Servers').evaluate(row => row.closest('[inert]') === null && row.getBoundingClientRect().height > 0)
  assert.equal(await reachable(), false, 'its pages are out of reach while it is closed')
  await group.click()
  assert.equal(await group.getAttribute('aria-expanded'), 'true')
  assert.equal(await reachable(), true)
  await inSheet(page, 'button', 'Servers').click()
  assert.equal(await until(page, () => document.querySelector('#page-path')?.textContent, '/farm/servers'), '/farm/servers')
  assert.equal(await until(page, s => document.querySelector(s).open, false, { arg: sheet }), false, 'More closed')

  // Closed by hand, it is open again the next time More opens on one of its pages.
  await openMore(page)
  await group.click()
  assert.equal(await group.getAttribute('aria-expanded'), 'false')
  await page.keyboard.press('Escape')
  await until(page, s => document.querySelector(s).open, false, { arg: sheet })
  await openMore(page)
  assert.equal(await group.getAttribute('aria-expanded'), 'true')
  assert.equal(await inSheet(page, 'button', 'Servers').getAttribute('aria-current'), 'page')
  assert.equal(await group.getAttribute('aria-current'), null, 'the group is not a page')
  await page.close()
})

test('a group\'s page marked a tab is in the bar and current there, and More keeps only the group\'s other pages', { skip }, async () => {
  const page = await openRoutedPage(entry, '/farm/servers?groups=tab', phone)
  const bar = page.locator('nav.ik-app-tabs')
  assert.deepEqual(await bar.getByRole('link').allTextContents().then(names => names.map(name => name.trim())),
    ['Dashboard', 'Things', 'Lists', 'Servers'])
  assert.equal(await bar.getByRole('link', { name: 'Servers', exact: true }).getAttribute('aria-current'), 'page')
  const more = bar.locator('button[aria-haspopup="dialog"]')
  assert.equal(await more.evaluate(button => button.classList.contains('ik-app-tabs__tab--active')), false,
    'More is not the current tab: the page is in the bar')

  await openMore(page)
  const group = inSheet(page, 'button', 'CS2 Farm')
  await group.click()
  assert.equal(await inSheet(page, 'button', 'Pools').isVisible(), true)
  assert.equal(await inSheet(page, 'button', 'Servers').count(), 0, 'Servers is a tab, not a row of More')
  assert.equal(await inSheet(page, 'button', 'Tasks').isVisible(), true, 'the unmarked route waits in More')
  await page.close()
})

test('a group\'s first page marked a tab, the group keyed by its route: the tab is current, More is not', { skip }, async () => {
  const page = await openRoutedPage(entry, '/farm?groups=first', phone)
  const bar = page.locator('nav.ik-app-tabs')
  assert.equal(await bar.getByRole('link', { name: 'Farm Stats', exact: true }).getAttribute('aria-current'), 'page')
  const more = bar.locator('button[aria-haspopup="dialog"]')
  assert.equal(await more.evaluate(button => button.classList.contains('ik-app-tabs__tab--active')), false,
    'More is not current too: the group left in it is not the page')
  await page.close()
})

for (const style of ['floating', 'docked']) {
  for (const [width, height] of [[390, 844], [360, 740]]) {
    for (const notice of ['', '&notice=1', '&notice=long']) {
    test(`20 workspaces, 12 more pages and a group (${style}, ${width}×${height}${notice ? `, a ${notice.slice(8) === 'long' ? 'five-line' : 'one-line'} notice` : ''}): Sign out in view without scrolling the sheet`, { skip }, async () => {
      const page = await openRoutedPage(entry, `/?ws=20&pages=12&groups=1&style=${style}${notice}`, { ...phone, viewport: { width, height } })
      await openMore(page)
      const signOutInView = () => page.evaluate(s => {
        const panel = document.querySelector(`${s} .ik-app-sheet__panel`)
        const row = [...panel.querySelectorAll('button')].find(button => button.textContent.trim() === 'Sign out')
        const box = row.getBoundingClientRect()
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        return {
          scrolls: panel.scrollHeight > panel.clientHeight + 1,
          shown: box.top >= panel.getBoundingClientRect().top && box.bottom <= Math.min(panel.getBoundingClientRect().bottom, innerHeight),
          hit: row.contains(hit),
        }
      }, sheet)
      const inView = { scrolls: false, shown: true, hit: true }
      assert.deepEqual(await signOutInView(), inView, 'the workspaces folded')
      if (notice === '&notice=long') {
        // Past its three lines the notice is cut off at its own edge: no line
        // shows below it, in the gap or over the account card.
        const shown = await page.evaluate(s => {
          const box = document.querySelector(`${s} .ik-more__notice`).getBoundingClientRect()
          return [...document.querySelectorAll(`${s} #notice > div`)]
            .map(line => line.getBoundingClientRect())
            .filter(line => line.bottom > box.bottom + 3)
            .map(line => {
              // Just past the notice's edge, inside the line: the gap above the card, or the card.
              const hit = document.elementFromPoint(line.left + 8, Math.max(line.top, box.bottom) + 2)
              return !!hit?.closest('#notice')
            })
        }, sheet)
        assert.ok(shown.length > 0, 'the five lines run past the cap')
        assert.deepEqual(shown, shown.map(() => false), 'no line past the cap is shown')
        // The edge falls between two lines: none is cut through, so no part of a fourth line shows inside it.
        const cut = await page.evaluate(s => {
          const box = document.querySelector(`${s} .ik-more__notice`).getBoundingClientRect()
          return [...document.querySelectorAll(`${s} #notice > div`)].map(line => line.getBoundingClientRect())
            .filter(line => line.top < box.bottom - 0.5 && line.bottom > box.bottom + 0.5).length
        }, sheet)
        assert.equal(cut, 0, 'no line is cut by the notice\'s edge')
      }
      const profile = inSheet(page, 'button', 'misaka Home')
      await profile.click()
      assert.equal(await profile.getAttribute('aria-expanded'), 'true')
      assert.deepEqual(await signOutInView(), inView, 'the workspaces open')
      await inSheet(page, 'button', 'CS2 Farm').click()
      assert.deepEqual(await signOutInView(), inView, 'the workspaces and the group open')
      await page.close()
    })
    }
  }
}

test('every route a tab and no account: More still holds Settings and Sign out, and Sign out is reached', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?routes=3&account=0&split=auto', phone)
  const tabs = await page.locator('.ik-app-tabs a').allTextContents()
  assert.deepEqual(tabs.map(text => text.trim()), ['Dashboard', 'Things', 'Lists'])
  await openMore(page)
  assert.equal(await page.locator(`${sheet}[open]`).getByText('Settings', { exact: true }).count(), 1)
  await inSheet(page, 'button', 'Sign out').click()
  const confirm = page.locator('dialog.ik-confirm[open]')
  await confirm.getByRole('button', { name: 'Sign out', exact: true }).click()
  assert.deepEqual(await until(page, () => [...window.state.selected], ['__logout']), ['__logout'])
  await page.close()
})

for (const style of ['floating', 'docked']) {
  test(`a selection bar on the page stands over the tab bar (${style}), and every tab can still be pressed`, { skip }, async () => {
    const page = await openRoutedPage(entry, `/?selection=1&style=${style}`, phone)
    await page.locator('.ik-selection-bar').waitFor()
    const seen = await page.evaluate(() => {
      const bar = document.querySelector('.ik-app-tabs').getBoundingClientRect()
      const selection = document.querySelector('.ik-selection-bar').getBoundingClientRect()
      const tabs = [...document.querySelectorAll('.ik-app-tabs :is(a, button)')].map((tab) => {
        const box = tab.getBoundingClientRect()
        return tab.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
      })
      return { apart: selection.bottom <= bar.top, inScreen: selection.top >= 0, tabs }
    })
    assert.equal(seen.apart, true, 'the selection bar ends above the tab bar')
    assert.equal(seen.inScreen, true)
    assert.deepEqual(seen.tabs, [true, true, true, true, true], 'nothing covers a tab')
    await page.close()
  })
}

for (const style of ['floating', 'docked']) {
  test(`${style}: the root FloatingActionButton stands over the bar, as a PageAction does, not on it`, { skip }, async () => {
    const page = await openRoutedPage(entry, `/?fab=1&style=${style}`, phone)
    const fab = page.locator('.ak-floating-action')
    await fab.waitFor()
    const [button, bar] = await Promise.all([fab.boundingBox(), page.locator('nav.ik-app-tabs').boundingBox()])
    assert.ok(button.y + button.height <= bar.y, `the button ends at ${button.y + button.height}, the bar starts at ${bar.y}`)
    assert.ok(button.x + button.width <= 390, 'inside the screen')
    if (style === 'floating') {
      // Over the pill's right end, as the v2 PageAction: its right edge within the pill's rounded end.
      const pillEnd = bar.x + bar.width
      assert.ok(button.x + button.width <= pillEnd && button.x + button.width >= pillEnd - bar.height / 2,
        `the button's right edge ${button.x + button.width} is over the pill's end ${pillEnd}`)
      assert.ok(bar.y - (button.y + button.height) <= 16, 'just over the pill, not floating far above it')
    }
    await page.close()
  })
}

test('with a centre "+" in the bar, the root FloatingActionButton is hidden, as a PageAction is', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?fab=1&action=1', phone)
  await page.locator('nav.ik-app-tabs').waitFor()
  assert.equal(await until(page, () => {
    const fab = document.querySelector('.ak-floating-action')
    return !!fab && getComputedStyle(fab).display === 'none'
  }, true), true)
  await page.close()
})

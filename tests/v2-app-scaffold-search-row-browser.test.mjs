import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// A desktop sidebar's Search is in the same place in every app: with a bell
// in `#actions` beside it (thinginator) its box starts on the same pixel and
// is as tall as without one (the other apps), expanded and collapsed; only
// its width gives the bell room. The bell beside it is its height and on its
// line, under it when collapsed.
after(closeBrowser)

const entry = '../fixtures/v2-phone-bar-page.mjs'
const DESKTOP = { viewport: { width: 1280, height: 720 } }

async function sidebar(query, collapsed) {
  const page = await openRoutedPage(entry, `/${query}`, DESKTOP)
  await page.waitForSelector('.ik-app__search')
  if (collapsed) {
    await page.click('button[aria-label="Collapse sidebar"]')
    await page.waitForSelector('.ik-app--collapsed')
  }
  // The bell's badge (3 unread) is in, and the sidebar's width settled.
  if (query.includes('bell')) await page.waitForSelector('.ik-notification-bell__badge')
  await page.waitForTimeout(350)
  const at = await page.evaluate(() => {
    const box = (selector) => {
      const one = document.querySelector(selector)?.getBoundingClientRect()
      return one ? { left: one.left, top: one.top, width: one.width, height: one.height } : null
    }
    return { search: box('.ik-app__search'), bell: box('.ik-app__actions--search .ik-notification-bell__button') }
  })
  await page.close()
  return at
}

for (const collapsed of [false, true]) {
  const state = collapsed ? 'collapsed' : 'expanded'

  test(`desktop, ${state}: Search starts on the same pixel and is as tall with a bell in #actions as without`, { skip }, async () => {
    const alone = await sidebar('', collapsed)
    const beside = await sidebar('?bell=1', collapsed)
    assert.ok(beside.bell, 'the bell is in the sidebar')
    assert.deepEqual(
      { left: beside.search.left, top: beside.search.top, height: beside.search.height },
      { left: alone.search.left, top: alone.search.top, height: alone.search.height },
    )
    if (collapsed) {
      assert.equal(beside.search.width, alone.search.width, 'collapsed, Search keeps its width')
      assert.ok(beside.bell.top >= beside.search.top + beside.search.height, 'collapsed, the bell is under Search')
    } else {
      assert.ok(beside.search.width < alone.search.width, 'expanded, Search makes room for the bell')
      assert.equal(beside.bell.top, beside.search.top, 'the bell is on Search\'s line')
      assert.equal(beside.bell.height, beside.search.height, 'the bell is Search\'s height')
    }
  })
}

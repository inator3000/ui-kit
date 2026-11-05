import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A content-height bottom sheet (ResponsiveDrawer, the default height) whose
// body is taller than its cap must scroll its body, with the header and the
// footer in place. Up to 1.6.0 the drawer had only a max-height, so naive's
// `height: 100%` wrappers inside it grew with the content and the drawer cut
// them off: the last controls could not be reached, by touch or otherwise
// (familyinator's "Tree view" sheet, Misaka 18748).
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/sheet-scroll-page.mjs', { hasTouch: true, viewport: { width: 390, height: 664 } })
})
after(closeBrowser)

async function openSheet(height) {
  await page.setViewportSize({ width: 390, height })
  await page.evaluate(() => window.open())
  await page.locator('.n-drawer .field').first().waitFor({ state: 'visible' })
  await page.waitForTimeout(450)
}

function layout() {
  return page.evaluate(() => {
    const sheet = document.querySelector('.n-drawer').getBoundingClientRect()
    const box = (selector) => {
      const rect = document.querySelector(selector).getBoundingClientRect()
      return { top: Math.round(rect.top), bottom: Math.round(rect.bottom) }
    }
    const last = [...document.querySelectorAll('.n-drawer .field')].at(-1)
    return {
      sheet: { top: Math.round(sheet.top), bottom: Math.round(sheet.bottom) },
      header: box('.n-drawer-header'),
      footer: box('.n-drawer-footer'),
      body: box('.n-drawer-body'),
      last: last.getBoundingClientRect().bottom,
      scroller: (() => {
        const element = document.querySelector('.n-drawer-body .n-scrollbar-container')
        return { scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }
      })(),
    }
  })
}

for (const height of [844, 664]) {
  test(`at 390×${height} a long content-height sheet scrolls its body to the last control by touch`, { skip }, async () => {
    await openSheet(height)
    const start = await layout()
    assert.ok(start.footer.bottom <= start.sheet.bottom + 1 && start.footer.bottom <= height, 'the footer is on screen')
    assert.ok(start.scroller.scrollHeight > start.scroller.clientHeight, 'the body is a scroll container shorter than its content')
    assert.ok(start.body.bottom <= start.footer.top + 1, 'the body ends at the footer')

    const client = await page.context().newCDPSession(page)
    for (let swipe = 0; swipe < 4; swipe++) {
      const x = 195
      const from = start.body.bottom - 30
      const to = start.body.top + 30
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] })
      for (let step = 1; step <= 8; step++) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from + ((to - from) * step) / 8 }] })
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(250)
    }
    await page.waitForTimeout(400)
    const end = await layout()
    assert.ok(end.scroller.scrollTop > 0, 'a swipe scrolls the body')
    assert.ok(end.last <= end.footer.top + 1, `the last control comes into view above the footer (${end.last} > ${end.footer.top})`)
    assert.deepEqual(end.header, start.header, 'the header stays')
    assert.deepEqual(end.footer, start.footer, 'the footer stays')
    await page.evaluate(() => document.querySelector('.n-drawer-mask')?.click())
    await page.waitForTimeout(400)
  })
}

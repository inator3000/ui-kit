import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// healthinator topic 245, 2026-10-24 (ui-kit #131): in the phone PWA a swipe
// back to the Labs list landed at the top instead of where the reader was.
// Under AppScaffold the page scrolls in the shell's content element, not the
// window, so vue-router's saved position never applied, and the list's rows
// arrive after the page renders. The router lifecycle now returns a
// back/forward to the entry's offset once the page is tall enough, and a new
// page starts at the top; on the phone (390px) and the desktop (1280px). The
// v2 AppScaffold's pane (`ik-app__scroll`) is found the same way: its
// lifecycle is the root's, moved under v2.
after(closeBrowser)

const SCROLL_ROOT = '.ak-app-mobile-content-scroll, .ak-app-desktop-content-scroll, .ik-app__scroll'

/** The offset of the element the page scrolls in. */
const offset = page => page.evaluate((selector) => {
  const root = [...document.querySelectorAll(selector)].find(element => element.getClientRects().length > 0)
  return Math.round(root.scrollTop)
}, SCROLL_ROOT)

async function scrollTo(page, top) {
  await page.evaluate(([selector, value]) => {
    const root = [...document.querySelectorAll(selector)].find(element => element.getClientRects().length > 0)
    root.scrollTop = value
  }, [SCROLL_ROOT, top])
  await page.waitForTimeout(100)
}

/** Click (as a reader does) the first list row that is wholly in view below the header. */
async function openVisibleRow(page) {
  const id = await page.evaluate(() => [...document.querySelectorAll('#list a')]
    .find(row => row.getBoundingClientRect().top > 120)?.id)
  await page.click(`#${id}`)
  await page.waitForSelector('#detail')
  await page.waitForTimeout(150)
  return id
}

for (const [shell, [width, height]] of ['root', 'v2'].flatMap(shell => [[390, 844], [1280, 800]].map(size => [shell, size]))) {
  const on = path => (shell === 'v2' ? `${path}${path.includes('?') ? '&' : '?'}shell=v2` : path)
  test(`${shell} shell, ${width}px: back returns the list to its offset, the detail opened at the top, forward returns to the detail's`, { skip }, async () => {
    const page = await openRoutedPage('../fixtures/scroll-restore-page.mjs', on('/list'), { viewport: { width, height } })
    await page.waitForSelector('#list')
    await scrollTo(page, 1500)
    assert.equal(await offset(page), 1500)

    await openVisibleRow(page)
    assert.equal(await offset(page), 0, 'a new page starts at the top')
    await scrollTo(page, 700)

    await page.goBack()
    await page.waitForSelector('#list')
    await page.waitForTimeout(300)
    assert.ok(Math.abs(await offset(page) - 1500) <= 2, `back: the list at 1500, not ${await offset(page)}`)

    await page.goForward()
    await page.waitForSelector('#detail')
    await page.waitForTimeout(300)
    assert.ok(Math.abs(await offset(page) - 700) <= 2, `forward: the detail at 700, not ${await offset(page)}`)
    await page.close()
  })

  test(`${shell} shell, ${width}px: back waits for list rows that arrive 700 ms after the page`, { skip }, async () => {
    const page = await openRoutedPage('../fixtures/scroll-restore-page.mjs', on('/list?delay=700'), { viewport: { width, height } })
    await page.waitForSelector('#list')
    await scrollTo(page, 1800)

    await openVisibleRow(page)
    await page.goBack()
    await page.waitForSelector('#loading')
    await page.waitForSelector('#list')
    await page.waitForTimeout(300)
    assert.ok(Math.abs(await offset(page) - 1800) <= 2, `the list at 1800, not ${await offset(page)}`)
    await page.close()
  })
}

test('a reader who scrolls while the rows are still loading keeps their own place', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/scroll-restore-page.mjs', '/list?delay=1000', { viewport: { width: 390, height: 844 } })
  await page.waitForSelector('#list')
  await scrollTo(page, 1800)
  await openVisibleRow(page)

  await page.goBack()
  await page.waitForSelector('#loading')
  await page.mouse.move(200, 400)
  await page.mouse.wheel(0, 120)
  await page.waitForSelector('#list')
  await page.waitForTimeout(400)
  assert.ok(await offset(page) < 400, `the restore gave way to the reader, offset ${await offset(page)}`)
  await page.close()
})

test('a reload keeps the offset; a query change keeps it; a link to #row-60 shows that row', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/scroll-restore-page.mjs', '/list?delay=300', { viewport: { width: 390, height: 844 } })
  await page.waitForSelector('#list')
  await scrollTo(page, 1200)

  await page.reload()
  await page.waitForSelector('#list')
  await page.waitForTimeout(300)
  assert.ok(Math.abs(await offset(page) - 1200) <= 2, `after a reload the list at 1200, not ${await offset(page)}`)

  await page.evaluate(() => window.router.replace('/list?delay=300&sort=name'))
  await page.waitForTimeout(300)
  assert.ok(Math.abs(await offset(page) - 1200) <= 2, `a query change keeps 1200, not ${await offset(page)}`)

  await openVisibleRow(page)
  await page.click('#to-anchor')
  await page.waitForSelector('#list')
  await page.waitForTimeout(300)
  const rowTop = await page.evaluate(() => document.getElementById('row-60').getBoundingClientRect().top)
  assert.ok(rowTop >= 0 && rowTop < 844, `row 60 is in view (top ${rowTop})`)
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The events table of Settings → Notifications in a real browser: on a
// 360px phone and on a desktop the three columns (App, Push, ntfy) fit
// beside the events' names with nothing scrolling sideways, every row's
// boxes stand under their column's head and All box, and no name or
// description runs under a box.
after(closeBrowser)

const entry = '../fixtures/v2-notification-matrix-page.mjs'

const layout = page => page.evaluate(() => {
  const box = one => { const r = one.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
  const named = name => document.querySelector(`input[type="checkbox"][aria-label="${name}"]`)
  const shown = input => box(input.closest('label').querySelector('.ik-check__box'))
  const rows = [...document.querySelectorAll('[role="group"][aria-label]')]
    .filter(group => group.querySelector('input[type="checkbox"]'))
    .map(group => ({
      name: group.getAttribute('aria-label'),
      copy: box(group.closest('.ik-row').querySelector('.ik-row__content')),
      copyText: [...group.closest('.ik-row').querySelectorAll('.ik-row__content *')].filter(one => one.children.length === 0 && one.textContent.trim()).map(box),
      boxes: [...group.querySelectorAll('input[type="checkbox"]')].map(shown),
    }))
  const heads = ['App', 'Push', 'ntfy'].map(name => box(document.querySelector(`button[aria-label="About ${name}"]`)))
  const all = ['App', 'Push', 'ntfy'].map(name => shown(named(`All events via ${name}`)))
  return { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, rows, heads, all }
})

async function check(viewport) {
  const page = await openPage(entry, viewport)
  await page.waitForSelector('input[aria-label="All events via ntfy"]')
  await page.evaluate(() => document.fonts.ready)
  const at = await layout(page)
  assert.ok(at.scrollWidth <= at.width, `nothing scrolls sideways at ${at.width}px: ${at.scrollWidth}`)
  const centre = one => (one.left + one.right) / 2
  for (const [index, head] of at.heads.entries()) {
    assert.ok(head.right <= at.width, `column ${index}'s ⓘ on screen`)
    assert.ok(Math.abs(centre(at.all[index]) - centre(at.heads[index])) <= 24, `column ${index}'s All under its head`)
  }
  const eventRows = at.rows.filter(row => !row.name.startsWith('All'))
  assert.equal(eventRows.length, 3)
  for (const row of eventRows) {
    assert.equal(row.boxes.length, 3, row.name)
    for (const [index, shown] of row.boxes.entries()) {
      assert.ok(Math.abs(centre(shown) - centre(at.all[index])) <= 1, `${row.name}: box ${index} under its column (${centre(shown)} vs ${centre(at.all[index])})`)
      assert.ok(shown.right <= at.width, `${row.name}: box ${index} on screen`)
    }
    for (const text of row.copyText) assert.ok(text.right <= row.boxes[0].left, `${row.name}: its words end before the first box`)
  }
  await page.close()
}

test('on a 360px phone the three columns fit beside the names, nothing scrolls sideways, each box under its head', { skip }, async () => {
  await check({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
})

test('on a desktop the boxes stand under their heads too', { skip }, async () => {
  await check({ viewport: { width: 900, height: 720 } })
})

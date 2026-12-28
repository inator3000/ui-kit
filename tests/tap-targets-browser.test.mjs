import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, openRoutedPage } from './support/browser.mjs'

// Small marks and words that are pressed: at least 24px of the screen answers
// for each, up, down and across (WCAG 2.5.8), however small it is drawn.
after(closeBrowser)

const PHONE = { width: 390, height: 800 }

/** How far, in px, a press still lands on each match of `selector`, from its middle (or `across` of its width). */
const reach = (page, selector, across = .5) => page.evaluate(({ selector, across }) => {
  return [...document.querySelectorAll(selector)].map((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' })
    const box = element.getBoundingClientRect()
    const x = box.left + box.width * across
    const y = box.top + box.height / 2
    const hit = (dx, dy) => element.contains(document.elementFromPoint(x + dx, y + dy))
    const run = (dx, dy) => {
      let steps = 0
      while (steps < 60 && hit(dx * (steps + 1) / 2, dy * (steps + 1) / 2)) steps += 1
      return steps / 2
    }
    return { name: element.getAttribute('aria-label') ?? element.textContent.trim(), width: run(-1, 0) + run(1, 0), height: run(0, -1) + run(0, 1) }
  })
}, { selector, across })

function assertBigEnough(targets, count) {
  assert.equal(targets.length, count)
  assert.deepEqual(targets.filter(({ width, height }) => width < 24 || height < 24), [])
}

// The mark stands in a line of the app's own font.
for (const app of ['', '.ik-app { line-height: normal }', '.ik-app { font-size: 13px; line-height: 1 }']) test(`the wordmark in a phone's bar is a target of 24px, and the bar keeps its height (${app || 'the kit\'s own type'})`, { skip }, async () => {
  const page = await openPage('../fixtures/v2-app-scaffold-resize-page.mjs', { viewport: PHONE })
  await page.evaluate(() => window.ready)
  await page.evaluate(() => window.show({ dialog: false }))
  await page.addStyleTag({ content: `${app} ` })
  // The link runs on past its mark to the buttons: pressed there.
  assertBigEnough(await reach(page, '.ik-app__bar > .ik-app__home', .95), 1)
  assert.equal(await page.evaluate(() => document.querySelector('.ik-app__bar').getBoundingClientRect().height), 57)
  await page.close()
})

for (const hasTouch of [false, true]) {
  test(`the ⓘ beside a notification channel is a target of 24px ${hasTouch ? 'for a finger' : 'for a mouse'}`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-notification-matrix-page.mjs', { viewport: PHONE, hasTouch, isMobile: hasTouch })
    await page.waitForSelector('.ik-notification-prefs__about button')
    const marks = await reach(page, '.ik-notification-prefs__about button')
    assertBigEnough(marks, marks.length || 1)
    await page.close()
  })
}

for (const [path, heads] of [['tokens', 2], ['users', 2], ['members', 2]]) {
  test(`the ${path} table's sortable column heads are targets of 24px, and the head row keeps its height`, { skip }, async () => {
    const page = await openRoutedPage('../fixtures/v2-settings-groups-page.mjs', `/settings/${path}`, { viewport: PHONE })
    await page.evaluate(() => window.ready)
    await page.waitForSelector('.ik-settings-list-table__sort')
    await page.waitForTimeout(400)
    assertBigEnough(await reach(page, '.ik-settings-list-table__sort'), heads)
    assert.equal(await page.evaluate(() => document.querySelector('.ik-settings-list-table th').getBoundingClientRect().height), 36)
    await page.close()
  })
}

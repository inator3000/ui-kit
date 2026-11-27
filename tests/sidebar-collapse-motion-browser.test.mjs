import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The desktop sidebar (its nav and the account block under it) folds and
// unfolds over at most 200ms rather than jumping, and at once for someone
// who asked for less motion. Measured on the v2 AppScaffold of the focus
// fixture.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/focus-modality-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const width = () => page.evaluate(() => document.querySelector('.ik-app__sidebar').getBoundingClientRect().width)

/** Each test starts from the open sidebar, whatever the one before left. */
async function openSidebar() {
  if ((await page.locator('.ik-app__collapse').getAttribute('aria-expanded')) === 'false') {
    await page.locator('.ik-app__collapse').click()
  }
  await page.waitForFunction(() => document.querySelector('.ik-app__sidebar').getBoundingClientRect().width > 150)
  await page.waitForTimeout(300)
  return width()
}

/**
 * Presses the collapse button and reads the move from the transition itself,
 * not from the clock: how long it is declared to take (delay and duration),
 * the sidebar's width half-way through it (the transition held there), and
 * the width once it has ended. A loaded runner draws few frames, so the
 * first one it drew could already be past 200ms.
 */
function toggleAndReadTransition() {
  return page.evaluate(async () => {
    const root = document.querySelector('.ik-app')
    const sidebar = document.querySelector('.ik-app__sidebar')
    document.querySelector('.ik-app__collapse').click()
    // Vue renders the press in a microtask; reading the animations then
    // starts the transition, with no frame drawn in between.
    await Promise.resolve()
    const moves = root.getAnimations().filter(animation => animation.transitionProperty === 'grid-template-columns')
    if (moves.length !== 1) return { moves: moves.length }
    const [move] = moves
    const { endTime } = move.effect.getComputedTiming()
    const { delay = 0, duration } = move.effect.getTiming()
    move.pause()
    move.currentTime = delay + duration / 2
    const halfway = sidebar.getBoundingClientRect().width
    move.play()
    await move.finished
    return { moves: 1, endTime, halfway, end: sidebar.getBoundingClientRect().width }
  })
}

/** The sidebar's width every frame for 400ms after the collapse button is pressed. */
function widthsAfterToggle() {
  return page.evaluate(() => new Promise((resolve) => {
    const sidebar = document.querySelector('.ik-app__sidebar')
    const start = performance.now()
    const seen = []
    document.querySelector('.ik-app__collapse').click()
    const frame = (now) => {
      seen.push([Math.round(now - start), sidebar.getBoundingClientRect().width])
      if (now - start < 400) requestAnimationFrame(frame)
      else resolve(seen)
    }
    requestAnimationFrame(frame)
  }))
}

test('the sidebar folds and unfolds in steps, done within 200ms', { skip }, async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const open = await openSidebar()
  for (const [direction, from, to] of [['folds', open, 64], ['unfolds', 64, open]]) {
    const read = await toggleAndReadTransition()
    assert.equal(read.moves, 1, `${direction}: one transition of the columns`)
    assert.ok(read.endTime > 0 && read.endTime <= 200, `${direction} within 200ms: ${read.endTime}ms`)
    assert.ok(read.halfway > 64 + 1 && read.halfway < open - 1, `${direction} through widths between: ${read.halfway}px half-way`)
    assert.ok(Math.abs(read.end - to) < 0.5, `${direction} to ${to}px: ${read.end}px`)
    assert.notEqual(from, to)
  }
})

test('with reduced motion it folds and unfolds at once', { skip }, async () => {
  const open = await openSidebar()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const to of [64, open]) {
    const seen = await widthsAfterToggle()
    const off = seen.slice(1).filter(([, w]) => Math.abs(w - to) > 0.5)
    assert.deepEqual(off, [], `${to}px from the first frame after the press`)
  }
})

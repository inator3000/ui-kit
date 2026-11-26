import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The phone's top bar keeps the page's edges: the wordmark (or the ☰'s
// glyph) starts where the page's cards do, and the last button's glyph (the
// search's magnifier, the account's avatar) ends where they end, its hit
// area running on past it into the bar's padding. At 390px and 360px, as a
// phone draws it (an overlay scrollbar that takes no room).
after(closeBrowser)

const entry = '../fixtures/v2-phone-bar-page.mjs'
const phone = (width) => ({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })

async function edges(page) {
  await page.waitForSelector('.ik-card')
  await page.evaluate(() => document.fonts.ready)
  return page.evaluate(() => {
    const box = (selector) => {
      const one = document.querySelector(selector)?.getBoundingClientRect()
      return one ? { left: one.left, right: one.right } : null
    }
    return {
      card: box('main .ik-card'),
      logo: box('.ik-app__home--bar .ik-logo'),
      burger: box('.ik-app__bar > .ik-app__burger:first-child > svg'),
      search: box('.ik-app__search-button > svg'),
      avatar: box('.ik-app__account-button > .ik-app-account__avatar'),
      bell: box('.ik-app__actions--bar .ik-notification-bell__glyph'),
      bellButton: (() => {
        const one = document.querySelector('.ik-app__actions--bar .ik-notification-bell__button')?.getBoundingClientRect()
        return one ? { width: one.width, height: one.height } : null
      })(),
      searchButton: (() => {
        const one = document.querySelector('.ik-app__search-button')?.getBoundingClientRect()
        return one ? { width: one.width, height: one.height } : null
      })(),
    }
  })
}

const near = (actual, expected, what) =>
  assert.ok(Math.abs(actual - expected) <= 1, `${what}: ${actual} against the cards' ${expected}`)

for (const width of [390, 360]) {
  test(`${width}px: the wordmark starts and the search's glyph ends where the cards do`, { skip }, async () => {
    const page = await openRoutedPage(entry, '/', phone(width))
    const at = await edges(page)
    near(at.logo.left, at.card.left, 'the wordmark\'s left edge')
    near(at.search.right, at.card.right, 'the magnifier\'s right edge')
    await page.close()
  })

  test(`${width}px: with no More the account's avatar ends where the cards do`, { skip }, async () => {
    const page = await openRoutedPage(entry, '/?more=0', phone(width))
    const at = await edges(page)
    assert.ok(at.avatar, 'the avatar is the bar\'s last button')
    near(at.logo.left, at.card.left, 'the wordmark\'s left edge')
    near(at.avatar.right, at.card.right, 'the avatar\'s right edge')
    await page.close()
  })

  test(`${width}px: with no tab bar the ☰'s glyph starts where the cards do`, { skip }, async () => {
    const page = await openRoutedPage(entry, '/?tabs=0', phone(width))
    const at = await edges(page)
    near(at.burger.left, at.card.left, 'the ☰\'s left edge')
    near(at.search.right, at.card.right, 'the magnifier\'s right edge')
    await page.close()
  })
}

for (const width of [390, 360]) {
  test(`${width}px: with a bell in #actions it is the bar's last button, as large as the others, its glyph ending where the cards do`, { skip }, async () => {
    const page = await openRoutedPage(entry, '/?bell=1', phone(width))
    const at = await edges(page)
    assert.ok(at.bell, 'the bell is in the bar')
    near(at.bell.right, at.card.right, 'the bell\'s right edge')
    assert.deepEqual(at.bellButton, at.searchButton, 'the bell\'s hit area is the search button\'s')
    await page.close()
  })
}

// The phone bar's search and the bell beside it are one kind of button:
// the same ghost icon button at rest (size, glyph, stroke, colour, corners),
// under the pointer (the same fill and colour) and with the keyboard's
// focus (the same ring). Before, the magnifier was the text's colour with
// no fill under the pointer and the bell a muted grey that filled.
async function look(page, selector) {
  return page.evaluate((selector) => {
    const button = document.querySelector(selector)
    const glyph = button.querySelector('svg')
    const css = getComputedStyle(button)
    const svg = getComputedStyle(glyph)
    const box = button.getBoundingClientRect()
    const g = glyph.getBoundingClientRect()
    return {
      width: box.width,
      height: box.height,
      radius: css.borderRadius,
      color: css.color,
      background: css.backgroundColor,
      glyph: [g.width, g.height],
      stroke: svg.strokeWidth,
      glyphColor: svg.color,
      outline: `${css.outlineStyle} ${css.outlineWidth} ${css.outlineColor} ${css.outlineOffset}`,
    }
  }, selector)
}

const SEARCH = '.ik-app__search-button'
const BELL = '.ik-app__actions--bar .ik-notification-bell__button'

test('390px: the search and the bell are the same icon button at rest, under the pointer and with the keyboard\'s focus', { skip }, async () => {
  const page = await openRoutedPage(entry, '/?bell=1', { ...phone(390), isMobile: false, hasTouch: false })
  await page.waitForSelector(BELL)
  await page.evaluate(() => document.fonts.ready)
  const rest = { search: await look(page, SEARCH), bell: await look(page, BELL) }
  assert.deepEqual(rest.bell, rest.search, 'at rest')

  await page.hover(SEARCH)
  const searchHover = await look(page, SEARCH)
  await page.hover(BELL)
  const bellHover = await look(page, BELL)
  assert.notEqual(searchHover.background, rest.search.background, 'the search fills under the pointer')
  assert.deepEqual(bellHover, searchHover, 'under the pointer')

  await page.mouse.move(0, 700)
  // The keyboard's focus: Tab from the wordmark reaches the search, then the bell.
  await page.focus('.ik-app__home--bar')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate((s) => document.activeElement === document.querySelector(s), SEARCH), true, 'Tab reaches the search')
  const searchFocus = await look(page, SEARCH)
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate((s) => document.activeElement === document.querySelector(s), BELL), true, 'then the bell')
  const bellFocus = await look(page, BELL)
  assert.match(searchFocus.outline, /^solid 2px/, 'the search shows a ring')
  assert.deepEqual(bellFocus, searchFocus, 'with the keyboard\'s focus')
  await page.close()
})

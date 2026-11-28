import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The desktop sidebar's home block (the wordmark) is 64px tall in every app,
// so Search and the nav under it start on the same whole pixel everywhere: at
// 125% (Windows) a block of 63.4px in two apps put their Search box and its
// label 1-2 device pixels off the others'. Its height is the kit's, not the
// wordmark's line box on whatever text the app's styles leave around it:
// the same for any prefix, brand colour, workspaces, and text size or line
// height on the shell; collapsed, the favicon's block is likewise one height.
after(closeBrowser)

const entry = '../fixtures/v2-app-home-page.mjs'
const apps = [
  ['thinginator', '?name=Thing&brand=1&ws=1'],
  ['dashinator', '?name=Dash&ws=1'],
  ['familyinator', '?name=Family&brand=1'],
  ['steaminator', '?name=Steam'],
  ['no search', '?name=Todo&brand=1&search=0'],
]
// Text an app's own stylesheet can leave on the shell's ancestors.
const surroundings = ['', '.ik-app { font-size: 13px }', '.ik-app { line-height: normal }', 'body { font-family: Arial; line-height: 1.625 }']

async function measure(query, css, deviceScaleFactor, collapsed) {
  const page = await openRoutedPage(entry, `/${query}`, { viewport: { width: 1280, height: 720 }, deviceScaleFactor })
  await page.waitForSelector('.ik-app__sidebar .ik-app__home')
  if (css) await page.addStyleTag({ content: css })
  if (collapsed) {
    await page.click('button[aria-label="Collapse sidebar"]')
    await page.waitForSelector('.ik-app--collapsed')
    await page.waitForTimeout(350)
  }
  await page.evaluate(() => document.fonts.ready)
  const at = await page.evaluate(() => {
    const home = document.querySelector('.ik-app__sidebar .ik-app__home').getBoundingClientRect()
    const logo = document.querySelector('.ik-app__sidebar .ik-app__home > *').getBoundingClientRect()
    const nav = document.querySelector('.ik-app__sidebar .ik-app__nav').getBoundingClientRect()
    return { home: home.height, logoTop: logo.top - home.top, nav: nav.top }
  })
  await page.close()
  return at
}

for (const deviceScaleFactor of [1.25, 1]) {
  for (const collapsed of [false, true]) {
    const state = collapsed ? 'collapsed' : 'expanded'
    test(`DPR ${deviceScaleFactor}, ${state}: the sidebar's home block is one whole-pixel height in every app`, { skip }, async () => {
      const seen = []
      for (const [app, query] of apps) {
        for (const css of surroundings) {
          seen.push({ case: `${app} ${css || '(kit styles)'}`, ...(await measure(query, css, deviceScaleFactor, collapsed)) })
        }
      }
      const expected = collapsed ? 72 : 64
      for (const one of seen) {
        assert.equal(one.home, expected, `${one.case}: home block ${one.home}px`)
        assert.equal(one.logoTop, 20, `${one.case}: the mark 20px from the block's top`)
      }
      const navTops = new Set(seen.filter(one => !one.case.startsWith('no search')).map(one => one.nav))
      assert.equal(navTops.size, 1, `under Search, the nav starts on one pixel: ${[...navTops]}`)
    })
  }
}

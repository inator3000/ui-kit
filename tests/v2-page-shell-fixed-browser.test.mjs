import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A page's content fades in (PageShell), and during and after the fade a
// fixed bar inside it (cookinator's phone Save bar) stands against the
// screen: the fade puts nothing on the content that would make it the
// bar's containing block.
after(closeBrowser)

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`during and after the page's fade, a fixed bar inside PageShell sits at the screen's top (motion: ${reducedMotion})`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-page-shell-fixed-page.mjs', { viewport: { width: 390, height: 844 }, reducedMotion })
    // During the fade too: held at its first frame.
    const during = await page.evaluate(() => {
      document.getAnimations().forEach((animation) => { animation.pause(); animation.currentTime = 0 })
      const top = document.getElementById('fixed-bar').getBoundingClientRect().top
      document.getAnimations().forEach(animation => animation.play())
      return top
    })
    assert.equal(during, 0, 'while the page fades in')
    await page.waitForTimeout(400)
    const top = await page.evaluate(() => document.getElementById('fixed-bar').getBoundingClientRect().top)
    assert.equal(top, 0)
    await page.evaluate(() => window.scrollTo(0, 200))
    assert.equal(await page.evaluate(() => document.getElementById('fixed-bar').getBoundingClientRect().top), 0, 'and stays there as the page scrolls')
    await page.close()
  })
}

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A destructive confirm names exactly what it removes, so a name that is one
// long unbroken word (a URL) must wrap, whole, rather than push the dialog
// sideways: no part of a confirm or a Modal scrolls sideways (the Modal
// wrapped already; the confirm did not), the × stays at
// the panel's top right and the buttons inside it.
after(closeBrowser)

const FIXTURE = '../fixtures/long-word-dialogs-page.mjs'

const measure = (page, panelSelector) => page.evaluate((selector) => {
  const panel = document.querySelector(selector)
  const box = panel.getBoundingClientRect()
  // Anything whose content runs past its own box: a box that scrolls, or text cut off or drawn past the panel's edge.
  // (The × is left out: its 40px tap target overhangs its 32px button on purpose.)
  const sideways = [panel, ...panel.querySelectorAll('*:not(.ik-modal__close, .ik-modal__close *)')].filter(element => element.scrollWidth > element.clientWidth + 1 && !(element instanceof SVGElement)).map(element => element.className)
  const close = panel.querySelector('.ik-modal__close').getBoundingClientRect()
  const buttons = [...panel.querySelectorAll('.ik-button')].map(button => button.getBoundingClientRect())
  return {
    sideways,
    panelScroll: panel.scrollWidth - panel.clientWidth,
    text: panel.textContent,
    closeInside: close.right <= box.right + 0.5 && close.top - box.top < 40,
    buttonsInside: buttons.every(button => button.left >= box.left - 0.5 && button.right <= box.right + 0.5),
  }
}, panelSelector)

for (const width of [390, 1280]) {
  test(`at ${width}px a confirm whose title is a 120-character unbroken word wraps it whole and never scrolls sideways`, { skip }, async () => {
    const page = await openPage(FIXTURE, { viewport: { width, height: 844 } })
    const word = await page.evaluate(() => window.WORD)
    await page.evaluate(() => { void window.ask() })
    await page.waitForSelector('.ik-confirm[open] .ik-confirm__panel')
    await page.waitForTimeout(300)
    const confirm = await measure(page, '.ik-confirm[open] .ik-confirm__panel')
    await page.close()

    assert.equal(word.length, 120)
    assert.ok(confirm.text.includes(`Remove ${word} from Office?`), 'the name is whole, not cut')
    assert.equal(confirm.panelScroll, 0, `the panel does not scroll sideways: ${JSON.stringify(confirm)}`)
    assert.deepEqual(confirm.sideways, [], 'nothing in it runs past its box')
    assert.ok(confirm.closeInside, 'the × stays at the top right')
    assert.ok(confirm.buttonsInside, 'the buttons stay inside')
  })

  test(`at ${width}px a Modal with the word in its title, subtitle and body never scrolls sideways`, { skip }, async () => {
    const page = await openPage(FIXTURE, { viewport: { width, height: 844 } })
    await page.evaluate(() => window.show())
    await page.waitForSelector('.ik-modal[open] .ik-modal__panel')
    await page.waitForTimeout(300)
    const modal = await measure(page, '.ik-modal[open] .ik-modal__panel')
    await page.close()

    assert.equal(modal.panelScroll, 0, `the panel does not scroll sideways: ${JSON.stringify(modal)}`)
    assert.deepEqual(modal.sideways, [], 'nothing in it runs past its box')
    assert.ok(modal.closeInside, 'the × stays at the top right')
  })
}

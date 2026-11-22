import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled } from './support/browser.mjs'

// A page whose description comes and goes (Maintenance: "₴2,454 spent" on
// History, nothing on Upcoming) asks the header to keep the line. With
// `reserveDescription` the header is as tall with no words as with one line
// of them, so the toolbar under it stays where it is, and a screen reader
// finds nothing to read on the blank line. Without it the header is as
// before: no line under the title when there are no words.
after(closeBrowser)

const measure = page => page.evaluate(() => {
  const header = document.querySelector('.ik-page-header')
  const line = header.querySelector('.ik-page-header__description')
  let spoken = null
  if (line) {
    const copy = line.cloneNode(true)
    for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
    spoken = copy.textContent
  }
  return {
    header: header.getBoundingClientRect().height,
    toolbar: document.querySelector('#toolbar').getBoundingClientRect().top,
    line: line ? line.getBoundingClientRect().height : null,
    spoken,
  }
})

for (const width of [1232, 342]) {
  test(`at ${width}px a reserved description line keeps the header's height with no words, and reads as nothing`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-page-header-reserve-page.mjs')
    await page.evaluate(width => window.show({ reserve: true, description: '₴2,454 spent', width }), width)
    await settled(page, 50)
    const words = await measure(page)
    assert.ok(words.line > 0, 'one line of words under the title')
    assert.equal(words.spoken, '₴2,454 spent')

    await page.evaluate(width => window.show({ reserve: true, description: '', width }), width)
    await settled(page, 50)
    const blank = await measure(page)
    assert.equal(blank.line, words.line, 'the blank line is as tall as the words\' line')
    assert.equal(blank.header, words.header, 'the header keeps its height')
    assert.equal(blank.toolbar, words.toolbar, 'the toolbar under it does not move')
    assert.equal(blank.spoken, '', 'nothing for a screen reader on the blank line')
    await page.close()
  })

  test(`at ${width}px without reserveDescription an empty description leaves no line under the title`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-page-header-reserve-page.mjs')
    await page.evaluate(width => window.show({ description: '', width }), width)
    await settled(page, 50)
    const bare = await measure(page)
    assert.equal(bare.line, null, 'no description line')
    assert.equal(bare.header, 28, 'the header is the title\'s line alone')

    await page.evaluate(width => window.show({ description: '₴2,454 spent', width }), width)
    await settled(page, 50)
    const words = await measure(page)
    assert.ok(words.header > bare.header, 'the words add their line')
    await page.close()
  })
}

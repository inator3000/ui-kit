import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A card's rows end half a step inside the card, so the last row's hover
// underlay never touches its edge. An `AutoLoadMore` after the rows with
// nothing to show (the last page is in) takes no room and changes nothing:
// the gap is the one a card of rows alone has. One that shows something
// (an error, Load more) is kept the same half step below the last row.
after(closeBrowser)

const gaps = page => page.evaluate(() => {
  const below = (rowId, edge) => Math.round(edge - document.getElementById(rowId).getBoundingClientRect().bottom)
  // The inside of the card's border: where a row's underlay would touch it.
  const card = id => {
    const element = document.getElementById(id)
    return element.getBoundingClientRect().bottom - parseFloat(getComputedStyle(element).borderBottomWidth)
  }
  return {
    plain: below('plain-two', card('plain')),
    idle: below('idle-two', card('idle')),
    then: below('then-two', document.getElementById('then-add').getBoundingClientRect().top),
    failed: below('failed-two', document.querySelector('#failed .ik-auto-load').getBoundingClientRect().top),
  }
})

test('rows over an idle AutoLoadMore end as far from the card\'s edge as rows alone; a shown one is kept half a step below them', { skip }, async () => {
  const page = await openPage('../fixtures/v2-card-rows-auto-load-page.mjs')
  const seen = await gaps(page)
  assert.ok(seen.plain > 0, `rows alone keep a gap at the card's end: ${seen.plain}`)
  assert.equal(seen.idle, seen.plain, 'an idle AutoLoadMore takes nothing away')
  assert.equal(seen.failed, seen.plain, 'a shown one is as far below the last row as the card\'s edge would be')
  assert.equal(seen.then, 0, 'a second list right after an idle one continues the first, as without it')
  await page.close()
})

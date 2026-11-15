import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A press shows on every Button look and tone (Misaka: "some have it, some
// don't"): held down, the button's fill or frame is not what it is under the
// pointer alone, and it sinks a little, unless motion is reduced; a round
// button and a round ActionMenu ⋮ are round, fill and focus ring included.
after(closeBrowser)

const IDS = ['primary-neutral', 'primary-danger', 'soft-neutral', 'soft-danger', 'quiet-neutral', 'quiet-danger']
const look = (page, id) => page.$eval(`#${id}`, (el) => {
  const s = getComputedStyle(el)
  return { background: s.backgroundColor, border: s.borderTopColor, color: s.color, transform: s.transform }
})

async function pressed(page, id) {
  const box = await (await page.$(`#${id}`)).boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(250)
  const hover = await look(page, id)
  await page.mouse.down()
  await page.waitForTimeout(250)
  const down = await look(page, id)
  await page.mouse.up()
  await page.mouse.move(0, 0)
  return { hover, down }
}

test('every look and tone shows a press beyond its hover, and sinks', { skip }, async () => {
  const page = await openPage('../fixtures/v2-button-press-page.mjs')
  for (const id of IDS) {
    const { hover, down } = await pressed(page, id)
    const { transform: _h, ...hoverFill } = hover
    const { transform, ...downFill } = down
    assert.notDeepEqual(downFill, hoverFill, `${id}: pressed looks as hovered`)
    assert.match(transform, /^matrix\(0\.97, 0, 0, 0\.97/, `${id}: does not sink`)
  }
  await page.close()
})

test('with reduced motion a press changes the fill but does not move', { skip }, async () => {
  const page = await openPage('../fixtures/v2-button-press-page.mjs', { reducedMotion: 'reduce' })
  for (const id of IDS) {
    const { hover, down } = await pressed(page, id)
    assert.equal(down.transform, 'none', `${id} moves`)
    assert.notEqual(`${down.background} ${down.border}`, `${hover.background} ${hover.border}`, `${id}: no press shown`)
  }
  await page.close()
})

test('shape="round" puts a Button of any size and an ActionMenu ⋮ on a full radius', { skip }, async () => {
  const page = await openPage('../fixtures/v2-button-press-page.mjs')
  const radius = sel => page.$eval(sel, el => getComputedStyle(el).borderTopLeftRadius)
  assert.equal(await radius('#round'), '999px')
  // The sizes with a radius of their own (8px) are round too.
  assert.equal(await radius('#round-large'), '999px')
  assert.equal(await radius('#round-toolbar'), '999px')
  assert.equal(await radius('#menu .ik-action-menu__trigger'), '999px')
  assert.equal(await radius('#quiet-neutral'), '7px', 'the default shape stays')
  await page.close()
})

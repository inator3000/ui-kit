import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// An avatar in one of the kit's icon places is drawn as itself: round for a
// person, a rounded square for a workspace. Settings → Account's Profile
// row showed the user's round avatar inside the icon tile's rounded-square
// frame (Misaka): the tile had been hidden under the rounded-square avatar
// people had before they became round. An ordinary icon keeps its tile.
after(closeBrowser)

let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-avatar-slot-page.mjs')
  await page.waitForSelector('button .ik-app-account__avatar > .ik-avatar')
  await page.waitForSelector('[data-place="card"] .ik-avatar')
})

// Whether the element draws anything around what it holds: a visible
// border or a background.
const frameOf = selector => page.evaluate((selector) => {
  const element = document.querySelector(selector)
  if (!element) throw new Error(`no ${selector}`)
  const style = getComputedStyle(element)
  const alpha = (color) => {
    const parts = color.match(/[\d.]+/g)?.map(Number) ?? []
    return color.startsWith('rgba') || color.includes('/') ? parts.at(-1) : (parts.length ? 1 : 0)
  }
  const sides = ['Top', 'Right', 'Bottom', 'Left']
  const border = sides.some(side => style[`border${side}Style`] !== 'none'
    && parseFloat(style[`border${side}Width`]) > 0
    && alpha(style[`border${side}Color`]) > 0)
  const background = alpha(style.backgroundColor) > 0 || style.backgroundImage !== 'none'
  return { border, background }
}, selector)

test('Settings → Account: the Profile row shows the avatar without the icon tile around it', { skip }, async () => {
  const slot = '[data-place="account-page"] .ik-settings-row__icon'
  assert.ok(await page.$(`${slot} > .ik-avatar.ik-avatar--circle`), 'the round avatar is in the icon place')
  assert.deepEqual(await frameOf(slot), { border: false, background: false })
})

test("a workspace's avatar in a settings row has no tile around it either", { skip }, async () => {
  assert.deepEqual(await frameOf('[data-place="workspace-row"] .ik-settings-row__icon'), { border: false, background: false })
})

test('a settings row with an ordinary icon keeps its tile', { skip }, async () => {
  assert.deepEqual(await frameOf('[data-place="icon-row"] .ik-settings-row__icon'), { border: true, background: true })
})

test("a row tile holding an avatar draws no tile; one holding '+' does", { skip }, async () => {
  assert.deepEqual(await frameOf('[data-place="avatar-tile"] .ik-row__tile'), { border: false, background: false })
  assert.deepEqual(await frameOf('[data-place="plus-tile"] .ik-row__tile'), { border: true, background: true })
})

test("the account card shows a round avatar wider than its 44px place whole, the copy its gap away", { skip }, async () => {
  const read = await page.evaluate(() => {
    const avatar = document.querySelector('[data-place="card"] .ik-avatar')
    // elementFromPoint sees only the viewport: the card sits below the
    // account page, so it is brought into view first.
    avatar.scrollIntoView({ block: 'center' })
    const box = avatar.getBoundingClientRect()
    const copy = document.querySelector('[data-place="card"] .ik-account__copy').getBoundingClientRect()
    const gap = parseFloat(getComputedStyle(document.querySelector('[data-place="card"] .ik-account__identity')).columnGap)
    // Just inside the circle's right edge, on its middle line: the avatar
    // is hit there unless something clips it.
    const at = document.elementFromPoint(box.right - 3, box.top + box.height / 2)
    return { width: Math.round(box.width), hit: Boolean(at && avatar.contains(at)), gap: Math.round(copy.left - box.right), expected: Math.round(gap) }
  })
  assert.equal(read.width, 56)
  assert.equal(read.hit, true, 'the circle is cut')
  assert.ok(read.expected > 0, `the identity has a gap: ${read.expected}`)
  assert.equal(read.gap, read.expected, `the copy stands ${read.gap}px from the avatar, the gap is ${read.expected}px`)
})

test("the account menu's trigger shows the user's picture without the initial's disc under it", { skip }, async () => {
  assert.ok(await page.$('button .ik-app-account__avatar > .ik-avatar.ik-avatar--circle'))
  assert.deepEqual(await frameOf('button .ik-app-account__avatar'), { border: false, background: false })
})

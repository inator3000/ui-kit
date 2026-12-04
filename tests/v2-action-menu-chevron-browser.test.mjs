import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2 ActionMenu `chevron` (2.62.0): a labelled trigger that opens a choice
// ("Session 12 ⌄", cheatinator's live radar) shows a chevron after its words
// instead of the ⋮ before them. In a row too narrow for its words they are
// cut with "…", the chevron stays inside the button, the button inside the
// row, and the whole label is its tooltip; the words stay its name.
after(closeBrowser)

const read = page => page.evaluate(() => Object.fromEntries(['wide', 'narrow', 'icon', 'plain'].map((id) => {
  const row = document.getElementById(id)
  const button = row.querySelector('.ik-action-menu__trigger')
  const r = el => el && el.getBoundingClientRect()
  const text = button.querySelector('.ik-action-menu__trigger-text')
  const chevron = button.querySelector('.ik-action-menu__trigger-chevron')
  const icon = button.querySelector('.ik-button__icon')
  return [id, {
    row: r(row), button: r(button), text: r(text), chevron: r(chevron), icon: r(icon),
    cut: text ? text.scrollWidth > text.clientWidth : null,
    ellipsis: text ? getComputedStyle(text).textOverflow : null,
    name: button.getAttribute('aria-label') ?? button.textContent.trim(),
  }]
})))

test('a chevron trigger has its words then a chevron, and no ⋮', { skip }, async () => {
  const page = await openPage('../fixtures/v2-action-menu-chevron-page.mjs')
  const r = await read(page)
  assert.equal(r.wide.icon, null, 'no ⋮ before the words')
  assert.ok(r.wide.chevron.left >= r.wide.text.right, 'the chevron after the words')
  assert.ok(r.wide.chevron.right <= r.wide.button.right, 'inside the button')
  assert.equal(r.wide.cut, false)
  assert.equal(r.wide.name, 'Session 12', 'the words name it')
  // Words that fit need no tooltip (cutTitle's contract).
  for (const id of ['wide', 'icon']) {
    await page.locator(`#${id} .ik-action-menu__trigger`).hover()
    assert.equal(await page.locator(`#${id} .ik-action-menu__trigger`).getAttribute('title'), null, `${id}: no tooltip when the words fit`)
  }
  assert.ok(r.plain.icon, 'a plain labelled menu keeps its ⋮')
  assert.ok(r.icon.icon && r.icon.icon.right <= r.icon.text.left, 'an #icon still stands before the words')
})

test('in a narrow row the words are cut with "…", the chevron stays, and the label is the tooltip', { skip }, async () => {
  const page = await openPage('../fixtures/v2-action-menu-chevron-page.mjs')
  const r = await read(page)
  assert.ok(r.narrow.button.right <= r.narrow.row.right + 0.5, `the button inside its row: ${r.narrow.button.right} vs ${r.narrow.row.right}`)
  assert.equal(r.narrow.cut, true, 'the words are cut')
  assert.equal(r.narrow.ellipsis, 'ellipsis')
  assert.ok(r.narrow.chevron.width >= 12 && r.narrow.chevron.right <= r.narrow.button.right, 'the chevron whole, inside the button')
  await page.locator('#narrow .ik-action-menu__trigger').hover()
  assert.equal(await page.locator('#narrow .ik-action-menu__trigger').getAttribute('title'), 'Tracker · Misaka the very long player name')
})

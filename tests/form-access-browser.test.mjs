import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// What a screen reader is told of the kit's fields and rows, in the browser's
// own accessibility tree.
let page
let cdp
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/form-access-page.mjs')
  cdp = await page.context().newCDPSession(page)
  await page.waitForSelector('.ik-settings-users [data-row-id="u2"]')
})
after(closeBrowser)

/** The accessibility node of the element `selector` finds. */
async function node(selector) {
  const { root } = await cdp.send('DOM.getDocument')
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
  const [own] = nodes
  return {
    name: own.name?.value,
    description: own.description?.value,
    ...Object.fromEntries((own.properties ?? []).map(one => [one.name, one.value.value])),
  }
}

test('a number field names no limit it does not have', { skip }, async () => {
  assert.equal(await page.getAttribute('#open-ended', 'aria-valuemax'), null)
  assert.equal(await page.getAttribute('#open-ended', 'aria-valuemin'), '1')
  assert.deepEqual([await page.getAttribute('#bounded', 'aria-valuemin'), await page.getAttribute('#bounded', 'aria-valuemax')], ['1', '5'])
})

test('a date field is named by its caption alone, and described by its error', { skip }, async () => {
  assert.equal((await node('#date')).name.replace(/\s+/g, ' ').trim(), 'Bought on optional')
  await page.evaluate(() => { window.state.error = 'Not in the future' })
  await page.waitForSelector('.ik-field__error')
  const { description, invalid } = await node('#date')
  assert.deepEqual([description, invalid], ['Not in the future', 'true'])
  await page.evaluate(() => { window.state.error = '' })
})

test('a row of a settings table says that it opens, in a way a table row may', { skip }, async () => {
  const row = '.ik-settings-users [data-row-id="u2"]'
  assert.equal(await page.getAttribute(row, 'aria-expanded'), null)
  assert.equal((await node(row)).description, 'Press Enter for details')
  await page.focus(row)
  await page.keyboard.press('Enter')
  assert.equal((await node(row)).description, 'Details shown')
  await page.keyboard.press('Enter')
})

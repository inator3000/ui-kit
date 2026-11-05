import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// What a screen reader is handed when focus lands on a select: read from
// Chromium's accessibility tree, the same nodes assistive technology gets.
let page
let cdp
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/select-page.mjs')
  cdp = await page.context().newCDPSession(page)
})
after(closeBrowser)

/** Role, name, value and open state of the focused element. */
async function announced() {
  const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.activeElement' })
  const { nodes: [node] } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
  const state = Object.fromEntries((node.properties ?? []).map(property => [property.name, property.value.value]))
  return { role: node.role?.value, name: node.name?.value, value: node.value?.value, expanded: state.expanded }
}

/** Tab from the top of the page to the first stop inside `scope`. */
async function tabInto(scope) {
  await page.evaluate(() => document.activeElement?.blur())
  for (let presses = 0; presses < 6; presses += 1) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(selector => Boolean(document.activeElement?.closest(selector)), scope)) return
  }
  assert.fail(`Tab never reached ${scope}`)
}

for (const [kind, scope] of [['FormSelect', '#kit'], ['an NSelect with v-focus-label', '#naive']]) {
  test(`${kind} is announced as a named combobox with its value, closed and open`, { skip }, async () => {
    await page.evaluate(() => window.show({}))
    await tabInto(scope)
    assert.deepEqual(await announced(), { role: 'combobox', name: 'Currency', value: 'US dollar', expanded: false })

    await page.keyboard.press('Enter')
    assert.deepEqual(await announced(), { role: 'combobox', name: 'Currency', value: 'US dollar', expanded: true })

    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    assert.deepEqual(await announced(), { role: 'combobox', name: 'Currency', value: 'Euro', expanded: false })
  })

  test(`${kind}, filterable: the combobox, then its named filter field once it opens`, { skip }, async () => {
    await page.evaluate(() => window.show({ filterable: true }))
    await tabInto(scope)
    assert.deepEqual(await announced(), { role: 'combobox', name: 'Currency', value: 'US dollar', expanded: false })

    await page.keyboard.press('Enter')
    const field = await announced()
    assert.deepEqual({ role: field.role, name: field.name }, { role: 'textbox', name: 'Currency' })
    await page.keyboard.press('Escape')
  })
}

// What application browser tests do with a labelled select.
test('getByLabel finds a plain FormSelect as one element, which opens and shows the choice', { skip }, async () => {
  await page.evaluate(() => window.show({}))
  const select = page.locator('#kit').getByLabel('Currency', { exact: true })
  assert.equal(await select.count(), 1)

  assert.match(await select.textContent(), /US dollar/)
  await select.click()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')

  assert.match(await select.textContent(), /Euro/)
  assert.equal(await page.locator('#kit').getByRole('combobox', { name: 'Currency' }).count(), 1)
})

test('a filterable FormSelect is one combobox by role, and its filter field once open', { skip }, async () => {
  await page.evaluate(() => window.show({ filterable: true }))
  const kit = page.locator('#kit')
  assert.equal(await kit.getByRole('combobox', { name: 'Currency' }).count(), 1)
  assert.equal(await kit.getByRole('textbox', { name: 'Currency' }).count(), 0, 'closed: the filter field is not announced')

  await kit.getByRole('combobox', { name: 'Currency' }).click()

  assert.equal(await kit.getByRole('textbox', { name: 'Currency' }).count(), 1)
  await page.keyboard.press('Escape')
})

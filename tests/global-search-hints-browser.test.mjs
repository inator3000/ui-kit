import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The global search with a source that suggests (`suggest`), one that answers
// the empty text (`empty`) and pages kept to their scope while the field is
// empty (`navSearchSource` `empty: 'scope'`, `words`): the empty field opens
// on saved searches with the language's chips and no pages, a page is still
// found by name, suggestions go into the field without opening anything, a
// typed word is never taken away by one, and a query with operators still
// asks every source.
let page
before(async () => {
  if (skip) return
  page = await openRoutedPage('../fixtures/global-search-hints-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const dialog = () => page.locator('dialog.ik-gsearch[open]')
const field = () => page.locator('.ik-gsearch__input')
const headings = () => page.locator('.ik-gsearch__heading > span:first-child').allTextContents()
const groupTitles = (label) => page.locator('.ik-gsearch__group').filter({ has: page.locator('.ik-gsearch__heading', { hasText: label }) })
  .locator('.ik-gsearch__row .ik-gsearch__title').allTextContents()
const caret = () => page.evaluate(() => document.querySelector('.ik-gsearch__input').selectionStart)
const focusedInField = () => page.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input'))

async function open() {
  await page.locator('body').click({ position: { x: 900, y: 600 } })
  await page.keyboard.press('/')
  await dialog().waitFor()
  await page.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
}
async function settled(text) {
  await page.waitForFunction(t => document.querySelector('.ik-gsearch__input')?.value === t
    && document.querySelector('.ik-gsearch__results')?.getAttribute('aria-busy') === 'false', text)
  await page.waitForTimeout(60)
}

beforeEach(async () => {
  if (skip) return
  await page.evaluate(() => { window.calls.length = 0; window.savedCalls.length = 0; localStorage.clear() })
  if (await dialog().count()) {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('dialog.ik-gsearch[open]'))
  }
  await page.evaluate(() => { location.hash = '#/start' })
})

test('the empty field in All shows the saved searches and the chips, no pages; the Pages scope lists them', { skip }, async () => {
  await open()
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__heading'))
  assert.deepEqual(await headings(), ['Saved searches'])
  assert.deepEqual(await page.locator('.ik-gsearch__hint').allTextContents(), ['class:', 'tag:', 'status:'])
  assert.deepEqual(await page.evaluate(() => window.calls), [], 'the empty text asks the remote search nothing')

  await page.locator('.ik-gsearch__scope', { hasText: 'Pages' }).click()
  await page.waitForFunction(() => [...document.querySelectorAll('.ik-gsearch__heading')].some(one => one.textContent.includes('Pages')))
  assert.deepEqual(await groupTitles('Pages'), ['Dashboard', 'Things', 'Lists', 'Settings'])
  assert.equal(await page.locator('.ik-gsearch__hint').count(), 0, 'the Things language has nothing to say about pages')
})

test('a page is found by its name', { skip }, async () => {
  await open()
  await page.keyboard.type('set')
  await settled('set')
  assert.deepEqual(await groupTitles('Pages'), ['Settings'])
})

test('a key prefix suggests the key; Tab takes it into the field and opens nothing', { skip }, async () => {
  await open()
  await page.keyboard.type('cla')
  await settled('cla')
  assert.equal((await headings())[0], 'Suggestions')
  assert.deepEqual(await groupTitles('Suggestions'), ['class:'])
  await page.keyboard.press('Tab')
  assert.equal(await field().inputValue(), 'class:')
  assert.equal(await caret(), 6)
  assert.ok(await focusedInField(), 'the focus stays in the field')
  assert.equal(await dialog().count(), 1)
  assert.equal(await page.evaluate(() => window.route()), '/start')
})

test('after class: its values are suggested; the arrows choose one and Enter puts it in the field', { skip }, async () => {
  await open()
  await page.keyboard.type('hulk class:')
  await settled('hulk class:')
  assert.deepEqual(await groupTitles('Suggestions'), ['server', 'disk', 'network_switch'])
  // A result (hulk) is there: nothing chosen yet, Enter would open it, not a value.
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'hulk')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'disk')
  await page.keyboard.press('Enter')
  assert.equal(await field().inputValue(), 'hulk class:disk ')
  assert.equal(await caret(), 'hulk class:disk '.length)
  assert.ok(await focusedInField())
  assert.equal(await dialog().count(), 1, 'taking a value opens nothing')
  assert.equal(await page.evaluate(() => window.route()), '/start')
})

test('a value completes the word at the caret, the rest of the text kept', { skip }, async () => {
  await open()
  await page.keyboard.type('class:se hulk')
  for (let i = 0; i < ' hulk'.length; i += 1) await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__row--hint'))
  assert.deepEqual(await groupTitles('Suggestions'), ['server'])
  await page.keyboard.press('Tab')
  assert.equal(await field().inputValue(), 'class:server  hulk')
  assert.equal(await caret(), 'class:server '.length)
})

test('a chip goes into the field and its values follow', { skip }, async () => {
  await open()
  await page.locator('.ik-gsearch__hint', { hasText: 'class:' }).click()
  assert.equal(await field().inputValue(), 'class:')
  assert.ok(await focusedInField())
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__row--hint'))
  assert.deepEqual(await groupTitles('Suggestions'), ['server', 'disk', 'network_switch'])
  assert.equal(await page.locator('.ik-gsearch__hint').count(), 0, 'the chips are for the empty field')
})

test('a typed word keeps Enter: it opens the first result, not the key it begins', { skip }, async () => {
  await open()
  await page.keyboard.type('st')
  await settled('st')
  assert.deepEqual(await groupTitles('Suggestions'), ['status:'])
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !document.querySelector('dialog.ik-gsearch[open]'))
  assert.equal(await page.evaluate(() => window.route()), '/things/stand')
})

test('a query with operators in All still asks every source; the pages match its free words', { skip }, async () => {
  await open()
  await page.keyboard.type('class:server list')
  await settled('class:server list')
  assert.deepEqual(await page.evaluate(() => window.calls.map(one => one.text)), ['class:server list'], 'the remote search gets the whole text')
  assert.deepEqual(await groupTitles('Pages'), ['Lists'])
  await page.keyboard.press('Escape')
  await page.keyboard.type('class:server')
  await settled('class:server')
  assert.ok(!(await headings()).includes('Pages'), 'no free words: no page')
})

test("while suggestions show, a group with nothing but a notice is left out; without them its notice shows", { skip }, async () => {
  await open()
  await page.keyboard.type('class:')
  await settled('class:')
  assert.deepEqual(await headings(), ['Suggestions'])
  assert.equal(await page.locator('.ik-gsearch__note').count(), 0)
  await page.keyboard.press('Escape')
  await page.keyboard.type('zz:')
  await settled('zz:')
  assert.deepEqual(await headings(), ['Things'])
  assert.equal(await page.locator('.ik-gsearch__note').first().textContent(), 'Read as plain text')
})

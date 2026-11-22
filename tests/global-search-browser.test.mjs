import assert from './support/assert.mjs'
import test, { after, before, beforeEach } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// The shell's global search (AppScaffold `search`, GlobalSearch): "/" and
// Ctrl K open it, the results come back grouped in the sources' order, the
// keyboard moves and opens without leaving the field, an older answer never
// replaces a newer one, and recents stay in their workspace.
let page
before(async () => {
  if (skip) return
  page = await openRoutedPage('../fixtures/global-search-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const dialog = () => page.locator('dialog.ik-gsearch[open]')
const field = () => page.locator('.ik-gsearch__input')
const titles = () => page.locator('.ik-gsearch__row').evaluateAll(rows => rows.map(row => row.querySelector('.ik-gsearch__title')?.textContent.trim()))
const headings = () => page.locator('.ik-gsearch__heading > span:first-child').allTextContents()

async function closed() {
  await page.waitForFunction(() => !document.querySelector('dialog.ik-gsearch[open]'))
}
async function openWithSlash() {
  await page.locator('body').click({ position: { x: 900, y: 600 } })
  await page.keyboard.press('/')
  await dialog().waitFor()
  await page.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
}
async function settled(text) {
  await page.waitForFunction(t => document.querySelector('.ik-gsearch__input')?.value === t
    && document.querySelector('.ik-gsearch__results')?.getAttribute('aria-busy') === 'false', text)
}

beforeEach(async () => {
  if (skip) return
  await page.evaluate(() => {
    window.calls.length = 0
    window.delays = {}
    window.refuse = false
    localStorage.clear()
  })
  if (await dialog().count()) {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await closed()
  }
})

test('"/" opens it with the focus in its field; typed into a page field it is a slash', { skip }, async () => {
  await page.locator('#page-field').fill('')
  await page.locator('#page-field').click()
  await page.keyboard.type('a/b')
  assert.equal(await page.locator('#page-field').inputValue(), 'a/b')
  assert.equal(await dialog().count(), 0)

  await openWithSlash()
  assert.equal(await field().inputValue(), '', 'the slash that opened it is not typed in')
  assert.equal(await field().getAttribute('role'), 'combobox')
})

test('Ctrl K opens it from inside a page field, and a second Ctrl K closes it', { skip }, async () => {
  await page.locator('#page-field').click()
  await page.keyboard.press('Control+k')
  await dialog().waitFor()
  await page.keyboard.press('Control+k')
  await closed()
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'page-field', 'focus is back where it was')
})

test('"/" and Ctrl K do nothing while another dialog is open', { skip }, async () => {
  await page.locator('#open-modal').click()
  await page.locator('dialog.ik-modal[open]').waitFor()
  await page.locator('.ik-modal__panel').click({ position: { x: 10, y: 10 } })
  await page.keyboard.press('/')
  await page.keyboard.press('Control+k')
  await page.waitForTimeout(250)
  assert.equal(await dialog().count(), 0)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('dialog.ik-modal[open]'))
})

test('typing sends one request for the last text; groups keep the sources order', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('ssd', { delay: 30 })
  await settled('ssd')
  const calls = await page.evaluate(() => window.calls.map(call => call.text))
  assert.deepEqual(calls, ['ssd'], 'typed within the debounce: one request')
  assert.deepEqual(await headings(), ['Things', 'Lists'])
  assert.deepEqual(await titles(), ['SSD 1TB', 'Spare SSD', 'SSD upgrades'])
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'SSD 1TB', 'the first row is active')
  assert.equal(await page.locator('mark').first().textContent(), 'SSD', 'the match is marked')
})

test('the arrows move without leaving the field, wrap, and Enter opens the row', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('ssd')
  await settled('ssd')
  await page.keyboard.press('ArrowDown')
  const active = await field().getAttribute('aria-activedescendant')
  assert.equal(await page.locator(`[id="${active}"] .ik-gsearch__title`).textContent(), 'Spare SSD')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'SSD upgrades', 'up from the first wraps to the last')
  assert.ok(await page.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input')))
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/lists/l1')
})

test('PageDown jumps to the next group', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('ssd')
  await settled('ssd')
  await page.keyboard.press('PageDown')
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'SSD upgrades')
})

test('a lone exact title leads as the top hit, and Enter opens it', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('rack')
  await settled('rack')
  assert.equal((await headings())[0], 'Top hit')
  assert.deepEqual((await titles()).slice(0, 2), ['Rack', 'Rack 2'], 'the top hit is not repeated in its group')
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/things/t3')
})

test('an older answer that comes late never replaces the newer one', { skip }, async () => {
  await page.evaluate(() => { window.delays = { s: 400 } })
  await openWithSlash()
  await page.keyboard.type('s')
  await page.waitForFunction(() => window.calls.length === 1)
  await page.keyboard.type('pare')
  await settled('spare')
  await page.waitForTimeout(500)
  assert.deepEqual(await titles(), ['Spare SSD'])
  assert.deepEqual(await page.evaluate(() => window.calls.map(call => [call.text, call.aborted])), [['s', true], ['spare', false]])
})

test('Escape clears the text first, then closes', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('ssd')
  await page.keyboard.press('Escape')
  // Past the leave transition: a close would be over by now.
  await page.waitForTimeout(400)
  assert.equal(await field().inputValue(), '')
  assert.ok(await page.evaluate(() => document.querySelector('dialog.ik-gsearch')?.classList.contains('ik-gsearch--open')), 'still open')
  assert.ok(await page.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input')))
  await page.keyboard.press('Escape')
  await closed()
})

test('"lists: " scopes the search to that provider; an unknown key stays text', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('lists: ssd')
  await settled('lists: ssd')
  assert.deepEqual(await page.evaluate(() => window.calls.at(-1)), { text: 'ssd', scope: 'lists', aborted: false })
  assert.deepEqual(await headings(), ['Lists'])
  await field().fill('class:server')
  await settled('class:server')
  assert.deepEqual(await page.evaluate(() => window.calls.at(-1)), { text: 'class:server', scope: null, aborted: false })
})

test('the pages answer without a request, also when the server refuses', { skip }, async () => {
  await page.evaluate(() => { window.refuse = true })
  await openWithSlash()
  await page.keyboard.type('thi')
  await settled('thi')
  assert.match(await page.locator('.ik-gsearch__note--warn').first().textContent(), /Try again in 7 s/)
  assert.deepEqual(await titles(), ['Things'])
})

test('a pick is a recent of its workspace only, and signing out forgets it', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('spare')
  await settled('spare')
  await page.keyboard.press('Enter')
  await closed()

  await openWithSlash()
  assert.equal((await headings())[0], 'Recent')
  assert.equal((await titles())[0], 'Spare SSD')
  await page.keyboard.press('Escape')
  await closed()

  await page.evaluate(() => window.workspace('w2'))
  await openWithSlash()
  assert.ok(!(await headings()).includes('Recent'), "another workspace's recents are not shown")
  await page.keyboard.press('Escape')
  await closed()
  await page.evaluate(() => window.workspace('w1'))

  await page.evaluate(() => window.signOut())
  await page.waitForFunction(() => !document.querySelector('.ik-app__search'))
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('inator:search:recent:'))), [])
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage, settled, until } from './support/browser.mjs'

// The browser's Back with a form open took the page away and the text with
// it, while Escape, the × and a click outside asked "Discard changes?". Back
// is the open dialog's now: a changed form asks, a clean one closes, and the
// page and its history stay as they were. `history.back()` here is the
// browser's button: the application's own way back is `router.back()`.
after(closeBrowser)

const entry = '../fixtures/dialog-back-page.mjs'

const back = page => page.evaluate(() => { history.back() })
const forward = page => page.evaluate(() => { history.forward() })
/**
 * Answers the question that is up. It takes an answer once it is in (220 ms
 * after it opens, `DIALOG_TRANSITION_MS`), so the page's own later timer is
 * waited for: a loaded machine runs both late, but in order.
 */
async function answer(page, name) {
  await page.waitForSelector('dialog.ik-confirm--open')
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))
  await page.locator('dialog.ik-confirm--open').getByRole('button', { name, exact: true }).click()
}
const read = page => page.evaluate(() => ({
  route: window.state.route,
  path: location.pathname + location.search,
  position: history.state.position,
  dialogs: [...document.querySelectorAll('dialog[open]')].map(one => (
    one.querySelector('.ik-modal__title, .ik-confirm__title')?.textContent.trim() ?? 'sheet'
  )),
}))
/** The page once it is `expected` and at rest. */
async function becomes(page, expected, message) {
  await until(page, ({ dialogs }) => {
    const open = [...document.querySelectorAll('dialog[open]')].map(one => one.querySelector('.ik-modal__title, .ik-confirm__title')?.textContent.trim() ?? 'sheet')
    return JSON.stringify(open.toSorted()) === JSON.stringify([...dialogs].toSorted())
  }, true, { arg: expected, timeout: 4000 })
  await settled(page, 350)
  const now = await read(page)
  assert.deepEqual({ ...now, dialogs: now.dialogs.toSorted() }, { ...expected, dialogs: expected.dialogs.toSorted() }, message)
}

/** The list, then the item over it: Back has a page of the application to go to. */
async function openItem(t, { options, path = '/list', setup } = {}) {
  const page = await openRoutedPage(entry, path, options)
  t.after(() => page.close())
  await page.waitForSelector('#list')
  if (setup) await page.evaluate(setup)
  await page.click('#to-item')
  await page.waitForSelector('#item')
  await settled(page, 100)
  return page
}
// about:blank is the first entry (0), the list the second.
const ITEM = { route: '/items/1', path: '/items/1', position: 2 }

for (const [name, options] of [['desktop', {}], ['phone', { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }]]) {
  test(`${name}: Back on a changed form asks, and staying keeps the text`, { skip }, async (t) => {
    const page = await openItem(t, { options })
    await page.click('#open')
    await page.fill('#text', 'typed by hand')
    await back(page)
    await becomes(page, { ...ITEM, dialogs: ['Edit item', 'Discard changes?'] }, 'asks over the form')
    await answer(page, 'Keep editing')
    await becomes(page, { ...ITEM, dialogs: ['Edit item'] }, 'stays')
    assert.equal(await page.inputValue('#text'), 'typed by hand')

    // Discarded: the form goes, the page stays, and Back is the page's again.
    await back(page)
    await answer(page, 'Discard')
    await becomes(page, { ...ITEM, dialogs: [] }, 'closes the form only')
    await back(page)
    await becomes(page, { route: '/list', path: '/list', position: 1, dialogs: [] }, 'the next Back leaves')
  })

  test(`${name}: Back on an unchanged form closes it and leaves the page`, { skip }, async (t) => {
    const page = await openItem(t, { options })
    await page.click('#open')
    await settled(page, 300)
    await back(page)
    await becomes(page, { ...ITEM, dialogs: [] })
    assert.deepEqual(await page.evaluate(() => window.log), ['item in'], 'the page was not mounted again')
    assert.equal(await page.title(), 'Item - Testinator')
    await back(page)
    await becomes(page, { route: '/list', path: '/list', position: 1, dialogs: [] })
    await forward(page)
    await becomes(page, { ...ITEM, dialogs: [] }, 'no entry of the dialog is in between')
    assert.equal(await page.evaluate(() => history.length), 3, 'about:blank, the list, the item')
  })
}

test('nested dialogs close one at a time, the top one first', { skip }, async (t) => {
  const page = await openItem(t)
  await page.click('#open')
  await page.fill('#text', 'outer')
  await page.click('#open-inner')
  await settled(page, 300)
  await back(page)
  await becomes(page, { ...ITEM, dialogs: ['Edit item'] }, 'the clean inner one closes')
  await page.click('#open-inner')
  await page.fill('#inner-text', 'inner')
  await back(page)
  await becomes(page, { ...ITEM, dialogs: ['Edit item', 'Pick one', 'Discard changes?'] })
  // Back on the question is its Cancel.
  await back(page)
  await becomes(page, { ...ITEM, dialogs: ['Edit item', 'Pick one'] })
  assert.equal(await page.inputValue('#inner-text'), 'inner')
  assert.equal(await page.inputValue('#text'), 'outer')
})

test('two quick presses leave the page and its history where they were', { skip }, async (t) => {
  const page = await openItem(t)
  await page.click('#tab')
  await settled(page, 100)
  await page.click('#open')
  await page.fill('#text', 'typed')
  for (const gap of [0, 5, 40]) {
    await page.evaluate(gap => { history.back(); setTimeout(() => history.back(), gap) }, gap)
    await settled(page, 1200)
    const now = await read(page)
    assert.deepEqual({ route: now.route, path: now.path, position: now.position }, { route: '/items/1?tab=files', path: '/items/1?tab=files', position: 3 }, `${gap} ms apart`)
    assert.ok(now.dialogs.includes('Edit item'))
    assert.equal(await page.inputValue('#text'), 'typed')
    if (now.dialogs.includes('Discard changes?')) await answer(page, 'Keep editing')
    await settled(page, 300)
  }
})

test('a question over the page is cancelled, a menu sheet closed', { skip }, async (t) => {
  const page = await openItem(t, { options: { viewport: { width: 390, height: 780 } } })
  await page.click('#delete')
  await settled(page, 400)
  await back(page)
  await becomes(page, { ...ITEM, dialogs: [] })
  assert.deepEqual(await page.evaluate(() => window.log), ['item in', 'kept'])
  await page.getByRole('button', { name: 'Actions' }).click()
  await page.waitForSelector('dialog[open]')
  await settled(page, 300)
  await back(page)
  await becomes(page, { ...ITEM, dialogs: [] })
})

test('a page that changes its own query', { skip }, async (t) => {
  const page = await openItem(t)
  // Before: another tab of the page, then the form. Back closes the form, not the tab.
  await page.click('#tab')
  await settled(page, 100)
  await page.click('#open')
  await settled(page, 300)
  await back(page)
  const files = { route: '/items/1?tab=files', path: '/items/1?tab=files', position: 3 }
  await becomes(page, { ...files, dialogs: [] })

  // While it is open: a replaced query is the same entry, a pushed step is Back's.
  await page.click('#open')
  await page.fill('#text', 'typed')
  await page.click('#replace')
  await page.click('#step')
  await until(page, () => location.search, '?step=2')
  await back(page)
  const draft = { route: '/items/1?draft=1', path: '/items/1?draft=1', position: 3 }
  await becomes(page, { ...draft, dialogs: ['Edit item'] }, 'back to the first step')
  assert.equal(await page.inputValue('#text'), 'typed')
  await back(page)
  await becomes(page, { ...draft, dialogs: ['Edit item', 'Discard changes?'] })
})

test('a dialog at an address of its own goes with its entry', { skip }, async (t) => {
  const page = await openItem(t)
  await page.click('#open-query')
  await settled(page, 300)
  await back(page)
  await becomes(page, { ...ITEM, dialogs: [] }, 'clean: back to the page without it')
  await forward(page)
  const edit = { route: '/items/1?edit=1', path: '/items/1?edit=1', position: 3 }
  await becomes(page, { ...edit, dialogs: ['Edit at an address'] })
  await page.fill('#edit-text', 'typed')
  await back(page)
  await becomes(page, { ...edit, dialogs: ['Edit at an address', 'Discard changes?'] })
  await answer(page, 'Discard')
  await becomes(page, { ...ITEM, dialogs: [] }, 'its entry is left, not doubled')
  await back(page)
  await becomes(page, { route: '/list', path: '/list', position: 1, dialogs: [] })
})

test('a dialog that opens before its own entry is pushed asks too, once, and goes with the entry', { skip }, async (t) => {
  const page = await openItem(t)
  const two = { route: '/items/1?two=1', path: '/items/1?two=1', position: 3 }
  const openBoth = async () => {
    await page.click('#open-then-query')
    await until(page, () => window.state.route, two.route)
    await settled(page, 100)
  }
  await openBoth()
  await page.fill('#text', 'typed')
  await back(page)
  await becomes(page, { ...two, dialogs: ['Edit item', 'Discard changes?'] })
  await answer(page, 'Keep editing')
  await becomes(page, { ...two, dialogs: ['Edit item'] })
  assert.equal(await page.inputValue('#text'), 'typed')
  await back(page)
  await answer(page, 'Discard')
  await becomes(page, { ...ITEM, dialogs: [] }, 'closed with its entry, not asked again')

  await openBoth()
  await back(page)
  await becomes(page, { ...ITEM, dialogs: [] }, 'clean: closed with its entry')
})

test('while it saves, and with no way to close it, the dialog stays', { skip }, async (t) => {
  const page = await openItem(t)
  await page.click('#open')
  await settled(page, 300)
  await page.evaluate(() => { window.state.busy = true })
  await back(page)
  await becomes(page, { ...ITEM, dialogs: ['Edit item'] })
  await page.evaluate(() => { window.state.busy = false; window.state.locked = true })
  await back(page)
  await becomes(page, { ...ITEM, dialogs: ['Edit item'] })
})

test('the application going back itself is not asked', { skip }, async (t) => {
  const page = await openItem(t)
  await page.click('#open')
  await page.fill('#text', 'saved just now')
  await page.click('#save-back')
  await becomes(page, { route: '/list', path: '/list', position: 1, dialogs: [] })
})

test('a guarded page does not ask for its own changes when Back closes a dialog', { skip }, async (t) => {
  const page = await openItem(t, { setup: () => { window.state.guardPage = true } })
  await page.click('#open')
  await settled(page, 300)
  await back(page)
  await becomes(page, { ...ITEM, dialogs: [] })
  await back(page)
  // The router holds the address at the list until the page's question is answered.
  await becomes(page, { route: '/items/1', path: '/list', position: 1, dialogs: ['Discard changes?'] }, 'without a dialog the page asks')
  await answer(page, 'Keep editing')
  await becomes(page, { ...ITEM, dialogs: [] })
})

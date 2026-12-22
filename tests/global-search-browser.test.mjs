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
    window.dirty = false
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

test('on a list\'s page with a search of its own, "/" opens the global search, not the page\'s; that one is a click or ↑ away', { skip }, async () => {
  await page.evaluate(() => window.go('/list'))
  await page.locator('#list-search').waitFor()
  await openWithSlash()
  assert.equal(await page.locator('#list-search').inputValue(), '', 'nothing typed into the page\'s search')
  // The slash key on a Ukrainian or Russian layout (it types ".") opens the same one.
  await page.keyboard.press('Escape')
  await closed()
  const dot = await page.evaluate(() => {
    document.activeElement?.blur()
    const event = new KeyboardEvent('keydown', { key: '.', code: 'Slash', bubbles: true, cancelable: true })
    document.body.dispatchEvent(event)
    return document.activeElement?.id || ''
  })
  assert.notEqual(dot, 'list-search', 'the slash key typing "." does not go to the page\'s search')
  await dialog().waitFor()
  await page.keyboard.press('Escape')
  await closed()
  // The page's search: ↑ from the list's first item, or a click.
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowUp')
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'list-search', '↑ from the first item')
  await page.evaluate(() => window.go('/'))
  await page.locator('#page-field').waitFor()
})

test('Ctrl K opens it from inside a page field, and a second Ctrl K closes it', { skip }, async () => {
  await page.locator('#page-field').click()
  await page.keyboard.press('Control+k')
  await dialog().waitFor()
  await page.keyboard.press('Control+k')
  await closed()
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'page-field', 'focus is back where it was')
})

// A keydown as a layout other than the US one sends it: the key's place in `code`, what it types in `key`.
const press = (selector, init) => page.evaluate(([where, options]) => {
  const target = where ? document.querySelector(where) : document.body
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...options }))
}, [selector, init])

test('on a Ukrainian or Russian layout the "/" key (typing ".") opens it; in a page field it does not', { skip }, async () => {
  await page.locator('#page-field').click()
  await press('#page-field', { key: '.', code: 'Slash' })
  await page.waitForTimeout(150)
  assert.equal(await dialog().count(), 0, 'in a field it is that field\'s')
  await page.locator('body').click({ position: { x: 900, y: 600 } })
  await press(null, { key: '.', code: 'Slash' })
  await dialog().waitFor()
  await page.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
})

test('Ctrl K opens it on a Cyrillic layout too (K types "л")', { skip }, async () => {
  await page.locator('body').click({ position: { x: 900, y: 600 } })
  await press(null, { key: 'л', code: 'KeyK', ctrlKey: true })
  await dialog().waitFor()
})

test('the shortcut by key and place, as the shell reads a keydown', { skip }, async () => {
  const read = (init, where, mac = false) => page.evaluate(([options, selector, onMac]) => {
    const target = selector ? document.querySelector(selector) : document.body
    let kind
    target.addEventListener('keydown', event => { kind = window.searchShortcut(event, false, onMac) }, { once: true })
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...options }))
    return kind
  }, [init, where, mac])
  assert.equal(await read({ key: '/', code: 'Slash' }), 'slash')
  assert.equal(await read({ key: '.', code: 'Slash' }), 'slash', 'Ukrainian, Russian')
  assert.equal(await read({ key: ',', code: 'Slash', shiftKey: true }), null, 'that key shifted is a comma, not the search')
  assert.equal(await read({ key: '.', code: 'Slash' }, '#page-field'), null, 'in a field')
  assert.equal(await read({ key: '.', code: 'Slash', isComposing: true }), null, 'while an IME composes')
  assert.equal(await read({ key: '.', code: 'Slash', altKey: true }), null)
  assert.equal(await read({ key: '.', code: 'Period' }), null, 'a full stop is no slash')
  assert.equal(await read({ key: '-', code: 'Slash' }), null, 'German: that key types "-", which stays text')
  assert.equal(await read({ key: '!', code: 'Slash' }), null, 'AZERTY: "!"')
  assert.equal(await read({ key: 's', code: 'KeyK', ctrlKey: true }), null, 'Bépo: Ctrl S there stays the page\'s')
  assert.equal(await read({ key: 'e', code: 'KeyK', ctrlKey: true }), null, 'Colemak: K\'s place types e')
  assert.equal(await read({ key: 'k', code: 'KeyV', ctrlKey: true }), 'mod-k', 'Dvorak: Ctrl K by the letter')
  assert.equal(await read({ key: 'k', code: 'KeyK', ctrlKey: true }), 'mod-k')
  assert.equal(await read({ key: 'л', code: 'KeyK', ctrlKey: true }), 'mod-k', 'Cyrillic K')
  assert.equal(await read({ key: 'k', code: 'KeyK', ctrlKey: true, shiftKey: true }), null)
  assert.equal(await read({ key: 'k', code: 'KeyK', ctrlKey: true }, '#page-field'), 'mod-k', 'Ctrl K opens it from a field')
  assert.equal(await read({ key: 'k', code: 'KeyK', ctrlKey: true }, '#page-field', true), null, 'on a Mac Ctrl K in a field deletes to the line end')
  assert.equal(await read({ key: 'k', code: 'KeyK', metaKey: true }, '#page-field', true), 'mod-k', 'on a Mac ⌘ K opens it from a field')
  assert.equal(await read({ key: 'k', code: 'KeyK', ctrlKey: true }, null, true), 'mod-k', 'on a Mac Ctrl K outside a field still opens it')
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

// The keys come 30ms apart on the page's clock, held still between them: a
// loaded machine that delivers a key late (past the 120ms debounce) does
// not stretch the gap the search sees. On a page of its own: an installed
// clock stays for the page's life, and the tests after this one keep the
// browser's.
test('typing sends one request for the last text; groups keep the sources order', { skip }, async () => {
  const shared = page
  page = await openRoutedPage('../fixtures/global-search-page.mjs')
  try {
    await page.evaluate(() => window.ready)
    await page.clock.install()
    await openWithSlash()
    await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000)
    for (const key of 'ssd') {
      await page.keyboard.press(key)
      await page.clock.runFor(30)
    }
    assert.deepEqual(await page.evaluate(() => window.calls.map(call => call.text)), [], 'nothing asked while typing')
    await page.clock.runFor(300)
    await page.clock.resume()
    await settled('ssd')
    const calls = await page.evaluate(() => window.calls.map(call => call.text))
    assert.deepEqual(calls, ['ssd'], 'typed within the debounce: one request')
    assert.deepEqual(await headings(), ['Things', 'Lists'])
    assert.deepEqual(await titles(), ['SSD 1TB', 'Spare SSD', 'SSD upgrades'])
    assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'SSD 1TB', 'the first row is active')
    assert.equal(await page.locator('mark').first().textContent(), 'SSD', 'the match is marked')
  } finally {
    await page.close()
    page = shared
  }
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

test('Enter before the answer for the text has come opens a row of that answer, not the last one', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('rack')
  await settled('rack')
  await page.evaluate(() => { window.delays = { 'rack 2': 300 } })
  await page.keyboard.type(' 2')
  // The rows of "rack" are still on screen, but none of them can be picked.
  assert.ok(await page.locator('.ik-gsearch__row[aria-disabled="true"]').count() > 0)
  assert.equal(await page.locator('.ik-gsearch__row--active').count(), 0, 'no top hit or active row from the old answer')
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/things/t4', 'Rack 2, the top hit for "rack 2"')
  assert.deepEqual(await page.evaluate(() => window.calls.map(call => call.text)), ['rack', 'rack 2'])
})

test('while the answer loads no row shows as chosen: Enter opens the answer\'s first row, an arrowed-to row at once', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('s')
  await settled('s')
  await page.evaluate(() => { window.delays = { ss: 400 } })
  await page.keyboard.type('s')
  // Only the pages answer "ss" yet (Classes); the rest is the answer for "s".
  assert.equal(await page.locator('.ik-gsearch__row--active').count(), 0)
  assert.equal(await field().getAttribute('aria-activedescendant'), null)
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/things/t1', 'SSD 1TB, the first row of the answer for "ss"')

  await openWithSlash()
  await page.keyboard.type('s')
  await settled('s')
  await page.keyboard.type('s')
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'Classes')
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/classes', 'the row moved to, without waiting')
})

test('a row moved to while the answer loads stays chosen when it lands, and a move cancels a waiting Enter', { skip }, async () => {
  const marked = () => page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent()
  await page.evaluate(() => { window.delays = { ss: 400 } })
  await openWithSlash()
  await page.keyboard.type('s')
  await settled('s')
  await page.keyboard.type('s')
  await page.keyboard.press('ArrowDown')
  await settled('ss')
  assert.equal(await marked(), 'Classes', 'the answer pushed it down; the mark followed')
  // Closed and opened again: nothing answered is kept, "ss" is asked again.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await closed()

  await openWithSlash()
  await page.keyboard.type('s')
  await settled('s')
  await page.keyboard.type('s')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await settled('ss')
  await page.waitForTimeout(200)
  assert.equal(await dialog().count(), 1, 'the move cancelled the waiting Enter')
  assert.equal(await marked(), 'Classes')
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/classes')
})

test('a top hit moved to while the answer loads stays chosen when the answer demotes it', { skip }, async () => {
  await page.evaluate(() => { window.delays = { classes: 400 } })
  await openWithSlash()
  await page.keyboard.type('classe')
  await settled('classe')
  await page.keyboard.type('s')
  await page.keyboard.press('ArrowDown')
  // The pages answer "classes" at once: the page leads as the lone exact title.
  assert.equal((await headings())[0], 'Top hit')
  await settled('classes')
  assert.ok(!(await headings()).includes('Top hit'), 'the Thing named Classes makes two exact titles')
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/classes', 'the page chosen, not the Thing')
})

test('with nothing marked, the first Down marks the first row and Up the last', { skip }, async () => {
  await page.evaluate(() => { window.delays = { s: 600 } })
  await openWithSlash()
  await page.keyboard.type('s')
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'Dashboard')
  await field().fill('')
  await page.evaluate(() => { window.delays = { s: 600 } })
  await page.keyboard.type('s')
  await page.keyboard.press('ArrowUp')
  assert.equal(await page.locator('.ik-gsearch__row--active .ik-gsearch__title').textContent(), 'Classes')
})

test('a hit or a recent that a browser would read as another origin is never opened', { skip }, async () => {
  await page.evaluate(() => {
    window.opened.length = 0
    localStorage.setItem('inator:search:recent:fixture:w1', JSON.stringify([
      { id: 'e1', title: 'Evil recent', url: '/\\\\evil.example/r' },
      { id: 't2', title: 'Spare SSD', url: '/things/t2' },
    ]))
  })
  const before = await page.evaluate(() => window.route())
  await openWithSlash()
  assert.deepEqual((await titles()).slice(0, 1), ['Spare SSD'], 'the off-app recent is dropped')
  await page.keyboard.type('evil')
  await settled('evil')
  assert.deepEqual((await titles()).slice(0, 2), ['Evil backslash', 'Evil tab'])
  await page.keyboard.press('Control+Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Control+Enter')
  await page.keyboard.press('Enter')
  assert.deepEqual(await page.evaluate(() => window.opened), [])
  assert.equal(await dialog().count(), 1, 'Enter on them does nothing')
  assert.equal(await page.evaluate(() => window.route()), before)
})

test('a scope of another source asks the server nothing', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('pages: thi')
  await settled('pages: thi')
  assert.deepEqual(await headings(), ['Pages'])
  assert.deepEqual(await page.evaluate(() => window.calls), [])
})

test('the field takes at most what the server reads (200 characters)', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.insertText('x'.repeat(250))
  assert.equal((await field().inputValue()).length, 200)
  await settled('x'.repeat(200))
  assert.equal(await page.locator('.ik-gsearch__note--warn').count(), 0)
})

test('titles are matched the same in every locale, ß as ss', { skip }, async () => {
  assert.equal(await page.evaluate(() => window.titleScore('strasse', 'Straße')), 1)
  assert.equal(await page.evaluate(() => window.titleScore('i', 'I')), 1)
})

test('on a phone, closing the search gives the focus back to the magnifier', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 800 })
  try {
    await page.locator('.ik-app__search-button').click()
    await dialog().waitFor()
    await page.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
    await page.locator('.ik-gsearch__cancel').click()
    await closed()
    await page.waitForFunction(() => document.activeElement?.classList.contains('ik-app__search-button'))
    await page.keyboard.press('/')
    await dialog().waitFor()
  } finally {
    if (await dialog().count()) {
      await page.keyboard.press('Escape')
      await closed()
    }
    await page.setViewportSize({ width: 1280, height: 720 })
  }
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

// A pick opens another page, and the focus is not given back to what had it
// as the search opened. The sidebar's Search, once it had the focus (a
// click, then Escape gives it back), kept it from page to page: every "/"
// and Enter after that put it back on Search, ringed, as the keyboard had
// opened the search.
test('a pick opens its page with the focus on no control, also when the sidebar\'s Search had it', { skip }, async () => {
  await page.locator('.ik-app__search').click()
  await dialog().waitFor()
  await page.keyboard.press('Escape')
  await closed()
  assert.ok(await page.evaluate(() => document.activeElement?.classList.contains('ik-app__search')), 'Escape gives the focus back to Search')

  await page.keyboard.press('/')
  await dialog().waitFor()
  await page.keyboard.type('rack')
  await settled('rack')
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(await page.evaluate(() => window.route()), '/things/t3')
  assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'the focus is on no control')
  assert.equal(await page.evaluate(() => document.querySelectorAll(':focus-visible').length), 0, 'nothing is ringed')
})

// The page left behind asks first: its question opens as the search
// closes, and the search's close takes nothing from it.
test('a pick from a page with unsaved changes leaves the focus in its "Discard changes?"', { skip }, async () => {
  await page.evaluate(() => window.go('/'))
  await page.evaluate(() => { window.dirty = true })
  const asking = () => page.evaluate(() => !!document.querySelector('dialog.ik-confirm[open]'))
  try {
    await openWithSlash()
    await page.keyboard.type('rack')
    await settled('rack')
    await page.keyboard.press('Enter')
    await closed()
    await page.locator('dialog.ik-confirm[open]').waitFor()
    // Past the search's leave transition, which is when it closes.
    await page.waitForTimeout(400)
    assert.equal(await page.evaluate(() => !!document.activeElement?.closest('dialog.ik-confirm[open]')), true, 'the focus is in the question')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('dialog.ik-confirm[open]'))
    assert.equal(await page.evaluate(() => window.route()), '/', 'kept editing: still on the page')
  } finally {
    if (await asking()) {
      await page.locator('dialog.ik-confirm[open]').press('Escape')
      await page.waitForFunction(() => !document.querySelector('dialog.ik-confirm[open]'))
    }
  }
})

test('on a phone, a pick leaves the magnifier without the focus too', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 800 })
  try {
    await page.locator('.ik-app__search-button').click()
    await dialog().waitFor()
    await page.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
    await page.keyboard.type('rack')
    await settled('rack')
    await page.keyboard.press('Enter')
    await closed()
    assert.equal(await page.evaluate(() => window.route()), '/things/t3')
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'the focus is on no control')
  } finally {
    await page.setViewportSize({ width: 1280, height: 720 })
  }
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

test('without a suggesting or painting source: a plain input, no chips, no suggestions, the empty field lists the pages', { skip }, async () => {
  await openWithSlash()
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__heading'))
  assert.deepEqual(await headings(), ['Pages'])
  assert.equal(await page.locator('.ik-gsearch__hints').count(), 0)
  await page.keyboard.type('cla')
  await settled('cla')
  assert.ok(!(await headings()).includes('Suggestions'))
  assert.equal(await page.locator('.ik-gsearch__row--hint').count(), 0)
  assert.equal(await page.locator('[data-testid="gsearch-paint"]').count(), 0, 'no painted copy')
  assert.notEqual(await field().evaluate(el => getComputedStyle(el).color), 'rgba(0, 0, 0, 0)', 'the input shows its own text')
})

const checkedScope = () => page.locator('.ik-gsearch__scope[aria-checked="true"]').textContent()
const inField = () => page.evaluate(() => {
  const one = document.activeElement
  return one?.classList.contains('ik-gsearch__input') ? [one.value, one.selectionStart, one.selectionEnd] : one?.textContent ?? null
})

test('with nothing found the results are no empty listbox: the field says it is closed and the words are a status', { skip }, async () => {
  const list = () => page.evaluate(() => ({
    listboxes: [...document.querySelectorAll('.ik-gsearch [role="listbox"]')].map(one => one.querySelectorAll('[role="option"]').length > 0),
    expanded: document.querySelector('.ik-gsearch__input').getAttribute('aria-expanded'),
    said: document.querySelector('.ik-gsearch__empty[role="status"]')?.textContent.trim() ?? null,
  }))
  await openWithSlash()
  await field().fill('zzzz')
  await settled('zzzz')
  assert.deepEqual(await list(), { listboxes: [], expanded: 'false', said: 'Nothing found for “zzzz”.' })
  await field().fill('ssd')
  await settled('ssd')
  assert.deepEqual(await list(), { listboxes: [true], expanded: 'true', said: null })
})

test('with no completions Tab in the field takes the next scope and Shift+Tab the one before, both wrapping; the focus and caret stay in the field', { skip }, async () => {
  await openWithSlash()
  await page.keyboard.type('ssd')
  await settled('ssd')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await checkedScope(), 'All')
  const seen = []
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    seen.push(await checkedScope())
    assert.deepEqual(await inField(), ['ssd', 2, 2], `after ${seen.length} presses the focus and the caret are where they were`)
  }
  assert.deepEqual(seen, ['Things', 'Lists', 'Pages', 'All', 'Pages', 'Lists'])
  // The search asks within the scope Tab took.
  await page.waitForFunction(() => window.calls.at(-1)?.scope === 'lists' && window.calls.at(-1)?.text === 'ssd')
})

test('the scope chips still answer a click and the arrows while one has the focus', { skip }, async () => {
  await openWithSlash()
  await page.locator('.ik-gsearch__scope', { hasText: 'Lists' }).click()
  assert.equal(await checkedScope(), 'Lists')
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input')), true, 'a click gives the field the focus back')
  await page.locator('.ik-gsearch__scope[aria-checked="true"]').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await checkedScope(), 'Pages')
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Pages', 'the arrow moves the focus with the choice')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await checkedScope(), 'Lists')
})

test('on a phone Tab leaves the field, as before, and the scope stays', { skip }, async () => {
  await page.setViewportSize({ width: 390, height: 800 })
  try {
    await page.locator('.ik-app__search-button').click()
    await dialog().waitFor()
    await page.waitForFunction(() => document.activeElement?.classList.contains('ik-gsearch__input'))
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('ik-gsearch__input')), false, 'Tab goes on from the field')
    assert.equal(await checkedScope(), 'All', 'the scope is not changed')
  } finally {
    if (await dialog().count()) {
      await page.keyboard.press('Escape')
      await closed()
    }
    await page.setViewportSize({ width: 1280, height: 720 })
  }
})


test('while a search loads the results area keeps its height: never 0, the empty field\'s pages or "Nothing found"', { skip }, async () => {
  const height = () => page.locator('.ik-gsearch__results').evaluate(el => el.getBoundingClientRect().height)
  const loading = () => page.waitForFunction(() => document.querySelector('.ik-gsearch__results')?.getAttribute('aria-busy') === 'true')
  await openWithSlash()
  await page.waitForFunction(() => document.querySelector('.ik-gsearch__heading'))
  const pages = await height()
  // The pages answer "zq" at once with nothing; the server takes its time.
  await page.evaluate(() => { window.delays = { z: 600, zq: 600 } })
  await page.keyboard.type('zq')
  await loading()
  const whileLoading = await height()
  assert.ok(whileLoading >= pages - 1, `loading ${whileLoading}px, the pages were ${pages}px`)
  await settled('zq')
  const nothing = await height()
  assert.ok(nothing > 40, `"Nothing found" is ${nothing}px`)

  await page.evaluate(() => { window.delays = { zqx: 600 } })
  await page.keyboard.type('x')
  await loading()
  assert.ok((await height()) >= nothing - 1, 'loading after "Nothing found" keeps its height')
  await settled('zqx')
})

test('a 200-character text without spaces scrolls nothing sideways; "Nothing found" wraps to at most 2 lines', { skip }, async () => {
  await openWithSlash()
  const long = 'q'.repeat(200)
  await field().fill(long)
  await settled(long)
  const sizes = await page.evaluate(() => {
    const wide = [...document.querySelectorAll('dialog.ik-gsearch[open] *')]
      .filter(el => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && /auto|scroll/.test(getComputedStyle(el).overflowX))
      .map(el => el.className)
    const empty = document.querySelector('.ik-gsearch__empty')
    const line = parseFloat(getComputedStyle(empty).lineHeight) || parseFloat(getComputedStyle(empty).fontSize) * 1.2
    return { wide, lines: empty.getBoundingClientRect().height / line, panel: document.querySelector('.ik-gsearch__panel').scrollWidth - document.querySelector('.ik-gsearch__panel').clientWidth }
  })
  assert.deepEqual(sizes.wide, [], 'no element of the dialog scrolls sideways')
  assert.ok(sizes.panel <= 1, `the panel is ${sizes.panel}px too wide`)
  assert.ok(sizes.lines <= 2.05, `"Nothing found" takes ${sizes.lines.toFixed(2)} lines`)
  assert.match(await page.locator('.ik-gsearch__empty').textContent(), /^Nothing found for “q+”\.$/)
})

// steaminator: with more results than the panel holds, the panel's
// column shrank every row in it, the scope chips' too, and their row (a
// scroller) cut the chips at its border. Read from the pixels: each chip's
// top and bottom border lines are drawn inside its row.
for (const viewport of [{ width: 1280, height: 420 }, { width: 390, height: 520 }]) test(`the scope chips stay whole when the results overflow the panel at ${viewport.width}px`, { skip }, async () => {
  const before = page.viewportSize()
  await page.setViewportSize(viewport)
  try {
    if (viewport.width < 500) {
      await page.locator('.ik-app__search-button').click()
      await dialog().waitFor()
    } else {
      await page.locator('body').click({ position: { x: 900, y: 300 } })
      await page.keyboard.press('/')
      await dialog().waitFor()
    }
    await page.keyboard.type('s')
    await settled('s')
    const sizes = await page.evaluate(() => {
      const results = document.querySelector('.ik-gsearch__results')
      const row = document.querySelector('.ik-gsearch__scopes')
      const box = row.getBoundingClientRect()
      const chips = [...row.querySelectorAll('.ik-gsearch__scope')].map(chip => chip.getBoundingClientRect())
      return {
        overflowing: results.scrollHeight > results.clientHeight,
        cut: row.scrollHeight - row.clientHeight,
        outside: chips.filter(chip => chip.top < box.top || chip.bottom > box.top + row.clientHeight).length,
        chip: chips[1] && { x: chips[1].x, y: chips[1].y, width: chips[1].width, height: chips[1].height },
      }
    })
    assert.ok(sizes.overflowing, 'the results overflow the panel (else this proves nothing)')
    assert.equal(sizes.cut, 0, 'the chips row is as tall as its chips')
    assert.equal(sizes.outside, 0, 'no chip reaches past its row')
    // The chip's 1px border, top and bottom: lit pixels on its first and last line.
    const { chip } = sizes
    const png = await page.screenshot({ clip: { x: chip.x, y: chip.y, width: chip.width, height: chip.height } })
    const lit = await page.evaluate(async src => {
      const img = await new Promise(resolve => { const one = new Image(); one.onload = () => resolve(one); one.src = `data:image/png;base64,${src}` })
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
      const g = canvas.getContext('2d')
      g.drawImage(img, 0, 0)
      const line = y => {
        const data = g.getImageData(0, y, img.width, 1).data
        const at = x => data[x * 4] + data[x * 4 + 1] + data[x * 4 + 2]
        const ground = Math.min(at(0), at(img.width - 1))
        let count = 0
        for (let x = Math.round(img.width * 0.3); x < Math.round(img.width * 0.7); x++) if (at(x) > ground + 24) count++
        return count / Math.round(img.width * 0.4)
      }
      return { top: line(0), bottom: line(img.height - 1) }
    }, png.toString('base64'))
    assert.ok(lit.top > 0.8 && lit.bottom > 0.8, `the chip's border lines are drawn (top ${lit.top.toFixed(2)}, bottom ${lit.bottom.toFixed(2)})`)
  } finally {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await closed()
    await page.setViewportSize(before)
  }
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

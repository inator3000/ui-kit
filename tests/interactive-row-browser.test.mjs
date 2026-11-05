import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// An InteractiveRow with `to` is a link in a real browser: a plain click opens
// the route in the application, a Ctrl click (Cmd on a Mac, see
// interactive-row.test.mjs) or a middle click opens a new
// tab and leaves the application where it was (familyinator's relatives and
// people lists, where a profile should open beside the tree). The row's
// actions stay outside the link. And the leading avatar or icon sits on the
// row's vertical centre (familyinator's relatives: the portraits sat above it).
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/interactive-row-page.mjs')
})
after(closeBrowser)

async function reset() {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.evaluate(async () => {
    window.location.hash = '#/'
    await new Promise(resolve => setTimeout(resolve, 50))
    window.state.activations = []
  })
}

const state = () => page.evaluate(() => ({ ...window.state, activations: [...window.state.activations] }))

/** The pages a click opened beside this one, after it settles. */
async function opened(click) {
  const pages = []
  const listener = (next) => { pages.push(next) }
  page.context().on('page', listener)
  await click()
  await page.waitForTimeout(400)
  page.context().off('page', listener)
  const urls = pages.map(next => next.url())
  await Promise.all(pages.map(next => next.close()))
  // A page behind another tab gets no animation frames, which clicks wait for.
  await page.bringToFront()
  return urls
}

test('the leading portrait and icon sit on the centre of the row content', { skip }, async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 })
    const rows = await page.evaluate(() => ['portrait', 'icon', 'link', 'link-actions', 'static'].map((id) => {
      const row = document.getElementById(id)
      const middle = element => { const box = element.getBoundingClientRect(); return box.top + box.height / 2 }
      return {
        id,
        lead: middle(row.querySelector('.inator-interactive-row__leading').firstElementChild),
        content: middle(row.querySelector('.inator-interactive-row__content')),
      }
    }))
    for (const row of rows) {
      assert.ok(Math.abs(row.lead - row.content) <= 0.5, `${row.id} at ${width}: leading centre ${row.lead}, content centre ${row.content}`)
    }
  }
})

test('a row with to is one link with one name, and its actions are outside it', { skip }, async () => {
  const link = await page.evaluate(() => {
    const row = document.getElementById('link-actions')
    const anchors = row.querySelectorAll('a')
    const anchor = anchors[0]
    return {
      anchors: anchors.length,
      href: anchor.getAttribute('href'),
      label: anchor.getAttribute('aria-label'),
      nested: anchor.querySelectorAll('a, button, input, [tabindex]').length,
      actionInside: anchor.contains(document.getElementById('edit')),
      actionInRow: row.contains(document.getElementById('edit')),
    }
  })
  assert.equal(link.anchors, 1)
  assert.equal(link.href, '#/person/taras')
  assert.equal(link.label, 'Taras Kovalenko, 1948–2001')
  assert.equal(link.nested, 0, 'nothing interactive inside the link')
  assert.equal(link.actionInRow, true)
  assert.equal(link.actionInside, false, 'the edit action is not part of the link')

  const role = await page.getByRole('link', { name: 'Taras Kovalenko, 1948–2001' }).count()
  assert.equal(role, 1, 'a screen reader finds the link by its name')
})

test('a plain click on a row with to opens the route in the application', { skip }, async () => {
  await reset()
  const tabs = await opened(() => page.click('#link .inator-interactive-row__content'))
  const after = await state()
  assert.deepEqual(tabs, [], 'no new tab')
  assert.equal(after.route, '/person/olena')
  assert.deepEqual(after.activations, ['link'])
})

for (const [kind, options] of [
  ['a Ctrl click', { modifiers: ['Control'] }],
  ['a middle click', { button: 'middle' }],
]) {
  test(`${kind} on a row with to opens a new tab and leaves the application alone`, { skip }, async () => {
    await reset()
    const tabs = await opened(() => page.click('#link .inator-interactive-row__content', options))
    const after = await state()
    assert.equal(tabs.length, 1, 'one new tab')
    assert.match(tabs[0], /#\/person\/olena$/)
    assert.equal(after.route, '/')
    assert.deepEqual(after.activations, [], 'the row does not activate')
  })
}

test('a disabled row with to cannot be followed', { skip }, async () => {
  await reset()
  const link = await page.evaluate(() => {
    const anchor = document.querySelector('#link-disabled a')
    return { href: anchor.getAttribute('href'), role: anchor.getAttribute('role'), disabled: anchor.getAttribute('aria-disabled') }
  })
  assert.deepEqual(link, { href: null, role: 'link', disabled: 'true' })
  const tabs = await opened(() => page.click('#link-disabled .inator-interactive-row__content', { modifiers: ['Control'] }))
  await page.click('#link-disabled .inator-interactive-row__content')
  const after = await state()
  assert.deepEqual(tabs, [])
  assert.equal(after.route, '/')
  assert.deepEqual(after.activations, [])
})

test('the action beside a link row is its own button', { skip }, async () => {
  await reset()
  await page.hover('#link-actions')
  await page.click('#edit')
  const after = await state()
  assert.equal(after.route, '/', 'the action does not follow the link')
})

test('a row without to stays a button that activates', { skip }, async () => {
  await reset()
  await page.click('#plain .inator-interactive-row__content')
  const after = await state()
  assert.equal(await page.locator('#plain a').count(), 0)
  assert.equal(await page.locator('#plain button').count(), 1)
  assert.deepEqual(after.activations, ['plain'])
  assert.equal(after.route, '/')
})

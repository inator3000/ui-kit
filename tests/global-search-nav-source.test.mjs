// navSearchSource on the empty field (Misaka, steaminator 2026-11-27): the
// search dialog opening on every page of the menu buried the recents and
// cluttered it. By default All lists no page until there is text; the
// Pages scope still lists them all, and a typed name still finds one.
// `empty: 'all'` keeps the old list for an application that asks for it.
import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

const { navSearchSource } = await loadModule('/src/v2/globalSearch.ts')
const { menuItem } = await loadModule('/src/v2/shell/nav.ts')
after(closeDom)

const nav = [menuItem('Dashboard', '/'), menuItem('Accounts', '/accounts'), menuItem('Settings', '/settings')]
const titles = groups => groups.flatMap(group => group.hits.map(hit => hit.title))
const ask = (source, text, scope = null) => source.search(text, { scope, signal: new AbortController().signal })

test('by default the empty field lists no page in All, every page in its own scope', async () => {
  const source = navSearchSource(nav)
  assert.deepEqual(titles(await ask(source, '')), [])
  assert.deepEqual(titles(await ask(source, '', 'pages')), ['Dashboard', 'Accounts', 'Settings'])
})

test('by default a typed name still finds its page in All', async () => {
  assert.deepEqual(titles(await ask(navSearchSource(nav), 'acc')), ['Accounts'])
})

test("empty: 'all' lists every page on the empty field in All, as it asks", async () => {
  assert.deepEqual(titles(await ask(navSearchSource(nav, { empty: 'all' }), '')), ['Dashboard', 'Accounts', 'Settings'])
})

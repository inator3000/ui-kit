// createApiSearchSource names its search box (`client`): backend-kit's
// `GET /search` cancels the box's older search still running, and leaves a
// second tab's (another box) alone. One id per source, the same on every
// request, within the route's 1..64 of A-Za-z0-9_-.
//
// navSearchSource on the empty field (Misaka, steaminator 2026-11-27): the
// search dialog opening on every page of the menu buried the recents and
// cluttered it. By default All lists no page until there is text; the
// Pages scope still lists them all, and a typed name still finds one.
// `empty: 'all'` keeps the old list for an application that asks for it.
import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

const { createApiSearchSource, navSearchSource } = await loadModule('/src/v2/globalSearch.ts')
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

test('an API source sends one search-box id on all its requests, another source its own', async () => {
  const seen = []
  const request = async (path, { query }) => { seen.push(query); return { groups: [] } }
  const scopes = [{ key: 'things', label: 'Things' }]
  const one = createApiSearchSource({ request, scopes })
  const two = createApiSearchSource({ request, scopes })
  const signal = new AbortController().signal
  await one.search('ra', { scope: null, signal })
  await one.search('rack', { scope: 'things', signal })
  await two.search('rack', { scope: null, signal })
  const [first, second, other] = seen.map(query => query.client)
  assert.match(first, /^[A-Za-z0-9_-]{1,64}$/)
  assert.equal(second, first)
  assert.notEqual(other, first)
})

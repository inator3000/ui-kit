// A phone's tab bar holds five slots (AppScaffold `phoneTabs`): which nav
// entries are tabs and which wait in More's sheet. Settings and Sign out are
// `bottomNav` and never reach this split.
import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

const { menuDivider, menuGroup, menuItem, phoneTabs } = await loadModule('/dist/v2.js')
after(closeDom)

const keys = entries => entries.map(entry => entry.key)

test('five routes or fewer are all tabs, with no More', () => {
  const nav = ['/', '/things', '/lists', '/maintenance', '/classes'].map(key => menuItem(key, key))
  const split = phoneTabs(nav)
  assert.deepEqual(keys(split.tabs), keys(nav))
  assert.equal(split.more, false)
  assert.deepEqual(split.overflow, [])
})

test('more routes than slots: the marked ones, at most four, then More with the rest in order', () => {
  const nav = [
    menuItem('Dashboard', '/', null, { phoneTab: true }),
    menuItem('Tree', '/tree', null, { phoneTab: true }),
    menuItem('Timeline', '/timeline'),
    menuItem('People', '/people', null, { phoneTab: true }),
    menuItem('Places', '/places'),
    menuItem('Map', '/map'),
    menuItem('Photos', '/photos', null, { phoneTab: true }),
    menuItem('Sources', '/sources', null, { phoneTab: true }),
  ]
  const split = phoneTabs(nav)
  assert.deepEqual(keys(split.tabs), ['/', '/tree', '/people', '/photos'])
  assert.equal(split.more, true)
  assert.deepEqual(keys(split.overflow), ['/timeline', '/places', '/map', '/sources'])
})

test('nothing marked: the first four are tabs', () => {
  const nav = ['/a', '/b', '/c', '/d', '/e', '/f'].map(key => menuItem(key, key))
  assert.deepEqual(keys(phoneTabs(nav).tabs), ['/a', '/b', '/c', '/d'])
})

test('a centre action takes a slot: four routes still fit, five need More', () => {
  const four = ['/a', '/b', '/c', '/d'].map(key => menuItem(key, key))
  assert.equal(phoneTabs(four, { action: true }).more, false)
  const five = [...four, menuItem('/e', '/e')]
  const split = phoneTabs(five, { action: true })
  assert.equal(split.more, true)
  assert.equal(split.tabs.length, 3)
})

test('`always` keeps More even when every route fits', () => {
  const nav = ['/a', '/b', '/c'].map(key => menuItem(key, key))
  const split = phoneTabs(nav, { more: 'always' })
  assert.equal(split.more, true)
  assert.deepEqual(keys(split.tabs), ['/a', '/b', '/c'])
  assert.deepEqual(split.overflow, [])
})

test('a group never takes a slot, and dividers left at an edge are dropped', () => {
  const nav = [
    menuItem('Dashboard', '/'),
    menuDivider(),
    menuGroup('Farm', 'farm', null, [menuItem('Servers', '/farm/servers')]),
    menuItem('Logs', '/logs'),
  ]
  const split = phoneTabs(nav)
  assert.equal(split.more, true)
  assert.deepEqual(keys(split.tabs), ['/', '/logs'])
  assert.deepEqual(keys(split.overflow), ['farm'])
})

test('a page inside a group marked `phoneTab` is a tab; the group keeps its other pages in More, and goes when it has none', () => {
  const tab = { phoneTab: true }
  const nav = [
    menuItem('Dashboard', '/', null, tab),
    menuGroup('Cert Mon', '/cert', null, [
      menuItem('Stream', '/stream', null, tab),
      menuItem('Monitor', '/monitors', null, tab),
    ]),
    menuGroup('Domains', '__domains', null, [
      menuItem('Inventory', '/domains', null, tab),
      menuItem('Scan', '/domain-scan'),
    ]),
  ]
  const split = phoneTabs(nav, { more: 'always' })
  assert.deepEqual(keys(split.tabs), ['/', '/stream', '/monitors', '/domains'])
  assert.equal(split.more, true)
  assert.deepEqual(keys(split.overflow), ['__domains'])
  assert.deepEqual(keys(split.overflow[0].children), ['/domain-scan'])
  assert.equal(split.overflow[0].label, 'Domains')
  // The nav itself is left as it was: the desktop sidebar draws both groups whole.
  assert.deepEqual(keys(nav[2].children), ['/domains', '/domain-scan'])

  // The same nav without `always`: a group is still in it, so More stays.
  assert.equal(phoneTabs(nav).more, true)
})

test('unmarked pages inside a group never take a slot, even when nothing is marked', () => {
  const nav = [
    menuItem('Dashboard', '/'),
    menuGroup('Domains', '__domains', null, [menuItem('Inventory', '/domains'), menuItem('Scan', '/domain-scan')]),
  ]
  const split = phoneTabs(nav)
  assert.deepEqual(keys(split.tabs), ['/'])
  assert.equal(split.overflow[0], nav[1])
})

test('dividers that end up last, or next to each other, in More are dropped', () => {
  const tab = { phoneTab: true }
  const nav = [
    menuItem('A', '/a', null, tab),
    menuItem('B', '/b', null, tab),
    menuItem('C', '/c', null, tab),
    menuItem('Classes', '/classes'),
    menuItem('Extra', '/extra'),
    menuDivider(),
    menuItem('D', '/d', null, tab),
    menuDivider(),
  ]
  const split = phoneTabs(nav)
  assert.deepEqual(keys(split.tabs), ['/a', '/b', '/c', '/d'])
  assert.deepEqual(split.overflow.map(entry => entry.type ?? entry.key), ['/classes', '/extra'])

  const doubled = phoneTabs([menuItem('X', '/x'), menuDivider(), menuItem('A', '/a', null, tab), menuDivider(), menuItem('Y', '/y'),
    menuItem('B', '/b', null, tab), menuItem('C', '/c', null, tab), menuItem('D', '/d', null, tab)])
  assert.deepEqual(doubled.overflow.map(entry => entry.type ?? entry.key), ['/x', 'divider', '/y'])
})

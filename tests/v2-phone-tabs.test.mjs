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

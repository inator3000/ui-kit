import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// Which nav entry the v2 AppScaffold lights for a route: the longest key
// that is the path or a parent of it. (Moved from the root AppScaffold's
// tests in 3.0.0; the function was always the v2 shell's.)
const { activeMenuKey, menuGroup, menuItem } = await loadModule('/dist/v2.js')
after(closeDom)

const menu = [
  menuItem('Timeline', '/', null),
  menuItem('Plans', '/rules', null),
  menuGroup('Lists', 'lists', null, [menuItem('Inbox', '/lists/1', null), menuItem('Work', '/lists/12', null)]),
]
const bottomMenu = [menuItem('Settings', '/settings', null), menuItem('Sign out', '__logout', null)]

test('activeMenuKey picks the longest route key that is the path or a parent of it', () => {
  const both = [menu, bottomMenu]
  assert.equal(activeMenuKey('/', ...both), '/')
  assert.equal(activeMenuKey('/rules/42/edit?tab=1', ...both), '/rules')
  assert.equal(activeMenuKey('/lists/12', ...both), '/lists/12')
  assert.equal(activeMenuKey('/lists/12/tasks/3', ...both), '/lists/12')
  assert.equal(activeMenuKey('/settings#tokens', ...both), '/settings')
  assert.equal(activeMenuKey('/rulesets', [menuItem('Plans', '/rules', null)]), undefined)
  // Mail #80: a '/' key was everybody's parent, so the catch-all not-found
  // page lit up the dashboard. '/' is the home page, not a prefix.
  assert.equal(activeMenuKey('/no/such/page', ...both), undefined)
  assert.equal(activeMenuKey('/lists/123', ...both), undefined, '/lists/12 is not a parent of /lists/123')
})

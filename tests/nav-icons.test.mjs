import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

const { menuItem } = await loadModule('/src/components/menuHelper.ts')
after(closeDom)

const { navIcons } = await loadModule('/src/components/navIcons.ts')

test('a Lists entry finds its icon by its key or its label', () => {
  assert.ok(navIcons.lists, 'navIcons.lists')
  assert.equal(typeof menuItem('Lists', '/lists').icon, 'function')
  assert.equal(typeof menuItem('Saved', '/lists').icon, 'function', 'by its key alone')
  // An explicit null still means no icon.
  assert.equal(menuItem('Lists', '/lists', null).icon, undefined)
})

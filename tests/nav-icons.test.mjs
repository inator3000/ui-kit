import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

after(closeDom)

const root = {
  ...(await loadModule('/src/components/menuHelper.ts')),
  ...(await loadModule('/src/components/navIcons.ts')),
}
const v2 = {
  ...(await loadModule('/src/v2/shell/nav.ts')),
  ...(await loadModule('/src/v2/shell/navIcons.ts')),
}

for (const [entry, kit] of [
  ['the root', root],
  ['v2', v2],
]) {
  test(`${entry}: a Lists entry finds its icon by its key or by its label`, () => {
    assert.ok(kit.navIcons.lists, 'navIcons.lists')
    assert.ok(kit.menuItem('Lists', '/lists').icon, 'by key and label')
    assert.ok(kit.menuItem('Saved', '/lists').icon, 'by its key alone')
    assert.ok(kit.menuItem('Lists', '/saved').icon, 'by its label alone')
    // An explicit null still means no icon.
    assert.ok(!kit.menuItem('Lists', '/lists', null).icon)
  })
}

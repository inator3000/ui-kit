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

/** The drawing an icon component makes: the root's are @vicons components, v2's functional glyphs. */
const drawing = (icon) => icon.displayName ?? icon.name

for (const [entry, kit] of [
  ['the root', root],
  ['v2', v2],
]) {
  test(`${entry}: no two entries share a drawing unless they are one concept`, () => {
    const synonyms = (a, b) => kit.navIconSynonyms.some((group) => group.includes(a) && group.includes(b))
    const shared = []
    const keys = Object.keys(kit.navIcons)
    for (const [i, a] of keys.entries())
      for (const b of keys.slice(i + 1))
        if (drawing(kit.navIcons[a]) === drawing(kit.navIcons[b]) && !synonyms(a, b))
          shared.push(`${a} and ${b}: ${drawing(kit.navIcons[a])}`)
    assert.deepEqual(shared, [])
    for (const group of kit.navIconSynonyms)
      assert.equal(new Set(group.map((key) => drawing(kit.navIcons[key]))).size, 1, group.join(', '))
  })

  test(`${entry}: Places and Dashboard draw differently, each found by its name`, () => {
    assert.notEqual(drawing(kit.navIcons.places), drawing(kit.navIcons.dashboard))
    assert.equal(kit.resolveNavIcon('Places', '/places'), kit.navIcons.places)
    assert.equal(kit.resolveNavIcon('Dashboard', '/'), kit.navIcons.dashboard)
  })

  // menuItem looks its icon up with resolveNavIcon (the root's wraps it to render).
  test(`${entry}: a menu item named as an entry gets that entry's icon, by its label or by its key`, () => {
    for (const [key, icon] of Object.entries(kit.navIcons)) {
      // A lookup lower-cases the label and the key: newWorkspace is asked for by its own icon.
      if (key !== key.toLowerCase()) continue
      assert.equal(kit.resolveNavIcon(key[0].toUpperCase() + key.slice(1), '/elsewhere'), icon, `label ${key}`)
      assert.equal(kit.resolveNavIcon('Something else', `/app/${key}`), icon, `key ${key}`)
    }
  })
}

test('an entry both kits have is the same drawing in each', () => {
  for (const key of Object.keys(root.navIcons))
    assert.equal(drawing(v2.navIcons[key]), drawing(root.navIcons[key]), key)
})

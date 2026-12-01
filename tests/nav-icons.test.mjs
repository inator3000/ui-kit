import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'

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

/** The drawing an icon component makes: its shapes, as rendered. */
const drawings = new Map()
async function drawing(icon) {
  if (!drawings.has(icon))
    drawings.set(icon, (await renderToString(h(icon))).replace(/^<svg[^>]*>|<\/svg>$/g, ''))
  return drawings.get(icon)
}

for (const [entry, kit] of [
  ['the root', root],
  ['v2', v2],
]) {
  // Every menu draws from these, so no two items of one menu look alike
  // (thinginator's Things and Places, familyinator's Places and Sources).
  test(`${entry}: no two entries share a drawing unless they are one concept`, async () => {
    const synonyms = (a, b) => kit.navIconSynonyms.some((group) => group.includes(a) && group.includes(b))
    const shared = []
    const keys = Object.keys(kit.navIcons)
    for (const [i, a] of keys.entries())
      for (const b of keys.slice(i + 1))
        if (await drawing(kit.navIcons[a]) === await drawing(kit.navIcons[b]) && !synonyms(a, b))
          shared.push(`${a} and ${b}`)
    assert.deepEqual(shared, [])
    for (const group of kit.navIconSynonyms) {
      const drawn = await Promise.all(group.map((key) => drawing(kit.navIcons[key])))
      assert.equal(new Set(drawn).size, 1, group.join(', '))
    }
  })

  test(`${entry}: Places and Dashboard draw differently, each found by its name`, async () => {
    assert.notEqual(await drawing(kit.navIcons.places), await drawing(kit.navIcons.dashboard))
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

// v2's entries are the menu part of `icons`: an application that draws its
// menu and its pages from v2 draws one set (Lucide), whatever the name.
test('v2: a nav entry is the glyph `icons` has under its name', async () => {
  const { icons } = await loadModule('/src/v2/icons/icons.ts')
  for (const [key, icon] of Object.entries(v2.navIcons))
    assert.equal(await drawing(icons[key]), await drawing(icon), key)
})

// A Settings dialog's Notifications page (thinginator's push and digest) is
// drawn without an icon of the application's own and found by what it is
// about, as the kit's other pages are.
test('v2: Settings → Notifications has a glyph of its own and is found by push', async () => {
  const { settingsSections, filterSettingsSections } = await loadModule('/src/v2/components/settingsDialog.ts')
  const section = settingsSections.notifications
  assert.equal(section.group, 'account')
  assert.ok(v2.resolveNavIcon(section.label, section.key), 'an icon by its name')
  assert.notEqual(await drawing(v2.resolveNavIcon(section.label, section.key)), await drawing(v2.navIcons.account))
  assert.deepEqual(filterSettingsSections(Object.values(settingsSections), 'push').map(one => one.key), ['notifications'])
})

// Settings → Security → Sessions: a page of the kit's own Security group,
// headed so in the nav after Account, with a glyph of its own and found by
// what a person would type looking for it.
test('v2: Settings → Sessions is under Security, has its own glyph and is found by devices or sign out', async () => {
  const { settingsSections, filterSettingsSections, groupSettingsSections } = await loadModule('/src/v2/components/settingsDialog.ts')
  const section = settingsSections.sessions
  assert.equal(section.label, 'Sessions')
  const nav = groupSettingsSections([settingsSections.account, settingsSections.sessions, settingsSections.general])
  assert.deepEqual(nav.map(group => [group.label, group.sections.map(one => one.key)]), [
    ['Account', ['account']], ['Security', ['sessions']], ['Workspace', ['general']],
  ])
  const icon = v2.resolveNavIcon(section.label, section.key)
  assert.ok(icon, 'an icon by its name')
  for (const other of ['account', 'tokens', 'notifications'])
    assert.notEqual(await drawing(icon), await drawing(v2.navIcons[other]), other)
  for (const query of ['devices', 'sign out', 'security'])
    assert.ok(filterSettingsSections(Object.values(settingsSections), query).some(one => one.key === 'sessions'), query)
})

// thinginator's header puts an Edit-mode switch beside its ⋮, whose menu holds
// Edit: the switch's glyph is not Edit's pencil, nor the options sliders or
// the maintenance wrench a page draws elsewhere.
test('v2: edit mode has a glyph of its own, unlike edit, options and maintenance', async () => {
  const { icons } = await loadModule('/src/v2/icons/icons.ts')
  assert.ok(icons.editMode, 'icons.editMode')
  const own = await drawing(icons.editMode)
  for (const other of ['edit', 'options', 'maintenance'])
    assert.notEqual(own, await drawing(icons[other]), other)
  // A switch, as Edit is an action: not a thing's own icon in a picker.
  const { pickerIcons } = await loadModule('/src/v2/icons/pick.ts')
  assert.ok(!pickerIcons().includes('editMode'), 'a picker leaves editMode out')
})

// An application's sidebar holds Preferences (how dates, times and sounds
// are) beside Settings (the account, the workspace): the two entries of one
// menu must not be the same gear, and Preferences is found by its name.
test('v2: Preferences draws differently from Settings and from the options sliders, found by its name', async () => {
  const { icons } = await loadModule('/src/v2/icons/icons.ts')
  const own = await drawing(v2.navIcons.preferences)
  assert.notEqual(own, await drawing(v2.navIcons.settings), 'settings')
  assert.notEqual(own, await drawing(v2.navIcons.general), 'general')
  assert.notEqual(own, await drawing(icons.options), 'options')
  assert.equal(v2.resolveNavIcon('Preferences', '/preferences'), v2.navIcons.preferences)
})

// thinginator's sidebar holds Classes (the kinds of things) beside Things,
// Places, Lists, Maintenance and Labels: its glyph is Lucide's `shapes`, unlike
// each of theirs and unlike the tags a category draws, and it is found by its name.
test('v2: Classes has a glyph of its own, unlike the entries beside it, found by its name', async () => {
  const { icons } = await loadModule('/src/v2/icons/icons.ts')
  assert.ok(v2.navIcons.classes, 'navIcons.classes')
  const own = await drawing(v2.navIcons.classes)
  for (const other of ['inventory', 'storage', 'lists', 'tasks', 'tag', 'categories', 'dashboard', 'settings'])
    assert.notEqual(own, await drawing(icons[other]), other)
  const { Shapes } = await import('lucide')
  assert.equal(own.match(/<(rect|path|circle)\b/g).length, Shapes.length)
  assert.equal(v2.resolveNavIcon('Classes', '/classes'), v2.navIcons.classes)
})

// A view switch (thinginator's Things: Rows · Cards · Tree) draws each view
// as what it shows: Tree is Lucide's `list-tree` — not the map pin of Places
// it used to borrow — and differs from rows, cards and table. Like them it is
// a control, so a picker does not offer it as a thing's own icon.
test('v2: the tree view has a glyph of its own, unlike the other views and places, and is not offered by a picker', async () => {
  const { icons } = await loadModule('/src/v2/icons/icons.ts')
  assert.ok(icons.treeView, 'icons.treeView')
  const own = await drawing(icons.treeView)
  for (const other of ['rowsView', 'cardsView', 'tableView', 'places'])
    assert.notEqual(own, await drawing(icons[other]), other)
  const { ListTree } = await import('lucide')
  assert.equal(own.match(/<(rect|path|circle|line)\b/g).length, ListTree.length)
  const { pickerIcons, iconLabel } = await loadModule('/src/v2/icons/pick.ts')
  assert.ok(!pickerIcons().includes('treeView'), 'a picker leaves treeView out')
  assert.equal(iconLabel('treeView'), 'Tree view')
})

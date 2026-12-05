import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// 2.67.0: every meaning the applications still drew with @vicons/ionicons5
// is in the kit, so they can drop the package (the kit's lint forbids it).
// Each new name draws something; none looks like another meaning unless it
// is stated to share that drawing; a filled "on" glyph is not its outline;
// the menus' new entries draw unlike every other menu entry; controls stay
// out of a picker, things are offered.
const { Icon, icons, navIcons, isIconName, pickerIcons, resolveNavIcon } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const NAV = ['map', 'photos', 'timeline', 'tree', 'pools']
const CONTROLS = ['minus', 'collapse', 'maximize', 'minimize', 'external', 'share', 'copy', 'merge', 'pause', 'repeat', 'locate', 'doneAll', 'previous', 'addPerson', 'removePerson', 'import', 'live']
const THINGS = ['time', 'attachment', 'folderOpen', 'chart', 'trend', 'records', 'newspaper', 'mic', 'heart', 'hearted', 'heartOff', 'favourited', 'heartRate', 'pulse', 'lab', 'medical', 'weight', 'workout', 'walk', 'bluetooth', 'chip', 'gauge', 'cash', 'building', 'earth', 'church', 'shield', 'night', 'telescope', 'terminal', 'failed', 'alert', 'blocked', 'body', 'temperature']
// A new name that is another name's drawing by design.
const SHARES = { copy: 'duplicate', duplicate: 'copy', addPerson: 'registration', time: 'timeline', timeline: 'time' }

async function drawing(name) {
  mounted?.unmount()
  mounted = mount(Icon, { name })
  await settle()
  return document.querySelector('.ik-icon svg').innerHTML
}

test('each new meaning draws something of its own, or the one drawing it is stated to share', async () => {
  const drawings = new Map()
  for (const name of Object.keys(icons)) drawings.set(name, await drawing(name))
  for (const name of [...NAV, ...CONTROLS, ...THINGS]) {
    assert.ok(isIconName(name), name)
    assert.ok(drawings.get(name).length > 0, `${name} draws something`)
    const same = [...drawings].filter(([other, svg]) => other !== name && svg === drawings.get(name)).map(([other]) => other)
    assert.deepEqual(same, SHARES[name] ? [SHARES[name]] : [], `${name} is drawn like: ${same.join(', ')}`)
  }
  assert.notEqual(drawings.get('minus'), drawings.get('add'))
  assert.notEqual(drawings.get('collapse'), drawings.get('expand'))
  assert.notEqual(drawings.get('previous'), drawings.get('back'), 'previous is an arrow, back the chevron')
})

test('a filled glyph is its outline painted in: hearted of heart, favourited of favourite', async () => {
  mounted = mount(Icon, { name: 'hearted' })
  await settle()
  const filled = [...document.querySelectorAll('.ik-icon svg > *')]
  assert.ok(filled.length > 0)
  for (const shape of filled) assert.equal(shape.getAttribute('fill'), 'currentColor')
  const outline = (await drawing('heart')).replaceAll(' fill="none"', '')
  const painted = (await drawing('hearted')).replaceAll(' fill="currentColor"', '')
  assert.equal(painted, outline, 'the same shape')
  mounted.unmount()
  mounted = mount(Icon, { name: 'favourite' })
  await settle()
  for (const shape of document.querySelectorAll('.ik-icon svg > *')) assert.equal(shape.getAttribute('fill'), 'none', 'favourite stays an outline')
})

test('the menus\' new entries draw unlike every other menu entry and resolve by name', async () => {
  const names = Object.keys(navIcons)
  const drawings = new Map()
  for (const name of names) drawings.set(name, await drawing(name))
  for (const name of NAV) {
    assert.ok(names.includes(name), name)
    assert.equal(resolveNavIcon(name, `/${name}`), navIcons[name], `a menu item at /${name} gets it`)
    const same = names.filter(other => other !== name && drawings.get(other) === drawings.get(name))
    assert.deepEqual(same, [], `${name} is drawn like ${same.join(', ')}`)
  }
})

test('controls stay out of a picker; things are offered', () => {
  const offered = pickerIcons()
  for (const name of CONTROLS) assert.equal(offered.includes(name), false, name)
  // A picker offers a drawing once: `time` stands for `timeline`'s clock.
  for (const name of [...THINGS, ...NAV]) assert.ok(offered.some(other => icons[other] === icons[name]), name)
})

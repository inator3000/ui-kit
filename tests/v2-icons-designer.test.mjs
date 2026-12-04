import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The meanings dashinator's free-page designer still drew with Ionicons
// (ui-kit#421, 2.65.0): Redo beside Undo, the Snap and Grid toggles, zoom
// in and out, and a widget's lock when unlocked. Each is a drawing of its
// own, and none is a thing, so a picker leaves them out.
const { Icon, icons, isIconName, pickerIcons } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const NEW = ['redo', 'snap', 'grid', 'zoomIn', 'zoomOut', 'unlock']

async function drawing(name) {
  mounted?.unmount()
  mounted = mount(Icon, { name })
  await settle()
  return document.querySelector('.ik-icon svg').innerHTML
}

test('each designer meaning is an icon with a drawing of its own', async () => {
  for (const name of NEW) {
    assert.ok(isIconName(name), name)
    assert.ok(icons[name], `icons.${name}`)
  }
  const drawings = new Map()
  for (const name of Object.keys(icons)) drawings.set(name, await drawing(name))
  for (const name of NEW) {
    assert.ok(drawings.get(name).length > 0, `${name} draws something`)
    const same = [...drawings].filter(([other, svg]) => other !== name && svg === drawings.get(name)).map(([other]) => other)
    assert.deepEqual(same, [], `${name} is drawn like no other meaning`)
  }
  assert.notEqual(drawings.get('redo'), drawings.get('undo'), 'redo is not undo')
  assert.notEqual(drawings.get('unlock'), drawings.get('lock'), 'unlock is not lock')
  assert.notEqual(drawings.get('zoomIn'), drawings.get('zoomOut'))
})

test('they are controls: a picker leaves them out', () => {
  const offered = pickerIcons()
  for (const name of NEW) assert.equal(offered.includes(name), false, name)
  assert.ok(offered.includes('lock'), 'a lock, a thing, is still offered')
})

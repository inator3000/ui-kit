import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// The value IconPicker stores and IconGlyph draws is one string: a name the
// registry has, or one emoji. An application checks a value with the same
// rules before it sends it, and a stored name the registry has since lost
// draws the thing's usual icon instead of nothing or a broken glyph.
const { ICON_VALUE_MAX, icons, iconLabel, isEmoji, isIconName, pickerIcons, resolveIcon, searchIcons } = await loadModule('/dist/v2.js')
after(closeDom)

test('a name the registry has resolves to it; one emoji of any build resolves to the emoji', () => {
  assert.deepEqual(resolveIcon('camera'), { kind: 'icon', name: 'camera' })
  assert.deepEqual(resolveIcon('  laptop '), { kind: 'icon', name: 'laptop' })
  for (const emoji of ['🔧', '🇺🇦', '👨‍👩‍👧', '1️⃣', '❤️', '©️', '👍🏽', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', '🏳️‍🌈'])
    assert.deepEqual(resolveIcon(emoji), { kind: 'emoji', text: emoji }, emoji)
})

test('nothing, a lost name, words, letters and two emoji resolve to null: the thing\'s default', () => {
  // A pictograph a font draws as text, and half a flag, are no emoji.
  for (const value of [null, undefined, '', '   ', 'notAnIcon', 'toString', 'constructor', 'a', 'ab', '🔧🔧', '🔧 x', '1', '#', '©', '™', '↔', '©\u200d', '©\u200d™', '🇺', '🇺🇦🇺', 'a\u20e3'])
    assert.equal(resolveIcon(value), null, JSON.stringify(value))
  assert.equal(isIconName('hasOwnProperty'), false, 'an object\'s own method is no icon')
  assert.equal(isEmoji('🔧' + '‍'.repeat(ICON_VALUE_MAX)), false, 'longer than the stored limit')
})

test('the stored limit holds the longest name and the longest emoji', () => {
  assert.equal(ICON_VALUE_MAX, 32)
  const longest = Math.max(...Object.keys(icons).map(name => name.length))
  assert.ok(longest <= ICON_VALUE_MAX, `${longest}`)
  assert.ok('🏴󠁧󠁢󠁳󠁣󠁴󠁿'.length <= ICON_VALUE_MAX)
})

test('the registry draws the kinds of things a user files: a car, tools, a laptop and the rest', () => {
  for (const name of ['car', 'bike', 'tools', 'power', 'laptop', 'monitor', 'book', 'clothes', 'gift', 'kitchen', 'shipping'])
    assert.equal(typeof icons[name], 'function', name)
})

test('the registry draws what a kitchen shows: recipes, a coffee machine and what it asks for, a cook', () => {
  for (const name of ['recipes', 'coffee', 'history', 'timer', 'journal', 'variation', 'shopping', 'cook', 'phone', 'link', 'beans', 'water', 'milk', 'waterFilter', 'empty', 'offline', 'todo', 'start', 'stop', 'skip', 'undo', 'refresh', 'onOff'])
    assert.equal(typeof icons[name], 'function', name)
  // Switching a machine on is not its supply, and a to-do's ring is not a done one.
  assert.notEqual(icons.onOff, icons.power)
  assert.notEqual(icons.todo, icons.success)
})

test('a sound is drawn on and off, as two drawings a picker leaves out', () => {
  assert.equal(typeof icons.sound, 'function')
  assert.equal(typeof icons.muted, 'function')
  assert.notEqual(icons.sound, icons.muted)
  const all = pickerIcons()
  assert.ok(!all.includes('sound'))
  assert.ok(!all.includes('muted'))
})

test('a picker leaves out the controls of what runs: start, stop, skip, undo, refresh, on/off, link, the to-do ring', () => {
  const all = pickerIcons()
  for (const control of ['start', 'stop', 'skip', 'undo', 'refresh', 'onOff', 'link', 'todo']) assert.ok(!all.includes(control), control)
  for (const subject of ['coffee', 'beans', 'water', 'milk', 'timer', 'variation', 'shopping']) assert.ok(all.includes(subject), subject)
})

test('a picker offers each drawing once, no controls, the suggested first in their order and the rest by name', () => {
  const all = pickerIcons({ suggested: ['warranty', 'car', 'notAnIcon', 'car'] })
  assert.deepEqual(all.slice(0, 2), ['warranty', 'car'])
  assert.equal(new Set(all.map(name => icons[name])).size, all.length, 'no drawing twice')
  for (const control of ['close', 'drag', 'edit', 'delete', 'done', 'up', 'expand']) assert.ok(!all.includes(control), control)
  const rest = all.slice(2)
  assert.deepEqual(rest, [...rest].sort())
  assert.deepEqual(pickerIcons({ names: ['tag', 'close', 'camera'] }), ['camera', 'close', 'tag'], 'named ones are offered, controls too')
})

test('the search finds a name, its words and its drawing\'s name; an empty query is everything', () => {
  const list = pickerIcons()
  assert.deepEqual(searchIcons('wrench', list), ['maintenance'])
  assert.deepEqual(searchIcons('shelving', list), ['storage'])
  assert.ok(searchIcons('ca', list).includes('camera'))
  assert.ok(searchIcons('CAR', list).includes('car'))
  assert.deepEqual(searchIcons('zzz', list), [])
  assert.deepEqual(searchIcons('  ', list), list)
})

test('a name as words', () => {
  assert.equal(iconLabel('camera'), 'Camera')
  assert.equal(iconLabel('newWorkspace'), 'New workspace')
})

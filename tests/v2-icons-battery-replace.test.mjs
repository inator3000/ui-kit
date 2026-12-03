import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A device page shows its battery in the header's status line, filled to
// the charge it reports, and a slot's filled side offers Replace (another
// card where this one is). Both are meanings of the kit's `icons`, so no
// application draws its own: a battery whose body fills with `level`, and
// a swap drawing that reads as neither ⇄ `transactions` nor `refresh`.
const { Icon, icons, pickerIcons, searchIcons } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** The battery as drawn for `props`: its charge bar's width (null for none) and the svg's attributes. */
async function battery(props) {
  mounted?.unmount()
  mounted = mount(Icon, { name: 'battery', ...props })
  await settle()
  const svg = document.querySelector('.ik-icon svg')
  const bar = [...svg.children].find(shape => shape.getAttribute('fill') === 'currentColor')
  return { bar: bar ? Number(bar.getAttribute('width')) : null, svg, shapes: svg.children.length }
}

test('a battery is the shell alone without a level, at 0, below it, or with no number', async () => {
  for (const level of [undefined, 0, -5, Number.NaN]) {
    const drawn = await battery(level === undefined ? {} : { level })
    assert.equal(drawn.bar, null, `no charge for ${level}`)
    assert.ok(drawn.shapes >= 2, 'the body and its terminal')
  }
})

test('a battery fills with its level, from a sliver above 0 to the whole body at 100 and past it', async () => {
  const widths = []
  for (const level of [1, 20, 50, 75, 87, 100]) widths.push((await battery({ level })).bar)
  assert.ok(widths[0] > 0, 'a sliver at 1 %')
  for (let i = 1; i < widths.length; i += 1) assert.ok(widths[i] > widths[i - 1], `fuller at a higher level: ${widths}`)
  assert.equal((await battery({ level: 50 })).bar * 2, widths.at(-1), 'half the body at 50')
  assert.equal((await battery({ level: 150 })).bar, widths.at(-1), 'no fuller past 100')
})

test('a battery is a glyph like the rest: decorative, or an image once named, the level no attribute of its svg', async () => {
  const plain = (await battery({ level: 40 })).svg
  assert.equal(plain.getAttribute('aria-hidden'), 'true')
  assert.equal(plain.getAttribute('level'), null)
  const named = (await battery({ level: 40, label: 'Battery 40 %' }))
  assert.equal(named.svg.closest('.ik-icon').getAttribute('role'), 'img')
  assert.equal(named.svg.closest('.ik-icon').getAttribute('aria-label'), 'Battery 40 %')

  // Drawn by itself, `icons.battery` takes the level as well (a string from a template too).
  mounted?.unmount()
  mounted = mount({ render: () => h('div', { id: 'direct' }, [h(icons.battery, { level: '50', 'aria-label': 'Half charged' })]) })
  await settle()
  const direct = document.querySelector('#direct svg')
  assert.equal(direct.getAttribute('role'), 'img')
  assert.equal(direct.getAttribute('aria-label'), 'Half charged')
  assert.equal(direct.getAttribute('level'), null)
  assert.equal(Number([...direct.children].find(shape => shape.getAttribute('fill') === 'currentColor').getAttribute('width')), (await battery({ level: 50 })).bar)
})

test('another glyph has no level: an Icon given one draws as without it', async () => {
  mounted = mount({ render: () => h('div', [h(Icon, { name: 'replace', level: 40, id: 'with' }), h(Icon, { name: 'replace', id: 'without' })]) })
  await settle()
  const [withLevel, without] = document.querySelectorAll('.ik-icon')
  assert.equal(withLevel.innerHTML, without.innerHTML)
})

test('replace is a drawing of its own: not ⇄ transactions, refresh, download or move', () => {
  assert.equal(typeof icons.replace, 'function')
  for (const other of ['transactions', 'trades', 'refresh', 'download', 'move', 'duplicate']) assert.notEqual(icons.replace, icons[other], other)
})

test('a picker leaves out replace, an action, and offers the battery, a thing; search finds both', () => {
  const all = pickerIcons()
  assert.ok(!all.includes('replace'))
  assert.ok(all.includes('battery'))
  assert.deepEqual(searchIcons('batt', ['battery', 'power', 'replace']), ['battery'])
  assert.deepEqual(searchIcons('replace', ['battery', 'replace', 'refresh']), ['replace'])
})

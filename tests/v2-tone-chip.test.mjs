import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// A v2 ToneChip is a word in a pill: a label, not a control (a `<span>`,
// nothing for Tab to stop on), in one of six tones or a `color` of its own,
// with a decorative dot or glyph before the word.
const { ToneChip } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const chip = () => document.querySelector('.ik-chip')

test('a label, not a control: a span in the neutral tone, nothing for Tab to stop on', async () => {
  mounted = mount({ render: () => h(ToneChip, null, () => 'Built-in') })
  await settle()
  assert.equal(chip().tagName, 'SPAN')
  assert.ok(chip().classList.contains('ik-chip--neutral'))
  assert.equal(chip().hasAttribute('tabindex'), false)
  assert.equal(tabStops(chip()).length, 0)
  assert.equal(chip().querySelector('.ik-chip__label').textContent.trim(), 'Built-in')
  assert.equal(chip().querySelector('.ik-chip__leading'), null, 'no dot, no glyph, nothing before the word')
})

test('tone and compact are classes; color is the chip\'s own ink', async () => {
  mounted = mount({ render: () => h(ToneChip, { tone: 'warning', compact: true }, () => 'wanted') })
  await settle()
  assert.ok(chip().classList.contains('ik-chip--warning'))
  assert.ok(chip().classList.contains('ik-chip--compact'))
  assert.equal(chip().style.getPropertyValue('--ik-chip-color'), '', 'no colour of its own')
  mounted.unmount()
  mounted = mount({ render: () => h(ToneChip, { color: '#7c6cff' }, () => 'Server') })
  await settle()
  assert.equal(chip().style.getPropertyValue('--ik-chip-color'), '#7c6cff')
})

test('dot puts a decorative dot before the word; a leading glyph takes its place', async () => {
  mounted = mount({ render: () => h(ToneChip, { tone: 'success', dot: true }, () => 'in place') })
  await settle()
  const leading = chip().querySelector('.ik-chip__leading')
  assert.equal(leading.getAttribute('aria-hidden'), 'true')
  assert.ok(leading.querySelector('.ik-chip__dot'), 'the dot')
  mounted.unmount()
  mounted = mount({
    render: () => h(ToneChip, { dot: true }, {
      leading: () => h('svg', { viewBox: '0 0 16 16' }),
      default: () => 'homelab',
    }),
  })
  await settle()
  const glyph = chip().querySelector('.ik-chip__leading')
  assert.equal(glyph.getAttribute('aria-hidden'), 'true')
  assert.ok(glyph.querySelector('svg'), 'the glyph is the slot')
  assert.equal(glyph.querySelector('.ik-chip__dot'), null, 'and the dot gives way to it')
})

import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package with its stylesheet, as an application receives it.
const { SegmentedPicker } = await loadModule('/dist/index.js')
useBuiltStyles()
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const statuses = ['All', 'Plan', 'Watching', 'Watched', 'Dropped']
  .map(label => ({ label, value: label.toLowerCase() }))

function columns(props) {
  mounted = mount(SegmentedPicker, { modelValue: 'all', options: statuses, ariaLabel: 'Status', ...props })
  const root = document.querySelector('[role="radiogroup"]')
  assert.ok(root, 'the picker renders its radio group')
  return getComputedStyle(root).gridTemplateColumns
}

// Five equal columns cut "Watching" to "Watchi…" on a 390 px phone
// (movieinator3000's library status, ui-kit#38). happy-dom has no layout, so
// the tests check the column rule a browser lays the segments out with.
test('SegmentedPicker gives every segment the same width by default', async () => {
  const template = columns({})
  await settle()
  assert.match(template, /minmax\(0(px)?, 1fr\)/)
})

test('SegmentedPicker fit="content" sizes each segment to its label', async () => {
  const template = columns({ fit: 'content' })
  await settle()
  assert.match(template, /^repeat\((5|var\(--inator-segment-count\)), auto\)$/)
})

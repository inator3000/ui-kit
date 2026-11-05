import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package with its stylesheet, as an application receives it.
const { PageHeader } = await loadModule('/dist/index.js')
useBuiltStyles()
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

// A mailbox login has no space and no break point before "@": on a 390 px
// phone it was cut off at the right edge instead of wrapping (Mail audit
// C-P3-1). happy-dom has no layout, so the test checks the computed rule a
// browser needs to break such a title: any character may end a line.
test('PageHeader lets a title without spaces break onto the next line', async () => {
  mounted = mount(PageHeader, { title: 'very.long.mailbox.name.for.layout.checks@example-long-domain.test' })
  await settle()

  const title = document.querySelector('h1')
  assert.ok(title, 'the title renders as the page heading')
  assert.equal(getComputedStyle(title).overflowWrap, 'anywhere')
})

import assert from 'node:assert/strict'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package with its stylesheet, as an application receives it.
const { InteractiveRow, PageCard } = await loadModule('/dist/index.js')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { h } = await import('vue')
useBuiltStyles()
after(closeDom)

// happy-dom keeps computed styles across a viewport change; touching the root
// element drops them, as a browser would recompute after a resize.
function setViewport(width) {
  window.happyDOM.setViewport({ width })
  document.documentElement.dataset.viewport = String(width)
}

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  setViewport(1024)
  await settle()
})

async function rowInset(card, { wrapped = false } = {}) {
  const row = () => h(InteractiveRow, { interactive: false }, () => 'example.com')
  const content = wrapped ? () => h('div', null, row()) : row
  mounted = mount({ render: () => (card ? h(PageCard, card, content) : row()) })
  await settle()
  const element = document.querySelector('.inator-interactive-row')
  assert.ok(element, 'the row renders')
  const style = getComputedStyle(element)
  return { left: style.paddingLeft, right: style.paddingRight }
}

// netruninator3000's monitor, scan-job and domain lists put their rows in a
// flush PageCard. The rows kept their 12px inset, so every name sat 8px left
// of the search field in the 20px-padded card above. happy-dom has no layout,
// so the tests check the inset a browser lays the row content out with.
test('InteractiveRow in a flush PageCard takes the card padding', async () => {
  const inset = await rowInset({ flush: true })
  assert.equal(inset.right, '20px')
  assert.match(inset.left, /^(calc\()?20px( \+ 0px\))?$/)
})

test('InteractiveRow in a flush PageCard takes the mobile card padding', async () => {
  setViewport(390)
  const inset = await rowInset({ flush: true })
  assert.equal(inset.right, '16px')
  assert.match(inset.left, /^(calc\()?16px( \+ 0px\))?$/)
})

// steaminator3000's account sidebar pads its own header 12px; the documented
// way to keep its rows under that header is the card's padding variable.
test('InteractiveRow follows a padding a flush PageCard sets for itself', async () => {
  const inset = await rowInset({ flush: true, style: '--inator-page-card-padding: 12px' })
  assert.equal(inset.right, '12px')
})

test('InteractiveRow keeps its 12px inset outside a flush PageCard', async () => {
  for (const card of [undefined, {}]) {
    const inset = await rowInset(card)
    assert.equal(inset.right, '12px')
    mounted.unmount()
    mounted = undefined
    await settle()
  }
})

// moneyinator3000's grouped transactions and mailinator3000's account detail
// wrap their rows in a div inside a flush card; they keep their 12px inset.
test('InteractiveRow wrapped in another element of a flush PageCard keeps 12px', async () => {
  const inset = await rowInset({ flush: true }, { wrapped: true })
  assert.equal(inset.right, '12px')
})

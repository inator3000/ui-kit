// A v2 CardHeader's `#aside` may come and go with the app's data (a summary
// under `v-if` until it loads): the aside shows when the slot arrives and
// goes, with the wrapping layout it brings, when the slot does; the prop the
// same. The layout itself is in v2-card-aside.test.mjs.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { h, ref } = await import('vue')
const { CardHeader } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const aside = () => document.querySelector('.ik-card__aside')?.textContent ?? null
const wraps = () => document.querySelector('.ik-card__heading').classList.contains('ik-card__heading--aside')

test('a conditional #aside shows when it arrives and goes, layout and all, when it leaves', async () => {
  const summary = ref(null)
  mounted = mount({ render: () => h(CardHeader, { title: 'Today' }, summary.value ? { aside: () => summary.value } : {}) })
  await settle()
  assert.equal(aside(), null, 'no aside before the data')
  assert.equal(wraps(), false)

  summary.value = '8 drinks'
  await settle()
  assert.equal(aside(), '8 drinks', 'the aside once the slot is there')
  assert.equal(wraps(), true)

  summary.value = null
  await settle()
  assert.equal(aside(), null, 'no empty aside left behind')
  assert.equal(wraps(), false, 'the header as without one')
})

test('a slot passed from the start goes when it is taken away', async () => {
  const summary = ref('5 days')
  mounted = mount({ render: () => h(CardHeader, { title: 'Streak' }, summary.value ? { aside: () => summary.value } : {}) })
  await settle()
  assert.equal(aside(), '5 days')
  summary.value = null
  await settle()
  assert.equal(aside(), null)
  assert.equal(wraps(), false)
})

test('the prop follows its value, and the slot wins over it while it is there', async () => {
  const text = ref('')
  const slot = ref(false)
  mounted = mount({ render: () => h(CardHeader, { title: 'This week', aside: text.value }, slot.value ? { aside: () => 'from the slot' } : {}) })
  await settle()
  assert.equal(aside(), null)
  text.value = '8 drinks'
  await settle()
  assert.equal(aside(), '8 drinks')
  slot.value = true
  await settle()
  assert.equal(aside(), 'from the slot')
  slot.value = false
  await settle()
  assert.equal(aside(), '8 drinks')
  text.value = ''
  await settle()
  assert.equal(aside(), null)
  assert.equal(wraps(), false)
})

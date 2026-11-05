import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// A ModalCard is announced with one heading, its title, at a valid level
// (familyinator audit 2 C-P3-3): naive-ui's card header and its inner wrapper
// both claimed `role="heading"` without a level, so a screen reader heard
// «Name forms close», «Name forms» and, on a phone, the title a third time.
const { h, reactive } = await import('vue')
const { default: ModalCard } = await loadModule('/src/components/ModalCard.vue')
useBuiltStyles()
after(closeDom)

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function settleTransition() {
  await settle()
  await wait(350)
  await settle()
}

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settleTransition()
})

async function open(props, slots = {}) {
  const state = reactive({ show: true })
  mounted = mount({
    render: () => h(ModalCard, {
      show: state.show,
      'onUpdate:show': (value) => { state.show = value },
      ...props,
    }, { default: () => h('input', { 'aria-label': 'Given name' }), ...slots }),
  })
  await settleTransition()
}

/** What heading navigation reads in the open dialog: each heading's level and words. */
function headings() {
  const dialog = document.querySelector('[role="dialog"]')
  return [...dialog.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')].map(el => ({
    level: el.getAttribute('aria-level') ?? (/^H\d$/.test(el.tagName) ? el.tagName[1] : null),
    text: el.textContent.trim(),
  }))
}

for (const [surface, viewport, props] of [
  ['centred card', { width: 1280, height: 900 }, { title: 'Name forms' }],
  ['phone sheet', { width: 390, height: 844 }, { title: 'Name forms' }],
  ['card with a subtitle', { width: 1280, height: 900 }, { title: 'Name forms', subtitle: 'How names are built' }],
]) {
  test(`a ${surface} has one heading, its title, at level 2, and is named by it`, async () => {
    window.happyDOM.setViewport(viewport)
    await open(props)
    assert.deepEqual(headings(), [{ level: '2', text: 'Name forms' }])
    assert.equal(accessibleName(document.querySelector('[role="dialog"]')), 'Name forms')
  })
}

for (const [surface, viewport, props] of [
  ['centred card', { width: 1280, height: 900 }, { 'aria-label': 'Photo' }],
  ['phone sheet', { width: 390, height: 844 }, { 'aria-label': 'Photo' }],
  ['card with only a subtitle', { width: 1280, height: 900 }, { 'aria-label': 'Photo', subtitle: 'From 1962' }],
]) {
  test(`a ${surface} without a title has no heading and keeps its own name`, async () => {
    window.happyDOM.setViewport(viewport)
    await open(props)
    assert.deepEqual(headings(), [])
    assert.equal(accessibleName(document.querySelector('[role="dialog"]')), 'Photo')
  })
}

// naive draws a titleless card's header only for its close button, so these
// tear it down and build it again while the dialog is open.
for (const [change, before, after] of [
  ['busy goes on and off', { busy: false }, [{ busy: true }, { busy: false }]],
  ['closable comes on', { closable: false }, [{ closable: true }]],
]) {
  test(`a titleless card has no heading after ${change}`, async () => {
    window.happyDOM.setViewport({ width: 1280, height: 900 })
    const state = reactive({ show: true, ...before })
    mounted = mount({
      render: () => h(ModalCard, {
        ...state,
        'aria-label': 'Photo',
        'onUpdate:show': (value) => { state.show = value },
      }, { default: () => h('input', { 'aria-label': 'Caption' }) }),
    })
    await settleTransition()
    for (const step of after) {
      Object.assign(state, step)
      await settleTransition()
    }
    assert.deepEqual(headings(), [])
  })
}

test('a title given after the card opened is its one heading', async () => {
  window.happyDOM.setViewport({ width: 1280, height: 900 })
  const state = reactive({ title: '' })
  mounted = mount({
    render: () => h(ModalCard, { show: true, title: state.title, 'aria-label': 'Loading' }, {
      default: () => h('input', { 'aria-label': 'Given name' }),
    }),
  })
  await settleTransition()
  state.title = 'Name forms'
  await settleTransition()
  assert.deepEqual(headings(), [{ level: '2', text: 'Name forms' }])
})

import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// A v2 InlineNotice is a notice in the page's flow that the browser
// announces: a `status` for an info or a success, an `alert` for a warning
// or an error (as a toast of the same tone), unless `role` says otherwise.
// Its words are the slot or `message`; `title` a bold line above them;
// `#icon` decorative; `#actions` the strip's right end.
const { InlineNotice } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const notice = () => document.querySelector('.ik-notice')

test('an info or a success is a polite status; a warning or an error an assertive alert; role overrides', async () => {
  for (const [tone, role] of [['info', 'status'], ['success', 'status'], ['warning', 'alert'], ['error', 'alert']]) {
    mounted = mount(InlineNotice, { tone, message: 'Something' })
    await settle()
    assert.equal(notice().getAttribute('role'), role, `${tone} is a ${role}`)
    assert.equal(notice().getAttribute('aria-atomic'), 'true', 'read whole when its words change')
    assert.ok(notice().classList.contains(`ik-notice--${tone}`), 'the tone is a class')
    mounted.unmount()
  }
  mounted = mount(InlineNotice, { tone: 'error', role: 'status', message: 'This thing is gone' })
  await settle()
  assert.equal(notice().getAttribute('role'), 'status', 'an error that is the page\'s state can be a status')
})

test('without a tone it is an info', async () => {
  mounted = mount(InlineNotice, { message: 'Only the workspace\'s owners can import.' })
  await settle()
  assert.ok(notice().classList.contains('ik-notice--info'))
  assert.equal(notice().getAttribute('role'), 'status')
})

test('the words are the slot, else message; title is a bold line above them', async () => {
  mounted = mount(InlineNotice, { tone: 'warning', message: 'from the prop' })
  await settle()
  assert.equal(notice().querySelector('.ik-notice__text').textContent.trim(), 'from the prop')
  assert.equal(notice().querySelector('.ik-notice__title'), null, 'no title line without a title')
  mounted.unmount()
  mounted = mount({ render: () => h(InlineNotice, { tone: 'warning', title: 'Not a Server', message: 'unused' }, () => 'from the slot') })
  await settle()
  assert.equal(notice().querySelector('.ik-notice__text').textContent.trim(), 'from the slot')
  assert.equal(notice().querySelector('.ik-notice__title').textContent.trim(), 'Not a Server')
})

test('the icon is decorative; the actions slot holds a button that Tab reaches; neither is there without its slot', async () => {
  mounted = mount({ render: () => h(InlineNotice, { tone: 'error' }, () => 'Could not save') })
  await settle()
  assert.equal(notice().querySelector('.ik-notice__icon'), null)
  assert.equal(notice().querySelector('.ik-notice__actions'), null)
  assert.equal(tabStops(notice()).length, 0, 'nothing for Tab to stop on in a notice without actions')
  mounted.unmount()
  mounted = mount({
    render: () => h(InlineNotice, { tone: 'warning' }, {
      default: () => '3 warnings',
      icon: () => h('svg', { viewBox: '0 0 16 16' }),
      actions: () => h('button', { type: 'button' }, 'Show all'),
    }),
  })
  await settle()
  const icon = notice().querySelector('.ik-notice__icon')
  assert.equal(icon.getAttribute('aria-hidden'), 'true')
  assert.ok(icon.querySelector('svg'), 'the glyph is the slot')
  const [action] = tabStops(notice())
  assert.equal(action?.textContent.trim(), 'Show all')
  assert.ok(action.closest('.ik-notice__actions'))
})

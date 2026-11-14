import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The three ways a page tells the user something beside its content: an
// Icon in the text (decorative unless named), a Progress rail that reports
// how far a job is, and a toast after an action (a word that stands a
// while and goes, or goes when dismissed). The toast queue is the module's
// own: `useToast()` anywhere, one `Toaster` showing them.
const { Icon, Modal, Progress, Toaster, useToast, clearToasts, toasts, TOAST_DURATION } = await loadModule('/dist/v2.js')
const { h, nextTick, ref } = await import('vue')
after(closeDom)

// A toast's duration on node:test's mock clock (`t.mock.timers`, setTimeout
// only): a tick of 39ms is 39ms of it, however long a loaded machine takes
// over the rest of the test. `settle()` waits on setTimeout, which the clock
// holds; this lets Vue re-render without it.
async function flush() {
  for (let i = 0; i < 5; i += 1) {
    await new Promise(resolve => setImmediate(resolve))
    await nextTick()
  }
}
const toastCount = () => document.querySelectorAll('.ik-toast').length

/** Until `done()` holds, for up to 5s: for what the kit's own timers bring about; the assertions after it say what was wrong. */
async function until(done, timeout = 5000) {
  const deadline = Date.now() + timeout
  while (!done() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
}

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const glyph = () => h('svg', { viewBox: '0 0 16 16' }, [h('path', { d: 'M0 0h16v16H0z' })])

test('Icon: decorative by default, hidden from a screen reader; a label makes it an image with that name', async () => {
  mounted = mount({ render: () => [h(Icon, { size: 12 }, glyph), h(Icon, { label: 'Warranty' }, glyph)] })
  await settle()
  const [plain, named] = document.querySelectorAll('.ik-icon')
  assert.equal(plain.getAttribute('aria-hidden'), 'true')
  assert.equal(plain.getAttribute('role'), null)
  assert.equal(plain.style.getPropertyValue('--ik-icon-size'), '12px', 'size sets the glyph box in px')
  assert.equal(named.getAttribute('role'), 'img')
  assert.equal(accessibleName(named), 'Warranty')
  assert.equal(named.hasAttribute('aria-hidden'), false)
  assert.equal(named.style.getPropertyValue('--ik-icon-size'), '', 'without size the glyph is the text\'s 1em')
  assert.ok(plain.querySelector('svg'), 'the glyph is the slot')
})

test('Progress: reports value of max and draws the done part; out-of-range values are clamped', async () => {
  mounted = mount(Progress, { value: 30, max: 120, label: 'Importing' })
  await settle()
  const bar = document.querySelector('[role="progressbar"]')
  assert.equal(accessibleName(bar), 'Importing')
  assert.equal(bar.getAttribute('aria-valuemin'), '0')
  assert.equal(bar.getAttribute('aria-valuemax'), '120')
  assert.equal(bar.getAttribute('aria-valuenow'), '30')
  assert.equal(bar.querySelector('.ik-progress__fill').style.width, '25%')
  assert.equal(bar.style.getPropertyValue('--ik-progress-height'), '8px')
  mounted.unmount()
  mounted = mount(Progress, { value: 250, height: 4 })
  await settle()
  const over = document.querySelector('[role="progressbar"]')
  assert.equal(over.getAttribute('aria-valuenow'), '100', 'a value past max reads as max')
  assert.equal(over.querySelector('.ik-progress__fill').style.width, '100%')
  assert.equal(over.style.getPropertyValue('--ik-progress-height'), '4px')
  mounted.unmount()
  mounted = mount(Progress, { value: -5 })
  await settle()
  assert.equal(document.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'), '0')
})

test('Progress without a value is a job of unknown length: no valuenow, the sliding band', async () => {
  mounted = mount(Progress, { value: null, active: true })
  await settle()
  const bar = document.querySelector('[role="progressbar"]')
  assert.equal(bar.hasAttribute('aria-valuenow'), false)
  assert.ok(bar.classList.contains('ik-progress--indeterminate'))
  assert.ok(bar.classList.contains('ik-progress--active'))
  assert.equal(bar.querySelector('.ik-progress__fill').style.width, '', 'the band is the stylesheet\'s, not a width')
})

test('a toast shows with its text and tone; a success is a status, an error an alert', async () => {
  mounted = mount(Toaster)
  await settle()
  const toast = useToast()
  toast.success('Token revoked', { duration: 0 })
  toast.error('Token revocation failed', { duration: 0 })
  await settle()
  const shown = [...document.querySelectorAll('.ik-toast')]
  assert.deepEqual(shown.map(el => el.querySelector('.ik-toast__text').textContent), ['Token revoked', 'Token revocation failed'])
  assert.deepEqual(shown.map(el => el.getAttribute('role')), ['status', 'alert'])
  assert.ok(shown[0].classList.contains('ik-toast--success'))
  assert.ok(shown[1].classList.contains('ik-toast--error'))
  assert.equal(accessibleName(shown[0].querySelector('.ik-toast__close')), 'Dismiss')
})

test('a toast goes on its own after its duration; the default duration is the tone\'s', async (t) => {
  mounted = mount(Toaster)
  await settle()
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const toast = useToast()
    toast.info('Photos went to documents', { duration: 40 })
    await flush()
    assert.equal(toastCount(), 1)
    t.mock.timers.tick(39)
    await flush()
    assert.equal(toastCount(), 1, 'still there at 39ms')
    t.mock.timers.tick(1)
    await flush()
    assert.equal(toastCount(), 0, 'gone after 40ms')
    const kept = toast.warning('Still here')
    assert.equal(toasts.find(t => t.id === kept.id).duration, TOAST_DURATION.warning)
    assert.ok(TOAST_DURATION.error > TOAST_DURATION.success, 'an error stands longer than a success')
  } finally {
    t.mock.timers.reset()
  }
})

test('a toast with duration 0 stands until dismissed: by its handle, or by its ×', async () => {
  mounted = mount(Toaster)
  await settle()
  const toast = useToast()
  const first = toast.success('Invite revoked', { duration: 0 })
  toast.success('Invite code copied', { duration: 0 })
  await new Promise(resolve => setTimeout(resolve, 30))
  await settle()
  assert.equal(document.querySelectorAll('.ik-toast').length, 2, 'duration 0 does not time out')
  first.dismiss()
  await settle()
  const texts = [...document.querySelectorAll('.ik-toast')].map(el => el.querySelector('.ik-toast__text').textContent)
  assert.deepEqual(texts, ['Invite code copied'])
  document.querySelector('.ik-toast__close').click()
  await settle()
  assert.equal(document.querySelectorAll('.ik-toast').length, 0)
  first.dismiss()
  assert.equal(toasts.length, 0, 'dismissing twice is nothing')
})

test('a timed toast stands while focus is inside it, and runs its full duration again once focus leaves', async (t) => {
  mounted = mount(Toaster)
  await settle()
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    useToast().info('Copied', { duration: 40 })
    await flush()
    t.mock.timers.tick(20)
    document.querySelector('.ik-toast__close').focus()
    await flush()
    t.mock.timers.tick(90)
    await flush()
    assert.equal(toastCount(), 1, 'held past its 40ms while its × has focus')
    document.querySelector('.ik-toast__close').blur()
    await flush()
    t.mock.timers.tick(39)
    await flush()
    assert.equal(toastCount(), 1, 'the timer starts over, it does not fire at once nor run on from where it was held')
    t.mock.timers.tick(1)
    await flush()
    assert.equal(toastCount(), 0, 'gone 40ms after focus left')
  } finally {
    t.mock.timers.reset()
  }
})

test('a toast taken by its handle while its × has focus hands the focus to the next toast\'s ×, not to the body', async () => {
  mounted = mount(Toaster)
  await settle()
  const toast = useToast()
  toast.info('other', { duration: 0 })
  const saving = toast.info('Saving…', { duration: 0 })
  await settle()
  const closes = document.querySelectorAll('.ik-toast__close')
  closes[1].focus()
  assert.equal(document.activeElement, closes[1])
  saving.dismiss()
  await settle()
  assert.equal(document.activeElement, closes[0], 'the × of the toast still standing')
})

// AppScaffold renders a Toaster of its own; an application that mounts one
// too (thinginator3000 inside the scaffold's slot, cookinator3000 beside it)
// must not see every toast twice.
test('two Toasters on a page draw one column; when the drawing one goes, the other shows what stands', async () => {
  mounted = mount(Toaster)
  const second = mount(Toaster)
  try {
    await settle()
    const toast = useToast()
    toast.success('Saved', { duration: 0 })
    await settle()
    assert.equal(document.querySelectorAll('.ik-toaster').length, 1, 'one column')
    assert.deepEqual([...document.querySelectorAll('.ik-toast__text')].map(el => el.textContent), ['Saved'], 'the toast once')
    mounted.unmount()
    mounted = undefined
    await settle()
    assert.equal(document.querySelectorAll('.ik-toaster').length, 1, 'the second took over')
    assert.deepEqual([...document.querySelectorAll('.ik-toast__text')].map(el => el.textContent), ['Saved'], 'with the standing toast')
    toast.info('And this', { duration: 0 })
    await settle()
    assert.deepEqual([...document.querySelectorAll('.ik-toast__text')].map(el => el.textContent), ['Saved', 'And this'])
  } finally {
    second.unmount()
  }
})

test('a Toaster that takes over opens its column, as one mounted with the queue non-empty does', async () => {
  await withPopover(async (calls) => {
    mounted = mount(Toaster)
    const second = mount(Toaster)
    try {
      await settle()
      useToast().success('Saved', { duration: 0 })
      await settle()
      assert.deepEqual(calls, ['show'], 'the first column, once')
      mounted.unmount()
      mounted = undefined
      await settle()
      assert.deepEqual(calls.slice(1), ['hide', 'show'], 'the column that went hid itself; the one the second draws is a new popover, shown')
    } finally {
      second.unmount()
    }
  })
})

// happy-dom has no popover API: one that records its calls, for the length of `run`.
async function withPopover(run) {
  const calls = []
  const proto = window.HTMLElement.prototype
  const had = 'showPopover' in proto
  proto.showPopover = function () { calls.push('show'); this.dataset.open = '1' }
  proto.hidePopover = function () { calls.push('hide'); delete this.dataset.open }
  const matches = proto.matches
  proto.matches = function (selector) {
    if (selector === ':popover-open') return this.dataset.open === '1'
    return matches.call(this, selector)
  }
  try {
    await run(calls)
  } finally {
    proto.matches = matches
    if (!had) {
      delete proto.showPopover
      delete proto.hidePopover
    }
  }
}

test('a toast raised before the Toaster mounts is shown once it does: rendered, and the column opened on mount', async () => {
  await withPopover(async (calls) => {
    const toast = useToast()
    toast.success('Saved', { duration: 0 })
    mounted = mount(Toaster)
    await settle()
    assert.equal(document.querySelector('.ik-toast__text').textContent, 'Saved')
    assert.deepEqual(calls, ['show'], 'a closed manual popover is display: none; mounting with the queue non-empty opens it')
  })
})

test('while a Modal is open the column renders inside it (the one part of the page that is not inert), and back at the root once it closes', async () => {
  await withPopover(async (calls) => {
    const show = ref(true)
    mounted = mount({
      render: () => [
        h(Modal, { show: show.value, 'onUpdate:show': v => { show.value = v }, title: 'Edit thing' }, () => h('input')),
        h(Toaster),
      ],
    })
    await settle()
    const dialog = document.querySelector('dialog.ik-modal')
    assert.equal(dialog.open, true)
    useToast().error('Could not save', { duration: 0 })
    await settle()
    const toaster = document.querySelector('.ik-toaster')
    assert.ok(dialog.contains(toaster), 'inside the open dialog')
    assert.deepEqual(calls, ['show'])
    // The browser closed the dialog while the app keeps it open: the kit shows
    // it again at once (the top of the list does not change), and the column
    // is shown again, or the dialog would stand over it on the top layer.
    dialog.close()
    await settle()
    assert.equal(dialog.open, true, 'shown again by the kit')
    assert.deepEqual(calls.slice(1), ['hide', 'show'], 'the column is re-shown after a show that kept the top')
    calls.length = 1
    // Dismissed from the keyboard inside the dialog: focus stays in the dialog, not on the body.
    const close = toaster.querySelector('.ik-toast__close')
    close.focus()
    assert.equal(document.activeElement, close)
    close.click()
    await settle()
    assert.equal(toasts.length, 0)
    assert.ok(dialog.contains(document.activeElement), `focus is in the dialog, not on ${document.activeElement?.tagName}`)
    useToast().error('Could not save', { duration: 0 })
    await settle()
    calls.length = 1
    show.value = false
    // Until the dialog's 220ms leave is over and the column has moved and been shown again: a loaded machine runs those timers late.
    await until(() => !dialog.open && calls.length >= 3)
    await settle()
    assert.equal(dialog.open, false)
    const moved = document.querySelector('.ik-toaster')
    assert.ok(moved && !dialog.contains(moved) && document.body.contains(moved), 'back at the root')
    assert.equal(moved.querySelector('.ik-toast__text').textContent, 'Could not save', 'the toast came along')
    // A browser drops a popover from the top layer when its element moves; the stub keeps its flag, so the raise hides first.
    assert.deepEqual(calls.slice(1), ['hide', 'show'], 'shown again where it is now: the move took it off the top layer')
  })
})

test('the Toaster is a manual popover and re-shows itself as each toast arrives, so it stands over a dialog opened before', async () => {
  await withPopover(async (calls) => {
    mounted = mount(Toaster)
    await settle()
    const toaster = document.querySelector('.ik-toaster')
    assert.equal(toaster.getAttribute('popover'), 'manual')
    const toast = useToast()
    toast.success('One', { duration: 0 })
    await settle()
    assert.deepEqual(calls, ['show'], 'the first toast shows the column')
    toast.success('Two', { duration: 0 })
    await settle()
    assert.deepEqual(calls, ['show', 'hide', 'show'], 'the next re-shows it, to the top of the top layer')
    toast.dismiss(toasts[0].id)
    await settle()
    assert.deepEqual(calls, ['show', 'hide', 'show'], 'one toast left keeps the column')
  })
})

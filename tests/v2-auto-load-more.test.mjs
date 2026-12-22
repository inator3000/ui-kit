import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, settle } from './support/dom.mjs'

// A v2 AutoLoadMore on a pager: without an IntersectionObserver the "Load
// more" button is shown and nothing loads by itself; a press asks the
// pager once (not while a page loads); a loading page is said in a status;
// a failed page is an alert with a "Try again" that asks again; past the
// last page the row is empty. How the observer asks as the row nears is
// the composable's own test (page-auto-load.test.mjs, shared with the
// root) and the browser test. The pager here is plain getters, as an
// application's store would offer.
const { AutoLoadMore } = await loadModule('/dist/v2.js')
const { h, reactive, createApp, nextTick } = await import('vue')
after(closeDom)

let mounted
let savedObserver
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  if (savedObserver !== undefined) {
    globalThis.IntersectionObserver = savedObserver
    window.IntersectionObserver = savedObserver
    savedObserver = undefined
  }
  await settle()
})

function withoutObserver() {
  savedObserver = globalThis.IntersectionObserver
  globalThis.IntersectionObserver = undefined
  window.IntersectionObserver = undefined
}

function pagerOf(state) {
  return {
    hasMore: () => state.hasMore,
    canAppend: () => state.hasMore && !state.loading,
    loadingMore: () => state.loading,
    loadMoreError: () => state.error,
    append() {
      state.appends += 1
      state.loading = true
    },
  }
}

function mountMore(pager, props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(AutoLoadMore, { pager, ...props }) })
  app.mount(root)
  return { unmount() { app.unmount(); root.remove() } }
}

const row = () => document.querySelector('.ik-auto-load')
const status = () => document.querySelector('.ik-auto-load [role="status"]')

test('without an IntersectionObserver the button is shown, loads on a press, says so while the page loads, and asks for nothing while it does', async () => {
  withoutObserver()
  const state = reactive({ hasMore: true, loading: false, error: null, appends: 0 })
  mounted = mountMore(pagerOf(state))
  await settle()
  const more = button('Load more')
  assert.ok(more, 'the button')
  assert.equal(more.classList.contains('ik-auto-load__button--quiet'), false, 'shown, not kept for the keyboard alone')
  assert.ok(row().classList.contains('ik-auto-load--shown'))
  assert.equal(state.appends, 0, 'nothing loads by itself')
  more.click()
  await settle()
  assert.equal(state.appends, 1)
  assert.equal(status().textContent.trim(), 'Loading more…', 'said to a screen reader')
  assert.equal(document.querySelector('.ik-auto-load__loading').textContent.trim(), 'Loading more…')
  assert.equal(more.getAttribute('aria-disabled'), 'true', 'the button stands, inert, so focus stays on it')
  more.click()
  await settle()
  assert.equal(state.appends, 1, 'a second press while the page loads asks for nothing')
  state.loading = false
  await settle()
  assert.equal(status().textContent.trim(), '')
  assert.equal(more.getAttribute('aria-disabled'), null)
})

test('a failed page is an alert and a Try again that asks again; past the last page the row is empty', async () => {
  withoutObserver()
  const state = reactive({ hasMore: true, loading: false, error: null, appends: 0 })
  mounted = mountMore(pagerOf(state), { retryLabel: 'Once more', label: 'More' })
  await settle()
  assert.ok(button('More'), 'the label from the prop')
  state.error = 'The server is away'
  await settle()
  assert.equal(document.querySelector('.ik-auto-load [role="alert"]').textContent.trim(), 'The server is away')
  const retry = button('Once more')
  assert.ok(retry, 'Try again in the button\'s place')
  assert.equal(retry, document.querySelector('.ik-auto-load__button'), 'the same button, so focus stays on it')
  retry.click()
  await settle()
  assert.equal(state.appends, 1, 'a retry asks')
  state.error = null
  state.loading = false
  state.hasMore = false
  await settle()
  assert.equal(document.querySelector('.ik-auto-load__button'), null, 'no button past the last page')
  assert.equal(document.querySelector('.ik-auto-load [role="alert"]'), null)
  assert.equal(row().classList.contains('ik-auto-load--shown'), false, 'and no height')
})

test('with an observer the button is kept for the keyboard: quiet until focused, and a press loads', async () => {
  const state = reactive({ hasMore: true, loading: false, error: null, appends: 0 })
  mounted = mountMore(pagerOf(state))
  await settle()
  await nextTick()
  const more = button('Load more')
  assert.ok(more)
  assert.equal(more.classList.contains('ik-auto-load__button--quiet'), true, 'quiet: a scroll brings the page')
  const before = state.appends
  more.click()
  await settle()
  assert.equal(state.appends, before + 1, 'a press loads')
})

test('manual: nothing loads by itself, the button shows and says which list it is', async () => {
  // An observer that reports the row in view at once, as for a short list.
  savedObserver = globalThis.IntersectionObserver
  const watching = new Set()
  class InView {
    constructor(report) { this.report = report }
    observe(target) {
      watching.add(this)
      this.report([{ isIntersecting: true, target }], this)
    }
    unobserve() {}
    disconnect() { watching.delete(this) }
  }
  globalThis.IntersectionObserver = InView
  window.IntersectionObserver = InView
  const state = reactive({ hasMore: true, loading: false, error: null, appends: 0 })
  const props = reactive({ manual: true, label: 'Show more', subject: 'events here' })
  mounted = mountMore(pagerOf(state), props)
  await settle()
  assert.equal(state.appends, 0, 'nothing loads by itself')
  const more = document.querySelector('.ik-auto-load__button')
  assert.equal(more.textContent.trim(), 'Show more')
  assert.equal(more.getAttribute('aria-label'), 'Show more: events here')
  assert.equal(more.classList.contains('ik-auto-load__button--quiet'), false, 'shown at rest')

  more.click()
  await settle()
  assert.equal(state.appends, 1)
  state.loading = false
  await settle()
  assert.equal(state.appends, 1, 'nor does the next page follow the last one')

  state.error = 'The server is away'
  await settle()
  assert.equal(more.getAttribute('aria-label'), 'Try again: events here')
  state.error = null

  props.manual = false
  await settle()
  assert.equal(state.appends, 2, 'without manual the row in view asks again')

  props.manual = true
  state.loading = false
  await settle()
  assert.equal(state.appends, 2, 'and with it again it stops asking')
  assert.equal(watching.size, 0, 'on a scroll too: nothing watches the row')
  assert.equal(more.classList.contains('ik-auto-load__button--quiet'), false)
})

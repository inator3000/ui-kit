// AutoLoadMore / usePageAutoLoad: a list that grows with the page scroll asks
// for its next page as its end nears, and never while a page loads, past the
// last page or after a failed one until it is retried.
import assert from 'node:assert/strict'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

const { useCursorPager, usePageAutoLoad } = await loadModule('/src/composables/index.ts')
const { default: AutoLoadMore } = await loadModule('/src/components/AutoLoadMore.vue')
// vue after dom.mjs: it reads the document globals when it is evaluated.
const { computed, h, shallowRef } = await import('vue')
useBuiltStyles()

const ITEM_PX = 100
const VIEWPORT_PX = 800

// happy-dom lays nothing out and its IntersectionObserver never reports. The
// page here is a column of ITEM_PX items with the sentinel right after them,
// seen through a VIEWPORT_PX window scrolled to `layout.scrollY`; the observer
// reports as a browser's does: once after observe(), then on every crossing of
// the viewport's bottom edge pushed down by the rootMargin.
const layout = { scrollY: 0, hidden: false }
const observers = new Set()

class FakeIntersectionObserver {
  constructor(callback, options = {}) {
    this.callback = callback
    // "0px 0px <bottom>px 0px"
    this.bottomMargin = Number.parseFloat(String(options.rootMargin ?? '0px').split(/\s+/)[2] ?? '0')
    this.targets = new Map()
    observers.add(this)
  }

  intersecting() {
    if (layout.hidden) return false
    const top = document.querySelectorAll('.item').length * ITEM_PX - layout.scrollY
    return top <= VIEWPORT_PX + this.bottomMargin
  }

  observe(target) {
    this.targets.set(target, null)
    // Measured when the browser renders next, not when observe() is called.
    setTimeout(() => {
      if (!this.targets.has(target)) return
      const isIntersecting = this.intersecting()
      this.targets.set(target, isIntersecting)
      this.callback([{ target, isIntersecting }], this)
    }, 0)
  }

  unobserve(target) { this.targets.delete(target) }
  disconnect() { this.targets.clear(); observers.delete(this) }

  /** What a browser does on scroll or layout: report the targets that crossed. */
  update() {
    for (const [target, was] of this.targets) {
      const now = this.intersecting()
      if (now === was) continue
      this.targets.set(target, now)
      this.callback([{ target, isIntersecting: now }], this)
    }
  }
}

const nativeObserver = globalThis.IntersectionObserver
function installObserver(Observer) {
  globalThis.IntersectionObserver = Observer
  window.IntersectionObserver = Observer
}
installObserver(FakeIntersectionObserver)

after(async () => {
  installObserver(nativeObserver)
  await closeDom()
})

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  layout.scrollY = 0
  layout.hidden = false
  installObserver(FakeIntersectionObserver)
  await settle()
})

/** A server with `total` items in pages of `pageSize`; `fail(cursor)` fails a page. */
function server({ total, pageSize = 5, fail = () => false }) {
  const requests = []
  async function fetchPage(cursor) {
    requests.push(cursor)
    if (fail(cursor)) throw new Error('Could not load more titles')
    const start = cursor === null ? 0 : Number(cursor)
    const end = Math.min(total, start + pageSize)
    const items = Array.from({ length: end - start }, (_, index) => ({ id: start + index }))
    return { items, next_cursor: end < total ? String(end) : null, has_more: end < total }
  }
  return { requests, fetchPage }
}

/** An application page: the items of a cursor pager, then AutoLoadMore. */
function renderFeed(backend, props = {}) {
  const state = {}
  const Feed = {
    setup() {
      const pager = useCursorPager({ fetchPage: backend.fetchPage })
      Object.assign(state, { pager })
      void pager.reset()
      return () => h('main', [
        ...pager.items.value.map(item => h('article', { class: 'item', key: item.id }, `Title ${item.id}`)),
        h(AutoLoadMore, { pager, ...props }),
      ])
    },
  }
  mounted = mount(Feed)
  return state
}

async function scrollTo(y) {
  layout.scrollY = y
  for (const observer of observers) observer.update()
  await settle()
}

const items = () => document.querySelectorAll('.item').length
const status = () => document.querySelector('[role="status"]')?.textContent.trim()
const alert = () => document.querySelector('[role="alert"]')?.textContent.trim()
function visuallyHidden(element) {
  const style = getComputedStyle(element)
  return style.position === 'absolute' && style.clipPath === 'inset(50%)'
}

test('pages load without a scroll until the list reaches past the look-ahead', async () => {
  // 600px look-ahead under an 800px window: 5 items (500px) and 10 (1000px)
  // end within 1400px, 15 (1500px) reach past it.
  const backend = server({ total: 100 })
  renderFeed(backend)
  await settle()

  assert.deepEqual(backend.requests, [null, '5', '10'])
  assert.equal(items(), 15)
})

test('scrolling near the end loads the next page once', async () => {
  const backend = server({ total: 100 })
  renderFeed(backend)
  await settle()
  assert.equal(backend.requests.length, 3)

  await scrollTo(50) // the end is 1450px below the top of the window: not yet
  assert.equal(backend.requests.length, 3)

  await scrollTo(150) // 1350px: within reach
  await scrollTo(160)
  assert.deepEqual(backend.requests.slice(3), ['15'])
  assert.equal(items(), 20)
})

test('the look-ahead follows aheadPx', async () => {
  const backend = server({ total: 100 })
  renderFeed(backend, { aheadPx: 0 })
  await settle()
  // 5 items (500px) end inside the 800px window, 10 (1000px) below it.
  assert.deepEqual(backend.requests, [null, '5'])

  await scrollTo(199)
  assert.equal(backend.requests.length, 2)
  await scrollTo(200)
  assert.deepEqual(backend.requests, [null, '5', '10'])
})

test('nothing is requested past the last page and the row empties', async () => {
  const backend = server({ total: 7 })
  renderFeed(backend)
  await settle()

  await scrollTo(1000)

  assert.deepEqual(backend.requests, [null, '5'])
  assert.equal(items(), 7)
  assert.equal(button('Load more'), undefined)
})

test('a failed page shows a retry, stops auto-load until it is retried, then resumes', async () => {
  let failing = true
  const backend = server({ total: 100, fail: cursor => failing && cursor === '10' })
  const { pager } = renderFeed(backend)
  await settle()
  assert.deepEqual(backend.requests, [null, '5', '10'])
  assert.equal(alert(), 'Could not load more titles')
  const retry = button('Try again')
  assert.ok(retry, 'a "Try again" button')
  assert.equal(visuallyHidden(retry), false, 'the retry is visible')
  assert.equal(retry.disabled, false, 'and focusable')

  await scrollTo(100)
  await scrollTo(0)
  await scrollTo(150)
  await settle()
  assert.equal(backend.requests.length, 3, 'scrolling does not poll a failing server')

  failing = false
  retry.focus()
  retry.click()
  await settle()
  // The retried page brings 15 items: still within reach, so one more follows.
  assert.deepEqual(backend.requests.slice(3), ['10', '15'])
  assert.equal(items(), 20)
  assert.equal(pager.loadMoreError.value, null)
  assert.equal(alert(), undefined)
  // The same button, now "Load more", keeps the keyboard focus.
  assert.equal(document.activeElement, button('Load more'))
})

test('the keyboard reaches a "Load more" button that loads the next page, and the status says so', async () => {
  let release
  const backend = server({ total: 100 })
  const gated = {
    requests: backend.requests,
    async fetchPage(cursor) {
      if (cursor === '15') await new Promise((resolve) => { release = resolve })
      return backend.fetchPage(cursor)
    },
  }
  renderFeed(gated)
  await settle()
  assert.equal(items(), 15)

  const more = button('Load more')
  assert.ok(more, 'a "Load more" button')
  assert.equal(more.disabled, false, 'in the Tab order')
  assert.equal(visuallyHidden(more), true, 'out of sight until the keyboard reaches it')
  assert.equal(status(), '')

  more.focus()
  more.click()
  await settle()
  assert.equal(status(), 'Loading more…')
  assert.equal(more.getAttribute('aria-disabled'), 'true')
  more.click() // a second press while the page loads asks for nothing
  await settle()

  release()
  await settle()
  assert.deepEqual(backend.requests, [null, '5', '10', '15'])
  assert.equal(items(), 20)
  assert.equal(status(), '')
  assert.equal(document.activeElement, more)
})

test('without IntersectionObserver the "Load more" button is shown and nothing loads by itself', async () => {
  installObserver(undefined)
  const backend = server({ total: 100 })
  renderFeed(backend)
  await settle()
  assert.deepEqual(backend.requests, [null])

  const more = button('Load more')
  assert.equal(visuallyHidden(more), false)
  more.click()
  await settle()
  assert.deepEqual(backend.requests, [null, '5'])
})

test('a hidden list loads only its first page until it is shown and checked', async () => {
  layout.hidden = true
  const backend = server({ total: 100 })
  let autoLoad
  const Feed = {
    setup() {
      const pager = useCursorPager({ fetchPage: backend.fetchPage })
      autoLoad = usePageAutoLoad(pager)
      void pager.reset()
      return () => h('main', [
        ...pager.items.value.map(item => h('article', { class: 'item', key: item.id })),
        h('div', { ref: autoLoad.sentinel }),
      ])
    },
  }
  mounted = mount(Feed)
  await settle()
  assert.deepEqual(backend.requests, [null])

  layout.hidden = false
  autoLoad.check()
  await settle()
  assert.deepEqual(backend.requests, [null, '5', '10'])
})

test('a pager of numbered pages fits through getters', async () => {
  const requests = []
  const Feed = {
    setup() {
      const pages = shallowRef([])
      const totalPages = 3
      const loading = shallowRef(false)
      const error = shallowRef(null)
      async function next() {
        loading.value = true
        const page = pages.value.length + 1
        requests.push(page)
        await Promise.resolve()
        pages.value = [...pages.value, Array.from({ length: 4 }, (_, index) => `${page}-${index}`)]
        loading.value = false
      }
      const hasMore = computed(() => pages.value.length < totalPages)
      void next()
      return () => h('main', [
        ...pages.value.flat().map(id => h('article', { class: 'item', key: id })),
        h(AutoLoadMore, {
          pager: {
            hasMore: () => hasMore.value,
            canAppend: () => hasMore.value && !loading.value,
            loadingMore: loading,
            loadMoreError: error,
            append: next,
          },
        }),
      ])
    },
  }
  mounted = mount(Feed)
  await settle()
  // Every page is 400px; 1400px of reach takes all three.
  assert.deepEqual(requests, [1, 2, 3])
  assert.equal(items(), 12)
})

// AutoLoadMore / usePageAutoLoad: a list that grows with the page scroll asks
// for its next page as its end nears, and never while a page loads, past the
// last page or after a failed one until it is retried.
import assert from './support/assert.mjs'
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
// the root's bottom edge pushed down by the rootMargin. With `layout.box` the
// list scrolls inside a VIEWPORT_PX box (as in the kit's app layouts): the
// rootMargin stretches only the observer's root, so an observer rooted at the
// viewport sees the sentinel clipped at the box's edge, without look-ahead.
// With `layout.wrapper` the list sits in an `overflow-x: hidden` wrapper,
// whose overflow-y CSS computes to `auto`, but which grows with the list: as
// a root it would hold the sentinel at any length.
const layout = { scrollY: 0, hidden: false, box: false, wrapper: false }
const listHeight = () => document.querySelectorAll('.item').length * ITEM_PX

// The heights of the two boxes, which happy-dom does not lay out.
function inheritedDescriptor(prototype, name) {
  for (let owner = prototype; owner; owner = Object.getPrototypeOf(owner)) {
    const descriptor = Object.getOwnPropertyDescriptor(owner, name)
    if (descriptor) return descriptor
  }
  return undefined
}
const patched = ['scrollHeight', 'clientHeight'].map((name) => {
  const own = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, name)
  const original = inheritedDescriptor(window.HTMLElement.prototype, name)
  Object.defineProperty(window.HTMLElement.prototype, name, {
    configurable: true,
    get() {
      if (this.classList?.contains('wrapper')) return listHeight()
      if (this.classList?.contains('scroll-box')) {
        return name === 'clientHeight' ? VIEWPORT_PX : Math.max(VIEWPORT_PX, listHeight())
      }
      return original?.get?.call(this) ?? 0
    },
  })
  return [name, own]
})
const observers = new Set()

class FakeIntersectionObserver {
  constructor(callback, options = {}) {
    this.callback = callback
    // "0px 0px <bottom>px 0px"
    this.bottomMargin = Number.parseFloat(String(options.rootMargin ?? '0px').split(/\s+/)[2] ?? '0')
    this.root = options.root ?? null
    this.targets = new Map()
    observers.add(this)
  }

  intersecting() {
    if (layout.hidden) return false
    // An unbounded root holds everything in it.
    if (this.root?.classList.contains('wrapper')) return true
    const top = listHeight() - layout.scrollY
    const box = layout.box ? document.querySelector('.scroll-box') : null
    if (box && this.root !== box) return top <= VIEWPORT_PX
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
  for (const [name, original] of patched) {
    if (original) Object.defineProperty(window.HTMLElement.prototype, name, original)
    else delete window.HTMLElement.prototype[name]
  }
  await closeDom()
})

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  layout.scrollY = 0
  layout.hidden = false
  layout.box = false
  layout.wrapper = false
  installObserver(FakeIntersectionObserver)
  await settle()
})

/**
 * A server with `total` items in pages of `pageSize`; `fail(cursor)` fails a
 * page, `empty(cursor)` answers one with no items (and more to come).
 */
function server({ total, pageSize = 5, fail = () => false, empty = () => false }) {
  const requests = []
  async function fetchPage(cursor) {
    requests.push(cursor)
    if (fail(cursor)) throw new Error('Could not load more titles')
    const start = cursor === null ? 0 : Number(cursor)
    const end = Math.min(total, start + pageSize)
    const items = empty(cursor) ? [] : Array.from({ length: end - start }, (_, index) => ({ id: start + index }))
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
      return () => {
        const page = h('main', [
          ...pager.items.value.map(item => h('article', { class: 'item', key: item.id }, `Title ${item.id}`)),
          h(AutoLoadMore, { pager, ...props }),
        ])
        if (layout.wrapper) {
          return h('div', { class: 'wrapper', style: 'overflow-x: hidden; overflow-y: auto' }, page)
        }
        if (!layout.box) return page
        return h('div', { class: 'scroll-box', style: 'overflow-y: auto' }, h('section', page))
      }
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

test('inside a scrolling box the look-ahead counts from the box, not the viewport', async () => {
  layout.box = true
  const backend = server({ total: 100 })
  renderFeed(backend)
  await settle()

  assert.deepEqual(backend.requests, [null, '5', '10'])
  await scrollTo(150)
  assert.deepEqual(backend.requests.slice(3), ['15'])
})

test('a wrapper that only hides horizontal overflow is not taken for the scrolling box', async () => {
  layout.wrapper = true
  const backend = server({ total: 100 })
  renderFeed(backend)
  await settle()

  assert.deepEqual(backend.requests, [null, '5', '10'], 'the window scroll stays the reference')
  await scrollTo(150)
  assert.deepEqual(backend.requests.slice(3), ['15'])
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

test('the keyboard reaches a "Load more" button that loads the next page, and the status says so', async (t) => {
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
  t.after(() => release?.())
  assert.equal(status(), 'Loading more…')
  // A busy ancestor would let a screen reader hold the message back until
  // loading ends, when it is empty again.
  const busy = document.querySelector('[role="status"]').closest('[aria-busy="true"]')
  assert.equal(busy === null, true, 'no busy element around the status')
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

/** A pager of numbered pages whose append() asks every time it is called. */
function numberedPager({ totalPages = 5, perPage = 4 } = {}) {
  const requests = []
  const pages = shallowRef([])
  const loading = shallowRef(false)
  const gates = []
  async function next() {
    loading.value = true
    const page = pages.value.length + 1
    requests.push(page)
    await new Promise((resolve) => { gates.push(resolve) })
    pages.value = [...pages.value, Array.from({ length: perPage }, (_, index) => `${page}-${index}`)]
    loading.value = false
  }
  const hasMore = computed(() => pages.value.length < totalPages)
  return {
    requests,
    pages,
    release: () => { for (const open of gates.splice(0)) open() },
    pager: {
      hasMore: () => hasMore.value,
      canAppend: () => hasMore.value && !loading.value,
      loadingMore: loading,
      loadMoreError: () => null,
      append: next,
    },
  }
}

test('a second press while a page loads asks for nothing, even from a pager without its own guard', async (t) => {
  installObserver(undefined)
  const numbered = numberedPager()
  numbered.pages.value = [['1-0']]
  mounted = mount({
    render: () => h('main', [h(AutoLoadMore, { pager: numbered.pager })]),
  })
  await settle()

  const more = button('Load more')
  more.click()
  await settle()
  more.click()
  more.click()
  t.after(numbered.release)
  await settle()
  assert.deepEqual(numbered.requests, [2])

  numbered.release()
  await settle()
  assert.deepEqual(numbered.requests, [2])
})

test('a pager swapped in is the one that loads', async () => {
  const first = server({ total: 100 })
  const second = server({ total: 100 })
  const showSecond = shallowRef(false)
  mounted = mount({
    setup() {
      const pagerA = useCursorPager({ fetchPage: first.fetchPage })
      const pagerB = useCursorPager({ fetchPage: second.fetchPage })
      void pagerA.reset()
      void pagerB.reset()
      return () => {
        const shown = showSecond.value ? pagerB : pagerA
        return h('main', [
          ...shown.items.value.map(item => h('article', { class: 'item', key: item.id })),
          h(AutoLoadMore, { pager: shown }),
        ])
      }
    },
  })
  await settle()
  assert.deepEqual(first.requests, [null, '5', '10'])
  assert.deepEqual(second.requests, [null])

  // The second list shows its first 5 items: short of the screen.
  showSecond.value = true
  await settle()
  assert.deepEqual(second.requests, [null, '5', '10'])
  assert.deepEqual(first.requests, [null, '5', '10'])

  await scrollTo(150)
  assert.deepEqual(second.requests.slice(3), ['15'])
  assert.equal(first.requests.length, 3)
})

test('a changed ahead-px is followed', async () => {
  const backend = server({ total: 100 })
  const ahead = shallowRef(0)
  mounted = mount({
    setup() {
      const pager = useCursorPager({ fetchPage: backend.fetchPage })
      void pager.reset()
      return () => h('main', [
        ...pager.items.value.map(item => h('article', { class: 'item', key: item.id })),
        h(AutoLoadMore, { pager, aheadPx: ahead.value }),
      ])
    },
  })
  await settle()
  assert.deepEqual(backend.requests, [null, '5'])

  ahead.value = 600
  await settle()
  assert.deepEqual(backend.requests, [null, '5', '10'])
})

test('a page that adds nothing pauses auto-load and shows "Load more"; a press resumes', async () => {
  // The pages after 5 come back empty (all filtered out) while more follow.
  let emptyPages = true
  const backend = server({ total: 100, empty: cursor => emptyPages && cursor !== null && Number(cursor) >= 5 })
  const { pager } = renderFeed(backend)
  await settle()
  assert.deepEqual(backend.requests, [null, '5'], 'one empty page, then no more by itself')
  assert.equal(pager.items.value.length, 5)

  await scrollTo(10)
  await scrollTo(0)
  assert.equal(backend.requests.length, 2, 'nor by scrolling')
  const more = button('Load more')
  assert.equal(visuallyHidden(more), false, 'the button shows')

  emptyPages = false
  more.click()
  await settle()
  // The press brings 5 items; auto-load is back and fills the screen.
  assert.deepEqual(backend.requests.slice(2), ['10', '15'])
  assert.equal(pager.items.value.length, 15)
  assert.equal(visuallyHidden(button('Load more')), true)
})

test('a new search after a pause loads by itself again', async () => {
  // Search "a" has an empty second page; search "b" has none.
  let term = 'a'
  const backend = server({ total: 100, empty: cursor => term === 'a' && cursor === '5' })
  const { pager } = renderFeed(backend)
  await settle()
  assert.deepEqual(backend.requests, [null, '5'])

  term = 'b'
  await pager.reset()
  await settle()
  assert.deepEqual(backend.requests.slice(2), [null, '5', '10'])
  assert.equal(pager.items.value.length, 15)
  assert.equal(visuallyHidden(button('Load more')), true)
})

// A new search must not inherit the count of the page asked for before it.
for (const [name, aBehaviour] of [
  ['after the last page of the old one', { total: 7 }],
  ['while a page of the old one is on its way', { hangAt: '5' }],
  ['after a failed page of the old one', { failAt: '5' }],
]) {
  test(`a new search ${name} loads by itself`, async (t) => {
    let term = 'a'
    let release
    const requests = []
    const fetchPage = async (cursor) => {
      requests.push(`${term}:${cursor}`)
      const total = term === 'a' ? (aBehaviour.total ?? 100) : 100
      if (term === 'a' && cursor === aBehaviour.hangAt) await new Promise((resolve) => { release = resolve })
      if (term === 'a' && cursor === aBehaviour.failAt) throw new Error('Could not load more titles')
      const start = cursor === null ? 0 : Number(cursor)
      const end = Math.min(total, start + 5)
      const items = Array.from({ length: end - start }, (_, index) => ({ id: `${term}${start + index}` }))
      return { items, next_cursor: end < total ? String(end) : null, has_more: end < total }
    }
    t.after(() => release?.())
    const { pager } = renderFeed({ requests, fetchPage })
    await settle()
    assert.deepEqual(requests, ['a:null', 'a:5'])

    term = 'b'
    await pager.reset()
    await settle()
    assert.deepEqual(requests.slice(2), ['b:null', 'b:5', 'b:10'])
    assert.equal(pager.items.value.length, 15)
  })
}

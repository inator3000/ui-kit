import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
})
const { useCursorPager } = await vite.ssrLoadModule('/src/v2/composables/useCursorPager.ts')
const { ApiError } = await vite.ssrLoadModule('/src/v2/api/error.ts')
after(() => vite.close())

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, reject, resolve }
}

test('useCursorPager resets, appends, and delegates domain item merging', async () => {
  const calls = []
  const pages = new Map([
    [null, { items: [{ id: 'a' }, { id: 'b' }], next_cursor: 'page-2', has_more: true }],
    ['page-2', { items: [{ id: 'b' }, { id: 'c' }], next_cursor: null, has_more: false }],
  ])
  const pager = useCursorPager({
    fetchPage(cursor, context) {
      calls.push({ cursor, context })
      return Promise.resolve(pages.get(cursor))
    },
    mergeItems(current, incoming) {
      return [...new Map([...current, ...incoming].map(item => [item.id, item])).values()]
    },
  })

  assert.equal(pager.loaded.value, false)
  assert.equal(pager.canAppend.value, false)
  assert.equal(pager.total.value, null)

  const reset = await pager.reset()
  assert.equal(reset.status, 'applied')
  assert.deepEqual(pager.items.value, [{ id: 'a' }, { id: 'b' }])
  assert.equal(pager.loaded.value, true)
  assert.equal(pager.nextCursor.value, 'page-2')
  assert.equal(pager.hasMore.value, true)
  assert.equal(pager.canAppend.value, true)

  const appended = await pager.append()
  assert.equal(appended.status, 'applied')
  assert.deepEqual(pager.items.value, [{ id: 'a' }, { id: 'b' }, { id: 'c' }])
  assert.equal(pager.nextCursor.value, null)
  assert.equal(pager.hasMore.value, false)
  assert.equal(pager.total.value, null)
  assert.equal(pager.canAppend.value, false)
  assert.deepEqual(calls.map(call => [call.cursor, call.context.phase]), [
    [null, 'reset'],
    ['page-2', 'append'],
  ])
  assert.equal(calls.every(call => call.context.signal instanceof AbortSignal), true)

  assert.deepEqual(await pager.append(), { status: 'skipped', reason: 'complete' })
})

test('useCursorPager retains an opt-in total across uncounted continuation pages', async () => {
  const pages = new Map([
    [null, {
      items: ['first'],
      next_cursor: 'page-2',
      has_more: true,
      total: 113,
    }],
    ['page-2', {
      items: ['second'],
      next_cursor: 'page-3',
      has_more: true,
      total: null,
    }],
    ['page-3', {
      items: ['third'],
      next_cursor: null,
      has_more: false,
    }],
  ])
  const pager = useCursorPager({
    fetchPage(cursor) {
      return Promise.resolve(pages.get(cursor))
    },
  })

  assert.equal((await pager.reset()).status, 'applied')
  assert.equal(pager.total.value, 113)

  assert.equal((await pager.append()).status, 'applied')
  assert.equal(pager.total.value, 113)

  assert.equal((await pager.append()).status, 'applied')
  assert.equal(pager.total.value, 113)
  assert.deepEqual(pager.items.value, ['first', 'second', 'third'])

  pager.clear()
  assert.equal(pager.total.value, null)
})

test('useCursorPager returns each extended page without erasing domain metadata', async () => {
  const firstPage = {
    items: ['first'],
    next_cursor: 'page-2',
    has_more: true,
    dashboard: { average: 8.5 },
    scope: 'personal',
  }
  const secondPage = {
    items: ['second'],
    next_cursor: null,
    has_more: false,
    dashboard: { average: 9 },
    scope: 'shared',
  }
  const pager = useCursorPager({
    fetchPage(cursor) {
      return Promise.resolve(cursor === null ? firstPage : secondPage)
    },
  })

  const reset = await pager.reset()
  assert.equal(reset.status, 'applied')
  assert.equal(reset.page, firstPage)
  assert.deepEqual(reset.page.dashboard, { average: 8.5 })

  const append = await pager.append()
  assert.equal(append.status, 'applied')
  assert.equal(append.page, secondPage)
  assert.equal(append.page.scope, 'shared')
})

test('a failed counted reset cannot leave a total from an older scope', async () => {
  const failedReset = deferred()
  let resetCalls = 0
  const pager = useCursorPager({
    fetchPage() {
      resetCalls += 1
      if (resetCalls === 1) {
        return Promise.resolve({
          items: ['old'],
          next_cursor: null,
          has_more: false,
          total: 8,
        })
      }
      return failedReset.promise
    },
  })

  assert.equal((await pager.reset()).status, 'applied')
  assert.equal(pager.total.value, 8)

  const resultPromise = pager.reset()
  assert.equal(pager.total.value, null)
  failedReset.reject(new Error('new scope unavailable'))

  assert.equal((await resultPromise).status, 'failed')
  assert.equal(pager.total.value, null)
  assert.deepEqual(pager.items.value, ['old'])
})

test('useCursorPager shares an append request and leaves its cursor retryable after failure', async () => {
  const appendRequest = deferred()
  let appendCalls = 0
  const pager = useCursorPager({
    fetchPage(cursor) {
      if (cursor === null) {
        return Promise.resolve({ items: ['first'], next_cursor: 'next', has_more: true })
      }
      appendCalls += 1
      return appendRequest.promise
    },
  })

  await pager.reset()
  const first = pager.append()
  const second = pager.append()
  assert.equal(first, second)
  assert.equal(pager.loadingMore.value, true)
  assert.equal(pager.canAppend.value, false)

  const failure = new Error('network unavailable')
  appendRequest.reject(failure)
  const result = await first
  assert.equal(result.status, 'failed')
  assert.equal(result.error, failure)
  assert.equal(appendCalls, 1)
  assert.equal(pager.loadingMore.value, false)
  assert.equal(pager.hasMore.value, true)
  assert.equal(pager.nextCursor.value, 'next')
  assert.equal(pager.loadMoreError.value, 'network unavailable')
  assert.equal(pager.canAppend.value, true)
})

test('useCursorPager rejects repeated cursor cycles without appending a partial page', async () => {
  const pager = useCursorPager({
    fetchPage(cursor) {
      if (cursor === null) {
        return Promise.resolve({ items: ['first'], next_cursor: 'page-a', has_more: true })
      }
      if (cursor === 'page-a') {
        return Promise.resolve({ items: ['second'], next_cursor: 'page-b', has_more: true })
      }
      return Promise.resolve({ items: ['cycle-page'], next_cursor: 'page-a', has_more: true })
    },
  })

  await pager.reset()
  assert.equal((await pager.append()).status, 'applied')
  const cycle = await pager.append()

  assert.equal(cycle.status, 'failed')
  assert.deepEqual(pager.items.value, ['first', 'second'])
  assert.equal(pager.hasMore.value, false)
  assert.equal(pager.nextCursor.value, null)
  assert.match(pager.loadMoreError.value, /requires a new next_cursor "page-a"/)
})

test('a reset aborts and invalidates stale reset and append responses', async () => {
  const firstReset = deferred()
  const staleAppend = deferred()
  const freshReset = deferred()
  const latestReset = deferred()
  const contexts = []
  let resetCalls = 0
  const pager = useCursorPager({
    fetchPage(cursor, context) {
      contexts.push({ cursor, context })
      if (cursor === 'old-next') return staleAppend.promise
      resetCalls += 1
      return [firstReset, freshReset, latestReset][resetCalls - 1].promise
    },
  })

  const staleResetPromise = pager.reset()
  await Promise.resolve()
  const freshResetPromise = pager.reset()
  await Promise.resolve()
  assert.equal(contexts[0].context.signal.aborted, true)
  freshReset.resolve({
    items: ['old'],
    next_cursor: 'old-next',
    has_more: true,
    total: 8,
  })
  firstReset.resolve({
    items: ['never-applied'],
    next_cursor: null,
    has_more: false,
    total: 999,
  })
  assert.equal((await staleResetPromise).status, 'stale')
  assert.equal((await freshResetPromise).status, 'applied')
  assert.equal(pager.total.value, 8)

  const appendPromise = pager.append()
  await Promise.resolve()
  const latestResetPromise = pager.reset()
  assert.equal(pager.total.value, null)
  assert.equal(contexts.find(call => call.cursor === 'old-next').context.signal.aborted, true)
  staleAppend.resolve({
    items: ['stale-append'],
    next_cursor: null,
    has_more: false,
    total: 500,
  })
  latestReset.resolve({
    items: ['latest'],
    next_cursor: null,
    has_more: false,
    total: 1,
  })

  assert.equal((await appendPromise).status, 'stale')
  assert.equal((await latestResetPromise).status, 'applied')
  assert.deepEqual(pager.items.value, ['latest'])
  assert.equal(pager.total.value, 1)
})

test('clear aborts pending work and restores the empty pager state', async () => {
  const request = deferred()
  let signal
  const pager = useCursorPager({
    fetchPage(_cursor, context) {
      signal = context.signal
      return request.promise
    },
  })

  const resultPromise = pager.reset()
  await Promise.resolve()
  pager.clear()
  assert.equal(signal.aborted, true)
  request.resolve({ items: ['stale'], next_cursor: null, has_more: false })

  assert.equal((await resultPromise).status, 'stale')
  assert.deepEqual(pager.items.value, [])
  assert.equal(pager.loaded.value, false)
  assert.equal(pager.loading.value, false)
  assert.equal(pager.loadError.value, null)
  assert.equal(pager.total.value, null)
})

// Familyinator audit 2026-10-22 (C-P3-8): the default copy of a page that
// never reached the server is the kit's, not the browser's "Failed to fetch".
test('useCursorPager words a failed request without the browser\'s text', async () => {
  const pager = useCursorPager({
    fetchPage: async () => { throw new TypeError('Failed to fetch') },
  })
  await pager.reset()
  assert.equal(pager.loadError.value, 'Couldn’t reach the service. Check the connection and try again.')
})

// backend-kit's answer to a cursor of another listing: 400 with a `cursor_*` code.
const refused = (code = 'cursor_query_mismatch', status = 400) => {
  const detail = { code, message: 'The page cursor is invalid or belongs to another listing' }
  return new ApiError(new Response(null, { status }), detail.message, { detail }, 'GET')
}

// A listing whose first page names a new cursor each time and whose next pages
// are answered by `answers` in turn.
const refusingListing = (answers) => {
  const calls = []
  let firsts = 0
  const pager = useCursorPager({
    fetchPage(cursor) {
      calls.push(cursor)
      if (cursor === null) {
        firsts += 1
        return Promise.resolve({ items: [`first ${firsts}`], next_cursor: `next ${firsts}`, has_more: true })
      }
      const answer = answers.shift()
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)
    },
  })
  return { calls, pager }
}

test('a page cursor the server refuses starts the list over from its first page', async () => {
  const { calls, pager } = refusingListing([refused(), { items: ['second'], next_cursor: null, has_more: false }])

  await pager.reset()
  const result = await pager.append()

  assert.equal(result.status, 'applied')
  assert.deepEqual(calls, [null, 'next 1', null])
  assert.deepEqual(pager.items.value, ['first 2'])
  assert.equal(pager.loadMoreError.value, null)
  assert.equal(pager.loadError.value, null)
  assert.equal(pager.nextCursor.value, 'next 2')
  assert.equal(pager.canAppend.value, true)

  assert.equal((await pager.append()).status, 'applied')
  assert.deepEqual(pager.items.value, ['first 2', 'second'])
})

test('a list refused its cursor again says so once, and Try again starts it over', async () => {
  const { calls, pager } = refusingListing([refused(), refused('cursor_sort_mismatch')])

  await pager.reset()
  await pager.append()
  const again = await pager.append()

  // Started over once, not round and round.
  assert.equal(again.status, 'failed')
  assert.deepEqual(calls, [null, 'next 1', null, 'next 2'])
  assert.equal(pager.loadMoreError.value, 'The page cursor is invalid or belongs to another listing')
  assert.deepEqual(pager.items.value, ['first 2'])

  // The refused cursor is never sent again: trying again is a first page.
  await pager.append()
  assert.deepEqual(calls, [null, 'next 1', null, 'next 2', null])
  assert.deepEqual(pager.items.value, ['first 3'])
  assert.equal(pager.loadMoreError.value, null)
})

test('a failure that is not a refused cursor keeps the list and its cursor', async () => {
  for (const failure of [refused('query_invalid', 422), refused('internal', 500), refused('not_found', 400)]) {
    const { calls, pager } = refusingListing([failure])
    await pager.reset()
    const result = await pager.append()
    assert.equal(result.status, 'failed')
    assert.deepEqual(calls, [null, 'next 1'])
    assert.deepEqual(pager.items.value, ['first 1'])
    assert.equal(pager.nextCursor.value, 'next 1')
  }
})

test('restartOnRefusedCursor: false leaves a refused cursor to the page', async () => {
  const calls = []
  const pager = useCursorPager({
    restartOnRefusedCursor: false,
    fetchPage(cursor) {
      calls.push(cursor)
      return cursor === null
        ? Promise.resolve({ items: ['first'], next_cursor: 'next', has_more: true })
        : Promise.reject(refused())
    },
  })
  await pager.reset()
  assert.equal((await pager.append()).status, 'failed')
  await pager.append()
  assert.deepEqual(calls, [null, 'next', 'next'])
  assert.deepEqual(pager.items.value, ['first'])
})

test('a new reset starts over again from a cursor refused after an earlier start over', async () => {
  const { calls, pager } = refusingListing([refused(), refused()])

  await pager.reset()
  await pager.append()
  // A new search: what was refused before it no longer counts.
  await pager.reset()
  const result = await pager.append()

  assert.equal(result.status, 'applied')
  assert.deepEqual(calls, [null, 'next 1', null, null, 'next 3', null])
  assert.equal(pager.loadMoreError.value, null)
  assert.deepEqual(pager.items.value, ['first 4'])
})

test('a list paged on after starting over starts over again when a later cursor is refused', async () => {
  const { calls, pager } = refusingListing([
    refused(),
    { items: ['second'], next_cursor: 'next 2b', has_more: true },
    refused(),
  ])

  await pager.reset()
  await pager.append()
  assert.equal((await pager.append()).status, 'applied')
  const result = await pager.append()

  assert.equal(result.status, 'applied')
  assert.deepEqual(calls, [null, 'next 1', null, 'next 2', 'next 2b', null])
  assert.equal(pager.loadMoreError.value, null)
  assert.deepEqual(pager.items.value, ['first 3'])
})

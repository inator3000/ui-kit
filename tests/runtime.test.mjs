import assert from 'node:assert/strict'
import test from 'node:test'

import {
  collectCursorItems,
  createAbortableRequestGate,
  createDurableMutationGate,
  createLatestRequestGate,
  createSseDecoder,
  firstQueryValue,
  installInatorRouterLifecycle,
  safeNextPath,
} from '../dist/runtime.js'


test('navigation helpers accept only same-origin relative targets', () => {
  assert.equal(firstQueryValue(['first', 'second']), 'first')
  assert.equal(firstQueryValue([null, 'second']), null)
  assert.equal(safeNextPath('/settings?q=1#token', {
    origin: 'https://inator.test',
  }), '/settings?q=1#token')
  assert.equal(safeNextPath('https://evil.test/steal', {
    origin: 'https://inator.test',
    fallback: '/safe',
  }), '/safe')
  assert.equal(safeNextPath('https://inator.test.evil.test', {
    origin: 'https://inator.test',
  }), '/')
})

test('latest and abortable request gates invalidate stale completions', () => {
  const latest = createLatestRequestGate()
  const first = latest.start()
  const second = latest.start()
  assert.equal(first.isCurrent(), false)
  assert.equal(second.isCurrent(), true)
  latest.invalidate()
  assert.equal(second.isCurrent(), false)

  const abortable = createAbortableRequestGate()
  const active = abortable.start()
  const replacement = abortable.start()
  assert.equal(active.signal.aborted, true)
  assert.equal(active.isCurrent(), false)
  assert.equal(replacement.isCurrent(), true)
  replacement.finish()
  assert.equal(replacement.isCurrent(), false)
})

test('durable mutation gate releases only its active lease', () => {
  const changes = []
  const gate = createDurableMutationGate(value => changes.push(value))
  const release = gate.begin()
  assert.equal(typeof release, 'function')
  assert.equal(gate.begin(), null)
  assert.equal(gate.isPending(), true)
  release()
  release()
  assert.equal(gate.isPending(), false)
  assert.deepEqual(changes, [true, false])
})

test('cursor collector detects cycles and enforces a page bound', async () => {
  const pages = new Map([
    [null, { items: ['a'], has_more: true, next_cursor: 'next' }],
    ['next', { items: ['b'], has_more: false, next_cursor: null }],
  ])
  assert.deepEqual(await collectCursorItems(cursor => pages.get(cursor)), ['a', 'b'])

  await assert.rejects(
    collectCursorItems(async cursor => ({
      items: [],
      has_more: true,
      next_cursor: cursor ?? 'same',
    })),
    /invalid pagination cursor/,
  )
  await assert.rejects(
    collectCursorItems(async (_cursor, { page }) => ({
      items: [page],
      has_more: true,
      next_cursor: `page-${page}`,
    }), { maxPages: 2, label: 'Test feed' }),
    /Test feed exceeded 2 pages/,
  )
})

test('SSE decoder handles split CRLF frames, comments and multi-line data', () => {
  const events = []
  const decoder = createSseDecoder(event => events.push(event))
  decoder.push(': keepalive\r')
  decoder.push('\nid: 7\r\nevent: update\r\ndata: one\r\ndata: two\r')
  decoder.push('\n\r\ndata: next\n\n')
  decoder.finish()

  assert.deepEqual(events, [
    { id: '7', event: 'update', data: 'one\ntwo' },
    { id: '7', event: null, data: 'next' },
  ])
})

test('router lifecycle shares auth redirect and title behavior', async () => {
  let guard
  let after
  let guardRemoved = false
  let afterRemoved = false
  const router = {
    beforeEach(value) {
      guard = value
      return () => { guardRemoved = true }
    },
    afterEach(value) {
      after = value
      return () => { afterRemoved = true }
    },
  }
  let authenticated = false
  let bootstrapCalls = 0
  const titleDocument = { title: '' }
  const lifecycle = installInatorRouterLifecycle({
    router,
    bootstrap: async () => { bootstrapCalls += 1 },
    isAuthenticated: () => authenticated,
    appTitle: 'Testinator3000',
    document: titleDocument,
  })
  const protectedRoute = {
    path: '/private',
    fullPath: '/private?tab=1',
    meta: { requiresAuth: true, title: 'Private' },
  }

  assert.deepEqual(await guard(protectedRoute), {
    path: '/login',
    query: { next: '/private?tab=1' },
  })
  authenticated = true
  assert.deepEqual(await guard({
    path: '/login',
    fullPath: '/login',
    meta: { public: true },
  }), { path: '/' })
  after(protectedRoute)
  assert.equal(titleDocument.title, 'Private - Testinator3000')
  assert.equal(bootstrapCalls, 2)

  lifecycle.dispose()
  assert.equal(guardRemoved, true)
  assert.equal(afterRemoved, true)
})

// Calendar days, byte sizes and cursor collections that applications computed
// by hand, each a little differently (kits audit 2026-10-12, X3, X4, X6).
import assert from './support/assert.mjs'
import test from 'node:test'

// West of UTC, so a UTC day and a local day differ in the evening; New York
// also has a 23-hour day on 2026-03-08.
process.env.TZ = 'America/New_York'

const {
  addLocalDays,
  addLocalYears,
  collectCursorPages,
  formatBytes,
  localDateKey,
  localDayRange,
  parseLocalDate,
} = await import('../dist/runtime.js')

test('localDateKey names the local day, not the UTC one', () => {
  // 21:30 in New York is already the next day in UTC.
  const evening = new Date(2026, 9, 11, 21, 30)
  assert.equal(evening.toISOString().slice(0, 10), '2026-10-12')
  assert.equal(localDateKey(evening), '2026-10-11')
  assert.equal(localDateKey(evening.getTime()), '2026-10-11')
  assert.equal(localDateKey(Number.NaN), null)
})

test('parseLocalDate reads local midnight and refuses what is not a calendar day', () => {
  const date = parseLocalDate('2026-03-01')
  assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()], [2026, 2, 1, 0])
  for (const key of ['2026-02-30', '2026-1-5', '2026-13-01', '', '2026-03-01T00:00']) {
    assert.equal(parseLocalDate(key), null, key)
  }
  assert.equal(localDateKey(parseLocalDate('2026-02-28')), '2026-02-28')
})

test('addLocalDays moves by calendar days across a month and a DST change', () => {
  assert.equal(addLocalDays('2026-01-31', 1), '2026-02-01')
  assert.equal(addLocalDays('2026-03-08', 1), '2026-03-09')
  // The 25-hour day clocks fall back on: adding 24 hours stays on it.
  assert.equal(addLocalDays('2026-11-01', 1), '2026-11-02')
  assert.equal(addLocalDays('2026-11-02', -1), '2026-11-01')
  assert.equal(addLocalDays('2026-03-01', -1), '2026-02-28')
  assert.equal(addLocalDays('nope', 1), null)
})

test('addLocalYears moves by calendar years, 29 February landing on 28 February', () => {
  assert.equal(addLocalYears('2024-11-29', 1), '2025-11-29')
  assert.equal(addLocalYears('2025-01-31', 3), '2028-01-31')
  assert.equal(addLocalYears('2024-02-29', 1), '2025-02-28')
  assert.equal(addLocalYears('2024-02-29', 4), '2028-02-29')
  assert.equal(addLocalYears('2026-03-08', -1), '2025-03-08')
  assert.equal(addLocalYears('2025-02-30', 1), null)
  assert.equal(addLocalYears('2025-02-01', 1.5), null)
})

test('localDayRange covers whole local days with an exclusive end', () => {
  assert.deepEqual(localDayRange('2026-10-11', '2026-10-12'), {
    since: '2026-10-11T04:00:00.000Z',
    until: '2026-10-13T04:00:00.000Z',
  })
  // FilterDateRange gives timestamps at any time of the day.
  assert.deepEqual(
    localDayRange(new Date(2026, 9, 11, 15).getTime(), new Date(2026, 9, 11, 23, 59).getTime()),
    { since: '2026-10-11T04:00:00.000Z', until: '2026-10-12T04:00:00.000Z' },
  )
  // The day clocks spring forward is 23 hours long, and whole.
  assert.deepEqual(localDayRange('2026-03-08'), {
    since: '2026-03-08T05:00:00.000Z',
    until: '2026-03-09T04:00:00.000Z',
  })
  assert.equal(localDayRange('2026-10-12', '2026-10-11'), null)
  assert.equal(localDayRange('2026-02-30'), null)
})

test('formatBytes picks the unit and carries a rounded value into the next one', () => {
  assert.equal(formatBytes(0, { locale: 'en' }), '0 B')
  assert.equal(formatBytes(532, { locale: 'en' }), '532 B')
  assert.equal(formatBytes(1536, { locale: 'en' }), '1.5 KB')
  assert.equal(formatBytes(1024 * 1024 - 1, { locale: 'en' }), '1.0 MB')
  assert.equal(formatBytes(5 * 1024 ** 3, { locale: 'en' }), '5.0 GB')
  assert.equal(formatBytes(1536, { locale: 'uk' }), '1,5 KB')
  assert.equal(formatBytes(1536, { locale: 'en', fractionDigits: 2 }), '1.50 KB')
  for (const missing of [null, undefined, Number.NaN, -1]) assert.equal(formatBytes(missing), '—')
})

function pages(...list) {
  const byCursor = new Map(list.map((page, index) => [index === 0 ? null : `c${index}`, page]))
  const requested = []
  return {
    requested,
    fetchPage: async cursor => {
      requested.push(cursor)
      return byCursor.get(cursor)
    },
  }
}

test('collectCursorPages stops at pageLimit with the cursor to continue from', async () => {
  const feed = pages(
    { items: [1, 2], has_more: true, next_cursor: 'c1', total: 5 },
    { items: [3, 4], has_more: true, next_cursor: 'c2' },
    { items: [5], has_more: false, next_cursor: null },
  )
  const shown = await collectCursorPages(feed.fetchPage, { pageLimit: 2 })
  assert.deepEqual(shown.items, [1, 2, 3, 4])
  assert.equal(shown.nextCursor, 'c2')
  assert.equal(shown.hasMore, true)
  assert.equal(shown.pages, 2)
  assert.equal(shown.firstPage.total, 5)

  const rest = await collectCursorPages(feed.fetchPage, { cursor: shown.nextCursor })
  assert.deepEqual(rest, { items: [5], nextCursor: null, hasMore: false, pages: 1, firstPage: rest.firstPage })
  assert.deepEqual(feed.requested, [null, 'c1', 'c2'])
})

test('collectCursorPages refuses a missing cursor while the endpoint says there is more', async () => {
  const feed = pages({ items: [1], has_more: true, next_cursor: null })
  await assert.rejects(collectCursorPages(feed.fetchPage, { label: 'Accounts' }), /Accounts returned an invalid pagination cursor/)
  await assert.rejects(collectCursorPages(feed.fetchPage, { pageLimit: 0 }), /pageLimit must be a positive safe integer/)
})

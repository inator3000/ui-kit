import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// Settings → Account → API tokens: a token's details say when it expires and
// when it was last used as the whole moment, date and time, in the page's
// date and time preference and zone (not named: it is the reader's one
// zone), and how far that is from now ("in 29 days", "2 hours ago").
// `formatRelative` is that hint, on the chosen zone's calendar, as the date
// beside it is. The table says how far off the expiry is and nothing else:
// an Expires column on a wide screen, a chip by the name on a phone; a
// warning within a week, danger once expired, "never" without one.
const { SettingsTokensPage, useTokenManager, useDateTimePreferences, disconnectAccountPreferences, formatRelative } = await loadModule('/dist/v2.js')
after(closeDom)

// 25 Nov 2026, 08:52 in Kyiv (06:52 UTC).
const NOW = Date.parse('2026-11-25T06:52:00Z')
const realNow = Date.now
let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  Date.now = realNow
  disconnectAccountPreferences()
  const prefs = useDateTimePreferences()
  prefs.date.value = 'auto'
  prefs.time.value = 'auto'
  prefs.timeZone.value = null
  await settle()
  document.body.innerHTML = ''
})

function prefer() {
  const prefs = useDateTimePreferences()
  prefs.date.value = 'iso'
  prefs.time.value = '24h'
  prefs.timeZone.value = 'Europe/Kyiv'
}

const token = (extra) => ({
  id: 't1', name: 'backup server', prefix: 'tk_', last4: 'a1b2',
  created: '2026-10-01T09:00:00Z', last_used: '2026-11-25T04:41:00Z',
  status: 'active', expires: '2026-12-24T14:30:00Z', ...extra,
})

async function details(item) {
  Date.now = () => NOW
  prefer()
  const manager = useTokenManager({ list: async () => [item], create: async () => ({}), revoke: async () => {} })
  mounted = mount(SettingsTokensPage, { manager, statuses: ['active', 'expired', 'revoked'] })
  await settle()
  // An expired or revoked one is under its own segment: Active is the list's first.
  if (item.status !== 'active') {
    const segment = item.status === 'expired' ? 'Expired' : 'Revoked'
    ;[...document.querySelectorAll('[role="radio"]')].find(one => one.textContent.trim().startsWith(segment)).click()
    await settle()
  }
  document.querySelector('.ik-settings-list-table__row').click()
  await settle()
  return document.querySelector('.ik-settings-list-detail__meta')
}
const parts = meta => [...meta.querySelectorAll('span')].map(span => span.textContent.trim())

test('an active token says when it expires, date and time without the reader\'s zone, and in how many days', async () => {
  const meta = await details(token())
  const expires = parts(meta).find(text => text.startsWith('expires'))
  // 14:30 UTC is 16:30 in Kyiv (EET, UTC+2), the reader's zone: not named.
  assert.equal(expires, 'expires 2026-12-24 16:30 (in 29 days)')
})

test('last used is the same: the moment, and how long ago', async () => {
  const meta = await details(token())
  const used = parts(meta).find(text => text.startsWith('last used'))
  assert.equal(used, 'last used 2026-11-25 06:41 (2 hours ago)')
  const never = parts(await (async () => {
    mounted.unmount()
    return details(token({ last_used: null }))
  })()).find(text => text.startsWith('last used'))
  assert.equal(never, 'last used never')
})

test('a token that expired says when, and how long ago; one that never expires says so', async () => {
  const meta = await details(token({ status: 'expired', expires: '2026-11-15T10:00:00Z' }))
  assert.ok(parts(meta).includes('expired 2026-11-15 12:00 (10 days ago)'), parts(meta).join(' | '))
  // Said once: the status is its word alone beside that line.
  assert.ok(parts(meta).includes('Expired'), parts(meta).join(' | '))
  assert.equal(parts(meta).filter(text => /15/.test(text)).length, 1, parts(meta).join(' | '))
  mounted.unmount()
  const forever = await details(token({ expires: null }))
  assert.ok(parts(forever).includes('expires never'), parts(forever).join(' | '))
})

// Every status in one list (the All segment), as the table shows it.
const many = [
  token({ id: 'far', name: 'backup server' }),
  token({ id: 'soon', name: 'ci runner', expires: '2026-11-30T10:00:00Z' }),
  token({ id: 'week', name: 'a week', expires: '2026-12-02T06:00:00Z' }),
  // Later the same day in Kyiv (22:00): still "in 7 days", still a warning.
  token({ id: 'late', name: 'late on the seventh', expires: '2026-12-02T20:00:00Z' }),
  token({ id: 'eight', name: 'eight days', expires: '2026-12-03T08:00:00Z' }),
  // 00:30 on 3 Dec in Kyiv: the eighth day, no warning.
  token({ id: 'midnight', name: 'just past', expires: '2026-12-02T22:30:00Z' }),
  token({ id: 'gone', name: 'old laptop', status: 'expired', expires: '2026-11-15T10:00:00Z' }),
  token({ id: 'never', name: 'forever', expires: null }),
]

async function table(items) {
  Date.now = () => NOW
  prefer()
  const manager = useTokenManager({ list: async () => items, create: async () => ({}), revoke: async () => {} })
  mounted = mount(SettingsTokensPage, { manager, statuses: ['active', 'expired', 'revoked'] })
  await settle()
  ;[...document.querySelectorAll('[role="radio"]')].find(one => one.textContent.trim().startsWith('All')).click()
  await settle()
}
const headers = () => [...document.querySelectorAll('.ik-settings-list-table th')].map(th => th.textContent.replace(/[↑↓]/g, '').trim())
const row = id => document.querySelector(`.ik-settings-list-table__row[data-row-id="${id}"]`)

test('the table has an Expires column that says how far off the expiry is, and no date or time', async () => {
  await table(many)
  assert.deepEqual(headers(), ['Name', 'ID', 'Last used', 'Expires', 'Created', 'Actions'])
  const cell = id => row(id).querySelector('.ik-settings-list-table__expires')
  const text = id => cell(id).textContent.trim()
  assert.equal(text('far'), 'in 29 days')
  assert.equal(text('soon'), 'in 5 days')
  assert.equal(text('week'), 'in 7 days')
  assert.equal(text('late'), 'in 7 days')
  assert.equal(text('eight'), 'in 8 days')
  assert.equal(text('midnight'), 'in 8 days')
  assert.equal(text('gone'), 'expired')
  assert.equal(text('never'), 'never')
  // The moment is in the row's details (and its tooltip), not in the cell.
  for (const id of ['far', 'soon', 'gone']) assert.doesNotMatch(text(id), /2026|:\d\d/, id)
  const tone = id => ['warning', 'danger'].find(name => cell(id).classList.contains(`ik-settings-list-table__expires--${name}`)) ?? 'quiet'
  // The tone counts the same calendar days the text does.
  assert.deepEqual(
    ['far', 'soon', 'week', 'late', 'eight', 'midnight', 'gone', 'never'].map(tone),
    ['quiet', 'warning', 'warning', 'warning', 'quiet', 'quiet', 'danger', 'quiet'],
    'a week or less is a warning, an expired one danger',
  )
  // Last used stays what it was.
  assert.equal(row('far').querySelector('.ik-settings-list-table__date').textContent.trim(), 'today')
})

test('Expires sorts the soonest first, and those that never expire last', async () => {
  await table(many.filter(item => item.status === 'active'))
  ;[...document.querySelectorAll('.ik-settings-list-table__sort')].find(button => button.textContent.startsWith('Expires')).click()
  await settle()
  const order = [...document.querySelectorAll('.ik-settings-list-table__row')].map(tr => tr.dataset.rowId)
  assert.deepEqual(order, ['soon', 'week', 'late', 'midnight', 'eight', 'far', 'never'])
})

test('a revoked token, its expiry moot, sorts after those that never expire', async () => {
  await table([
    token({ id: 'far', name: 'backup server' }),
    token({ id: 'rev', name: 'revoked', status: 'revoked', expires: '2026-11-26T10:00:00Z' }),
    token({ id: 'never', name: 'forever', expires: null }),
  ])
  ;[...document.querySelectorAll('.ik-settings-list-table__sort')].find(button => button.textContent.startsWith('Expires')).click()
  await settle()
  const order = [...document.querySelectorAll('.ik-settings-list-table__row')].map(tr => tr.dataset.rowId)
  assert.deepEqual(order, ['far', 'never', 'rev'])
})

test('on a phone the expiry is a small chip by the name, in the same tones', async () => {
  window.happyDOM.setViewport({ width: 390, height: 844 })
  try {
    await table(many)
    assert.ok(!headers().includes('Expires'), headers().join(' | '))
    const chip = id => row(id).querySelector('.ik-settings-list-table__name .ik-chip')
    assert.equal(chip('soon').textContent.trim(), 'in 5 days')
    assert.ok(chip('soon').classList.contains('ik-chip--warning'))
    assert.equal(chip('gone').textContent.trim(), 'expired')
    assert.ok(chip('gone').classList.contains('ik-chip--danger'))
    assert.equal(chip('far').textContent.trim(), 'in 29 days')
    assert.ok(chip('far').classList.contains('ik-chip--neutral'))
    assert.equal(chip('never').textContent.trim(), 'never')
    // Beside the name, on its line.
    assert.equal(chip('soon').previousElementSibling?.textContent.trim(), 'ci runner')
  } finally {
    window.happyDOM.setViewport({ width: 1024, height: 768 })
  }
})

test('a revoked token says nothing of an expiry it will never reach', async () => {
  const meta = await details(token({ status: 'revoked' }))
  assert.ok(!parts(meta).some(text => /^expire/.test(text)), parts(meta).join(' | '))
  assert.equal(document.querySelector('.ik-settings-list-table__expires').textContent.trim(), '—')
})

test('formatRelative rounds into the next unit at its edge, the same both ways', () => {
  const now = Date.parse('2026-06-10T10:00:00Z')
  const utc = { now, timeZone: 'UTC' }
  const at = ms => new Date(now + ms).toISOString()
  const MIN = 60_000
  const HOUR = 60 * MIN
  const DAY = 24 * HOUR
  assert.equal(formatRelative(at(59.5 * MIN), utc), 'in 1 hour')
  assert.equal(formatRelative(at(2.5 * HOUR), utc), 'in 3 hours')
  assert.equal(formatRelative(at(-2.5 * HOUR), utc), '3 hours ago')
  assert.equal(formatRelative(at(-2.5 * MIN), utc), '3 minutes ago')
  assert.equal(formatRelative(at(335 * DAY), utc), 'in 11 months')
  assert.equal(formatRelative(at(364 * DAY), utc), 'next year')
  assert.equal(formatRelative(at(-364 * DAY), utc), 'last year')
})

test('formatRelative counts the chosen zone\'s calendar days, hours and minutes within a few hours', () => {
  const at = '2026-11-25T06:52:00Z'
  const kyiv = { now: Date.parse(at), timeZone: 'Europe/Kyiv' }
  assert.equal(formatRelative('2026-12-24T14:30:00Z', kyiv), 'in 29 days')
  assert.equal(formatRelative('2026-11-26T09:00:00Z', kyiv), 'tomorrow')
  assert.equal(formatRelative('2026-11-24T07:00:00Z', kyiv), 'yesterday')
  assert.equal(formatRelative('2026-11-25T04:41:00Z', kyiv), '2 hours ago')
  assert.equal(formatRelative('2026-11-25T07:04:00Z', kyiv), 'in 12 minutes')
  assert.equal(formatRelative('2026-11-25T06:52:20Z', kyiv), 'now')
  // 23:30 in Kyiv yesterday, 9 h before now: another day there, and more than a few hours.
  assert.equal(formatRelative('2026-11-24T21:30:00Z', kyiv), 'yesterday')
  // 05:00 in Kyiv tomorrow is under six hours from 23:30 tonight: hours.
  assert.equal(formatRelative('2026-11-25T03:00:00Z', { now: Date.parse('2026-11-24T21:30:00Z'), timeZone: 'Europe/Kyiv' }), 'in 6 hours')
  // 21:30 UTC is 23:30 in Kyiv, the same day there; in Tokyo it is the next day.
  assert.equal(formatRelative('2026-11-24T21:30:00Z', { now: Date.parse('2026-11-24T08:00:00Z'), timeZone: 'Europe/Kyiv' }), 'in 14 hours')
  assert.equal(formatRelative('2026-11-24T21:30:00Z', { now: Date.parse('2026-11-24T08:00:00Z'), timeZone: 'Asia/Tokyo' }), 'tomorrow')
  assert.equal(formatRelative('2027-03-25T06:52:00Z', kyiv), 'in 4 months')
  assert.equal(formatRelative('2024-11-25T06:52:00Z', kyiv), '2 years ago')
  // A calendar day is that day, today or not.
  assert.equal(formatRelative('2026-11-25', kyiv), 'today')
  assert.equal(formatRelative('2026-11-28', kyiv), 'in 3 days')
  assert.equal(formatRelative(null, kyiv), '')
  assert.equal(formatRelative(null, { ...kyiv, empty: 'never' }), 'never')
})

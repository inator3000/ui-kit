import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// Settings → Account → API tokens: a token's details say when it expires and
// when it was last used as the whole moment, date and time with the zone, in
// the page's date and time preference and zone, and how far that is from now
// ("in 29 days", "2 hours ago"). `formatRelative` is that hint, on the
// chosen zone's calendar, as the date beside it is.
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

test('an active token says when it expires, date, time and zone, and in how many days', async () => {
  const meta = await details(token())
  const expires = parts(meta).find(text => text.startsWith('expires'))
  // 14:30 UTC is 16:30 in Kyiv (EET, UTC+2).
  assert.match(expires, /^expires 2026-12-24 16:30 (EET|GMT\+2) \(in 29 days\)$/)
})

test('last used is the same: the moment, and how long ago', async () => {
  const meta = await details(token())
  const used = parts(meta).find(text => text.startsWith('last used'))
  assert.match(used, /^last used 2026-11-25 06:41 (EET|GMT\+2) \(2 hours ago\)$/)
  const never = parts(await (async () => {
    mounted.unmount()
    return details(token({ last_used: null }))
  })()).find(text => text.startsWith('last used'))
  assert.equal(never, 'last used never')
})

test('a token that expired says when, and how long ago; one that never expires says so', async () => {
  const meta = await details(token({ status: 'expired', expires: '2026-11-15T10:00:00Z' }))
  assert.ok(parts(meta).some(text => /^expired 2026-11-15 12:00 (EET|GMT\+2) \(10 days ago\)$/.test(text)), parts(meta).join(' | '))
  // Said once: the status is its word alone beside that line.
  assert.ok(parts(meta).includes('Expired'), parts(meta).join(' | '))
  assert.equal(parts(meta).filter(text => /15/.test(text)).length, 1, parts(meta).join(' | '))
  mounted.unmount()
  const forever = await details(token({ expires: null }))
  assert.ok(parts(forever).includes('expires never'), parts(forever).join(' | '))
})

test('a revoked token says nothing of an expiry it will never reach', async () => {
  const meta = await details(token({ status: 'revoked' }))
  assert.ok(!parts(meta).some(text => /^expire/.test(text)), parts(meta).join(' | '))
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

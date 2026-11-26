// Date and time preferences as a person meets them: the format, the clock,
// the first day of the week and the time zone every kit formatter writes
// in; this browser's before sign-in, the account's after (backend-kit's
// `/auth/preferences`), with this browser's earlier choice moved to the
// account once, on the first signed-in load.
import assert from './support/assert.mjs'
import test from 'node:test'

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries))
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

// This browser was used before sign-in: dotted dates and a 24-hour clock
// were chosen here (the kit's old Settings → Date & time).
const storage = memoryStorage({ 'inator.dateFormat': 'dotted', 'inator.timeFormat': '24h' })
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })

const v2 = await import('../dist/v2.js')
const { createKitRoutes } = await import('../dist/api.js')
const {
  formatDate, formatDateTime, formatTime, formatShortDay,
  useDateTimePreferences, dateTimePreferences, connectAccountPreferences, disconnectAccountPreferences,
  firstDayOfWeek, localeFirstDayOfWeek,
} = v2

const afternoon = '2026-10-24T15:05:07Z'
const late = '2026-10-24T23:30:00Z'
const en = { locale: 'en-US', timeZone: 'UTC' }
const settle = () => new Promise(resolve => setTimeout(resolve, 0))

const AUTO = { date_format: 'auto', clock: 'auto', week_start: 'auto', time_zone: null, detected_time_zone: 'Europe/Kyiv', detected_locale: 'en-GB' }
const browser = { timeZone: 'Europe/Kyiv', locale: 'en-GB' }

function fakeAccount(initial) {
  const account = { ...initial }
  const sent = []
  let refuse = false
  return {
    account,
    sent,
    refuseNext() { refuse = true },
    async save(patch) {
      sent.push(patch)
      await settle()
      if (refuse) {
        refuse = false
        throw new Error('503')
      }
      Object.assign(account, patch)
      return { ...account }
    },
  }
}

test('before sign-in the formatters write this browser\'s choice', () => {
  assert.equal(formatDateTime(afternoon, en), '24.10.2026, 15:05')
  assert.equal(formatDate('2026-10-24', en), '24.10.2026')
})

test('each date format and clock, a chosen 12-hour clock included', () => {
  const at = (date, time) => formatDateTime(afternoon, { ...en, preference: { date, time } })
  assert.equal(at('named', '24h'), '24 Oct 2026, 15:05')
  assert.equal(at('iso', '24h'), '2026-10-24 15:05')
  assert.equal(at('dotted', '12h'), '24.10.2026, 3:05 PM')
  assert.equal(formatTime('2026-10-24T00:07:00Z', { ...en, preference: { time: '12h' } }), '12:07 AM')
  assert.equal(formatTime('2026-10-24T09:05:00Z', { ...en, preference: { time: '24h' } }), '09:05')
})

test('a short day: this year\'s without its year, with no dot after the month; another year\'s in full', () => {
  const now = Date.parse(afternoon)
  const short = (value, date) => formatShortDay(value, { ...en, preference: { date }, now })
  assert.equal(short('2026-10-03', 'dotted'), '03.10')
  assert.equal(short('2026-11-20T09:00:00Z', 'dotted'), '20.11')
  assert.equal(short('2025-10-03', 'dotted'), '03.10.2025')
  assert.equal(short('2026-10-03', 'named'), '3 Oct')
  assert.equal(short('2025-10-03', 'named'), '3 Oct 2025')
  assert.equal(short('2026-10-03', 'iso'), '2026-10-03')
})

test('Auto follows the locale', () => {
  const auto = locale => formatDateTime(afternoon, { locale, timeZone: 'UTC', preference: { date: 'auto', time: 'auto' } })
  assert.equal(auto('en-US'), 'Oct 24, 2026, 3:05 PM')
  assert.equal(auto('en-GB'), '24 Oct 2026, 15:05')
  assert.match(auto('de-DE'), /^24\.10\.2026, 15:05$/)
  assert.equal(localeFirstDayOfWeek('en-US'), 0)
  assert.equal(localeFirstDayOfWeek('en-GB'), 1)
  assert.equal(localeFirstDayOfWeek('ar-EG'), 6)
})

test('a chosen zone moves an instant to its clock and day; a calendar day stays', async () => {
  const { timeZone } = useDateTimePreferences()
  timeZone.value = 'Europe/Kyiv'
  await settle()
  assert.equal(storage.values.get('inator.timeZone'), 'Europe/Kyiv')
  const iso = { locale: 'en-GB', preference: { date: 'iso', time: '24h' } }
  assert.equal(formatDateTime(late, iso), '2026-10-25 02:30')
  assert.equal(formatDate('2026-10-24', iso), '2026-10-24')
  assert.equal(formatShortDay(late, { ...iso, preference: { date: 'named' }, now: Date.parse(late) }), '25 Oct')
  timeZone.value = null
  await settle()
  assert.equal(storage.values.has('inator.timeZone'), false)
  assert.equal(formatDateTime(late, { ...iso, timeZone: 'America/New_York' }), '2026-10-24 19:30')
})

test('the first day of the week: chosen, or the locale\'s on Auto', async () => {
  const { weekStart } = useDateTimePreferences()
  assert.equal(firstDayOfWeek('en-US'), 0)
  assert.equal(firstDayOfWeek('de-DE'), 1)
  weekStart.value = 'sat'
  await settle()
  assert.equal(firstDayOfWeek('en-US'), 6)
  weekStart.value = 'mon'
  await settle()
  assert.equal(firstDayOfWeek('en-US'), 1)
  weekStart.value = 'auto'
  await settle()
})

test('the first signed-in load moves this browser\'s choice to the account, once', async () => {
  const server = fakeAccount(AUTO)
  await connectAccountPreferences({ preferences: { ...server.account }, save: server.save, ...browser })
  assert.deepEqual(server.sent, [{ date_format: 'dotted', clock: '24h' }])
  assert.equal(server.account.date_format, 'dotted')
  assert.equal(dateTimePreferences().date, 'dotted')
  assert.equal(storage.values.get('inator.dateTimePreferences.migrated'), '1')

  // Later the account goes back to Auto (another browser): this browser's
  // old choice is not pushed again.
  disconnectAccountPreferences()
  server.account.date_format = 'auto'
  server.account.clock = 'auto'
  server.sent.length = 0
  await connectAccountPreferences({ preferences: { ...server.account }, save: server.save, ...browser })
  assert.deepEqual(server.sent, [])
  assert.equal(dateTimePreferences().date, 'auto')
  assert.equal(formatDateTime(afternoon, { locale: 'en-GB', timeZone: 'UTC' }), '24 Oct 2026, 15:05')
  disconnectAccountPreferences()
})

test('signed in, a change goes to the account and not to this browser; a refused one comes back', async () => {
  const server = fakeAccount({ ...AUTO, date_format: 'iso' })
  await connectAccountPreferences({ preferences: { ...server.account }, save: server.save, ...browser })
  assert.deepEqual(server.sent, [])
  const prefs = useDateTimePreferences()
  assert.equal(prefs.signedIn.value, true)
  assert.equal(prefs.date.value, 'iso')

  prefs.time.value = '12h'
  await settle(); await settle()
  assert.deepEqual(server.sent, [{ clock: '12h' }])
  assert.equal(storage.values.get('inator.timeFormat'), '24h')
  assert.equal(formatDateTime(afternoon, en), '2026-10-24 3:05 PM')

  server.refuseNext()
  prefs.date.value = 'named'
  assert.equal(prefs.date.value, 'named')
  await settle(); await settle()
  assert.equal(prefs.date.value, 'iso')
  assert.match(prefs.error.value, /could not be saved/)

  // Signed out: this browser's own choice again.
  disconnectAccountPreferences()
  assert.equal(prefs.signedIn.value, false)
  assert.deepEqual({ date: prefs.date.value, time: prefs.time.value }, { date: 'dotted', time: '24h' })
})

test('the browser\'s zone and locale are reported when the account holds others', async () => {
  const server = fakeAccount({ ...AUTO, detected_time_zone: 'UTC', detected_locale: null })
  await connectAccountPreferences({ preferences: { ...server.account }, save: server.save, ...browser })
  assert.deepEqual(server.sent, [{ detected_time_zone: 'Europe/Kyiv', detected_locale: 'en-GB' }])
  disconnectAccountPreferences()
})

test('kit.me() connects the account\'s preferences; a backend without them leaves the page alone', async () => {
  const server = fakeAccount({ ...AUTO, clock: '12h', time_zone: 'Asia/Tokyo' })
  const patched = []
  const transport = {
    get: async () => ({ id: 1, username: 'misaka', is_admin: false, preferences: { ...server.account } }),
    post: async () => ({}),
    delete: async () => undefined,
    patch: async (path, body) => {
      patched.push(path)
      return server.save(body)
    },
  }
  const kit = createKitRoutes(transport)
  await kit.me()
  await settle(); await settle()
  assert.equal(dateTimePreferences().time, '12h')
  assert.equal(dateTimePreferences().timeZone, 'Asia/Tokyo')
  assert.ok(patched.every(path => path === '/auth/preferences'))
  disconnectAccountPreferences()

  const older = createKitRoutes({ ...transport, get: async () => ({ id: 1, username: 'misaka', is_admin: false }) })
  await older.me()
  await settle()
  assert.equal(useDateTimePreferences().signedIn.value, false)
  assert.equal(dateTimePreferences().time, '24h')
})

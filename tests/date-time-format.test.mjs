// The date and time format preference (ui-kit#129): Health's times read
// "3:05 PM" in an English browser, and Misaka wants 15:05 and a date such as
// 24.10.2026 without changing the browser's language. Every combination of
// the two formats, a `YYYY-MM-DD` day that stays a calendar day, midnight
// and noon, and that Auto writes exactly what the kit wrote before.
import assert from './support/assert.mjs'
import test from 'node:test'
import { computed } from 'vue'

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries))
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

// The preference is read once per page, on first use: this page was opened
// with an unknown time format stored (an older kit, a hand edit), dotted
// dates and Kyiv as the reader's zone: the tests below that show UTC show
// another zone than the reader's, so it is named.
const storage = memoryStorage({ 'inator.timeFormat': '25h', 'inator.dateFormat': 'dotted', 'inator.timeZone': 'Europe/Kyiv' })
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })

const {
  formatDate, formatDateTime, formatDayHeading, formatMonth, formatTime, useDateTimePreferences: useDateTimeFormat, dateTimeFormatPreference,
} = await import('../dist/v2.js')

const en = { locale: 'en-US', timeZone: 'UTC' }
const afternoon = '2026-10-24T15:05:07Z'
const midnight = '2026-10-24T00:05:00Z'
const noon = '2026-10-24T12:05:00Z'

const EXPECTED = {
  auto: {
    auto: 'Oct 24, 2026, 3:05 PM',
    '24h': 'Oct 24, 2026, 15:05',
    '12h': 'Oct 24, 2026, 3:05 PM',
  },
  named: {
    auto: '24 Oct 2026, 3:05 PM',
    '24h': '24 Oct 2026, 15:05',
    '12h': '24 Oct 2026, 3:05 PM',
  },
  dotted: {
    auto: '24.10.2026, 3:05 PM',
    '24h': '24.10.2026, 15:05',
    '12h': '24.10.2026, 3:05 PM',
  },
  iso: {
    auto: '2026-10-24 3:05 PM',
    '24h': '2026-10-24 15:05',
    '12h': '2026-10-24 3:05 PM',
  },
}
const DATES = { auto: 'Oct 24, 2026', named: '24 Oct 2026', dotted: '24.10.2026', iso: '2026-10-24' }

for (const [date, times] of Object.entries(EXPECTED)) {
  for (const [time, expected] of Object.entries(times)) {
    test(`date ${date}, time ${time}: an instant, its date and its time`, () => {
      const preference = { date, time }
      assert.equal(formatDateTime(afternoon, { ...en, preference }), expected)
      assert.equal(formatDate(afternoon, { ...en, preference }), DATES[date])
      assert.equal(formatTime(afternoon, { ...en, preference }), time === '24h' ? '15:05' : '3:05 PM')
    })

    test(`date ${date}, time ${time}: a YYYY-MM-DD day is that day, without a time`, () => {
      const preference = { date, time }
      // West of UTC, `new Date('2026-10-24')` is the evening of the 23rd.
      for (const timeZone of ['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
        assert.equal(formatDateTime('2026-10-24', { locale: 'en-US', timeZone, preference }), DATES[date], timeZone)
        assert.equal(formatDate('2026-10-24', { locale: 'en-US', timeZone, preference }), DATES[date], timeZone)
      }
      assert.equal(formatTime('2026-10-24', { ...en, preference }), '—')
    })
  }
}

test('24h writes midnight as 00:05 and noon as 12:05; 12h as 12:05 AM and 12:05 PM', () => {
  const at = (value, time) => formatTime(value, { ...en, preference: { date: 'auto', time } })
  assert.equal(at(midnight, '24h'), '00:05')
  assert.equal(at(noon, '24h'), '12:05')
  assert.equal(at(midnight, '12h'), '12:05 AM')
  assert.equal(at(noon, '12h'), '12:05 PM')
  assert.equal(formatDateTime(midnight, { ...en, preference: { date: 'iso', time: '24h' } }), '2026-10-24 00:05')
  assert.equal(formatDateTime(midnight, { ...en, preference: { date: 'auto', time: '24h' } }), 'Oct 24, 2026, 00:05')
})

// 12h is a choice for a locale that writes 24-hour times.
test('12h and 24h override the locale, Auto keeps it', () => {
  const de = { locale: 'de-DE', timeZone: 'UTC' }
  assert.equal(formatTime(afternoon, { ...de, preference: { time: 'auto', date: 'auto' } }), '15:05')
  assert.match(formatTime(afternoon, { ...de, preference: { time: '12h', date: 'auto' } }), /^0?3:05\sPM$/)
})

// Rei r2: 24h is zero-padded in every locale (en-GB, uk-UA and de-DE wrote
// 0:05 / 9:05 with a numeric hour), and a chosen hour cycle keeps the date
// formatDate writes (de-DE turned 24.10.2026 into "24. Okt. 2026").
test('24h is 00:05 and 09:05 in every locale; Auto dates stay the locale date', () => {
  const morning = '2026-10-24T09:05:00Z'
  for (const locale of ['en-US', 'en-GB', 'uk-UA', 'de-DE', 'ja-JP', 'ko-KR']) {
    const opts = { locale, timeZone: 'UTC', preference: { date: 'auto', time: '24h' } }
    assert.equal(formatTime(midnight, opts), '00:05', locale)
    assert.equal(formatTime(morning, opts), '09:05', locale)
    for (const [value, time] of [[midnight, '00:05'], [morning, '09:05'], [afternoon, '15:05']]) {
      // ICU may space a date differently beside a time (U+202F, U+00A0).
      const spaced = text => text.replace(/\s+/g, ' ')
      const shown = formatDateTime(value, opts)
      assert.ok(spaced(shown).startsWith(spaced(formatDate(value, opts))), `${locale}: ${shown}`)
      assert.ok(shown.endsWith(time), `${locale}: ${shown}`)
      assert.doesNotMatch(shown, /[AP]M|午|오/, locale)
    }
    for (const date of ['named', 'dotted', 'iso']) {
      assert.ok(formatDateTime(morning, { ...opts, preference: { date, time: '24h' } }).endsWith(' 09:05'), `${locale} ${date}`)
    }
  }
  const de = { locale: 'de-DE', timeZone: 'UTC' }
  assert.equal(formatDateTime(afternoon, { ...de, preference: { date: 'auto', time: '24h' } }), '24.10.2026, 15:05')
  assert.equal(formatDateTime(afternoon, { ...de, preference: { date: 'auto', time: 'auto' } }), '24.10.2026, 15:05')
  assert.equal(
    formatDateTime(afternoon, { locale: 'ja-JP', timeZone: 'UTC', preference: { date: 'auto', time: '24h' } }),
    '2026/10/24 15:05',
  )
  // Rei r3: only the time changes; the date, the words joining it to the
  // time (uk-UA "р., ") and their order (vi-VN puts the time first) stay the
  // locale's.
  // Spaces compared as spaces: ICU writes some as U+00A0 or U+202F.
  const at24 = (locale, extra = {}) => formatDateTime(afternoon, { locale, timeZone: 'UTC', ...extra, preference: { date: 'auto', time: '24h' } })
    .replace(/\s+/g, ' ')
  assert.equal(at24('uk-UA'), '24 жовт. 2026 р., 15:05')
  assert.equal(at24('zh-CN'), '2026年10月24日 15:05')
  assert.equal(at24('zh-TW'), '2026年10月24日 15:05')
  assert.equal(at24('ko-KR'), '2026. 10. 24. 15:05')
  assert.equal(at24('ko-KR', { weekday: true }), '2026년 10월 24일 (토) 15:05')
  assert.equal(at24('vi-VN'), '15:05 24 thg 10, 2026')
  assert.equal(at24('en-US', { weekday: true }), 'Sat, Oct 24, 2026, 15:05')
  // Rei r4: a zone name's closing bracket stays once.
  assert.equal(at24('zh-TW', { timeZoneName: true }), '2026年10月24日 15:05 [UTC]')
  assert.equal(at24('bs', { timeZoneName: true }), '24. okt 2026. u 15:05 (UTC)')
  assert.equal(at24('en-US', { timeZoneName: true }), 'Oct 24, 2026, 15:05 UTC')
  // 12h keeps the locale's own hour.
  assert.equal(formatTime(morning, { ...en, preference: { time: '12h' } }), '9:05 AM')
  // The TimeAgo tooltip with 24h.
  assert.equal(
    formatDateTime(morning, { locale: 'en-GB', timeZone: 'UTC', autoStyle: 'numeric', seconds: true, preference: { date: 'auto', time: '24h' } }),
    '24/10/2026, 09:05:00',
  )
})

// Rei r5: the literals around the locale's time (fr-CA's closing " s", a
// zone name's brackets) give way to the chosen time's own, so nothing is
// doubled or cut off.
test('a chosen hour cycle swaps only the time inside the locale line, its own literals included', () => {
  const at = (locale, time, extra = {}) => formatDateTime('2026-10-24T15:05:07Z', { locale, timeZone: 'UTC', ...extra, preference: { date: 'auto', time } })
    .replace(/\s+/g, ' ')
  assert.equal(at('fr-CA', '12h', { autoStyle: 'numeric', seconds: true }), '2026-10-24 3 h 05 min 07 s p.m.')
  assert.equal(at('fr-CA', '12h', { seconds: true }), '24 oct. 2026, 3 h 05 min 07 s p.m.')
  assert.equal(at('el', '24h', { timeZoneName: true }), '24 Οκτ 2026, 15:05 (Συντονισμένη Παγκόσμια Ώρα)')
  assert.equal(at('bs', '12h', { seconds: true, timeZoneName: true }), '24. okt 2026. u 3:05:07 p. m. (UTC)')
  assert.equal(at('eu', '12h', { seconds: true, timeZoneName: true }), '2026 urr. 24(a) (3:05:07 PM UTC)')
  assert.equal(at('zh-TW', '24h', { timeZoneName: true }), '2026年10月24日 15:05 [UTC]')
  // Every locale and option set: the chosen line is the Auto line with its
  // standalone time swapped for the chosen one.
  const sets = [{}, { weekday: true }, { autoStyle: 'numeric' }, { autoStyle: 'long' }, { seconds: true },
    { timeZoneName: true }, { seconds: true, timeZoneName: true }, { autoStyle: 'numeric', seconds: true }]
  const spaced = text => text.replace(/\s+/g, ' ')
  for (const locale of ['en-US', 'uk-UA', 'de-DE', 'fr-CA', 'el', 'eu', 'ps', 'bs', 'fa', 'mn', 'uz', 'zh-TW', 'yue', 'vi-VN', 'ko-KR', 'ja-JP', 'hu-HU', 'ar']) {
    for (const extra of sets) {
      for (const value of [midnight, '2026-10-24T09:05:07Z', '2026-10-24T15:05:07Z']) {
        const opts = { locale, timeZone: 'UTC', ...extra }
        const line = spaced(formatDateTime(value, { ...opts, preference: { date: 'auto', time: 'auto' } }))
        const autoFields = extra.timeZoneName || extra.weekday || extra.autoStyle === 'numeric'
          ? { hour: 'numeric', minute: '2-digit', ...(extra.seconds ? { second: '2-digit' } : {}), ...(extra.timeZoneName ? { timeZoneName: 'short' } : {}) }
          : { timeStyle: extra.seconds ? 'medium' : 'short' }
        const autoTime = spaced(new Intl.DateTimeFormat(locale, { ...autoFields, timeZone: 'UTC' }).format(new Date(value)))
        assert.ok(line.includes(autoTime), `${locale} ${JSON.stringify(extra)}: ${line} / ${autoTime}`)
        for (const time of ['24h', '12h']) {
          const chosen = { ...opts, preference: { date: 'auto', time } }
          const label = `${locale} ${time} ${JSON.stringify(extra)} ${value}`
          assert.equal(spaced(formatDateTime(value, chosen)), line.replace(autoTime, spaced(formatTime(value, chosen))), label)
        }
      }
    }
  }
})

test('the instant is shown in the time zone asked for', () => {
  const preference = { date: 'iso', time: '24h' }
  assert.equal(formatDateTime('2026-10-24T22:30:00Z', { locale: 'en-US', timeZone: 'Europe/Kyiv', preference }), '2026-10-25 01:30')
  assert.equal(formatDate('2026-10-24T22:30:00Z', { locale: 'en-US', timeZone: 'Europe/Kyiv', preference }), '2026-10-25')
})

test('the named date keeps English month names (September is "Sep")', () => {
  const preference = { date: 'named', time: '24h' }
  assert.equal(formatDate('2026-09-04', { preference }), '4 Sep 2026')
  assert.equal(formatDate('2026-09-04', { preference: { date: 'dotted' } }), '04.09.2026')
  assert.equal(formatMonth('2026-09-04', { preference }), 'September 2026')
  assert.equal(formatDate('2026-09-04', { preference, weekday: true }), 'Fri, 4 Sep 2026')
})

// Dates are shown in the reader's one zone: naming it on every time is
// noise. A time asked with its zone name says the zone only when it is
// shown in another one.
test('the zone is named only when the time is shown in another zone than the reader\'s', () => {
  const preference = { date: 'iso', time: '24h' }
  // 15:05 UTC is 18:05 in Kyiv (EEST, UTC+3, on 24 Oct 2026).
  assert.equal(formatDateTime(afternoon, { locale: 'en-US', timeZoneName: true, preference }), '2026-10-24 18:05')
  assert.equal(formatDateTime(afternoon, { locale: 'en-US', timeZone: 'Europe/Kyiv', timeZoneName: true, preference }), '2026-10-24 18:05')
  // The same zone by its older name.
  assert.equal(formatTime(afternoon, { locale: 'en-US', timeZone: 'Europe/Kiev', timeZoneName: true, preference }), '18:05')
  assert.equal(formatTime(afternoon, { locale: 'en-US', timeZoneName: true, seconds: true, preference }), '18:05:07')
  // Another zone keeps its name.
  assert.equal(formatDateTime(afternoon, { locale: 'en-US', timeZone: 'UTC', timeZoneName: true, preference }), '2026-10-24 15:05 UTC')
  assert.equal(formatTime(afternoon, { locale: 'en-US', timeZone: 'Asia/Tokyo', timeZoneName: true, preference }), '00:05 GMT+9')
})

test('seconds and the zone name follow the time format', () => {
  const options = { ...en, seconds: true, timeZoneName: true }
  assert.equal(formatTime(midnight, { ...options, preference: { time: '24h' } }), '00:05:00 UTC')
  assert.equal(formatTime(midnight, { ...options, preference: { time: '12h' } }), '12:05:00 AM UTC')
})

// Auto is what the kit wrote before the preference existed, in whatever
// locale the browser has.
test('Auto writes what the kit wrote before, in any locale', () => {
  const preference = { date: 'auto', time: 'auto' }
  for (const locale of ['en-US', 'en-GB', 'uk-UA', 'de-DE']) {
    const at = new Date(afternoon)
    const intl = options => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(at)
    const opts = { locale, timeZone: 'UTC', preference }
    assert.equal(formatDateTime(afternoon, opts), intl({ dateStyle: 'medium', timeStyle: 'short' }), locale)
    assert.equal(formatDate(afternoon, opts), intl({ dateStyle: 'medium' }), locale)
    assert.equal(formatTime(afternoon, opts), intl({ timeStyle: 'short' }), locale)
    assert.equal(formatMonth(afternoon, opts), intl({ month: 'long', year: 'numeric' }), locale)
    // TimeAgo's tooltip was `toLocaleString()`.
    assert.equal(
      formatDateTime(afternoon, { ...opts, autoStyle: 'numeric', seconds: true }),
      at.toLocaleString(locale, { timeZone: 'UTC' }),
      locale,
    )
    // DashboardHeader's date.
    assert.equal(
      formatDate(afternoon, { ...opts, weekday: true, autoStyle: 'long' }),
      at.toLocaleString(locale, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }),
      locale,
    )
  }
})

test('a day heading is Today, Yesterday, or the day with its weekday', () => {
  const now = new Date(2026, 9, 24, 0, 30)
  const at = (value, date) => formatDayHeading(value, { locale: 'en-US', now, preference: { date } })
  assert.equal(at('2026-10-24', 'iso'), 'Today')
  assert.equal(at('2026-10-23', 'dotted'), 'Yesterday')
  assert.equal(at('2026-10-22', 'auto'), 'Thu, Oct 22, 2026')
  assert.equal(at('2026-10-22', 'named'), 'Thu, 22 Oct 2026')
  assert.equal(at('2026-10-22', 'dotted'), 'Thu, 22.10.2026')
  assert.equal(at('2026-10-22', 'iso'), 'Thu, 2026-10-22')
  // Across a month and a year.
  assert.equal(formatDayHeading('2025-12-31', { now: new Date(2026, 0, 1, 9), preference: { date: 'iso' } }), 'Yesterday')
  // An instant is the day it falls on in the zone asked for.
  assert.equal(formatDayHeading('2026-10-23T22:30:00Z', { timeZone: 'Europe/Kyiv', now: new Date('2026-10-24T09:00:00Z') }), 'Today')
  assert.equal(formatDayHeading(null, { empty: 'No day' }), 'No day')
})

test('a missing value gives the placeholder and an unreadable one is shown as it is', () => {
  for (const value of [null, undefined, '']) {
    assert.equal(formatDateTime(value), '—')
    assert.equal(formatDate(value, { empty: 'no date' }), 'no date')
  }
  assert.equal(formatDateTime('soon'), 'soon')
  assert.equal(formatDate('2026-02-30'), '2026-02-30')
  assert.equal(formatTime(new Date(Number.NaN)), '—')
})

test('the page starts with the stored preference; an unknown stored value is Auto', () => {
  assert.deepEqual(dateTimeFormatPreference(), { time: 'auto', date: 'dotted' })
  assert.equal(formatDate(afternoon, { timeZone: 'UTC' }), '24.10.2026')
})

test('a change is stored and re-renders what was formatted from the preference', () => {
  const { time, date } = useDateTimeFormat()
  const shown = computed(() => formatDateTime(afternoon, en))
  assert.equal(shown.value, '24.10.2026, 3:05 PM')
  time.value = '24h'
  assert.equal(shown.value, '24.10.2026, 15:05')
  date.value = 'iso'
  assert.equal(shown.value, '2026-10-24 15:05')
  assert.equal(storage.values.get('inator.timeFormat'), '24h')
  assert.equal(storage.values.get('inator.dateFormat'), 'iso')
  // Another component's refs are the same preference.
  assert.equal(useDateTimeFormat().time.value, '24h')
  time.value = 'auto'
  date.value = 'auto'
  assert.equal(shown.value, 'Oct 24, 2026, 3:05 PM')
})

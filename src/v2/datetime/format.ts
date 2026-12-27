// The kit's one date formatter: every v2 component and the root's own
// (which re-exports this module) write dates and times through it, in the
// page's preference (`./preferences`: the account's when signed in) and on
// the preferred zone's clock.
import { addLocalDays, parseLocalDate } from '../runtime/dates'
import {
  browserTimeZone,
  dateTimeFormatPreference,
  preferredTimeZone,
  sameTimeZone,
  type DateFormat,
  type DateTimeFormatPreference,
  type TimeFormat,
} from './preferences'

/** What the formatters take: an ISO instant, a `YYYY-MM-DD` day, a timestamp or a `Date`. */
export type DateTimeInput = string | number | Date | null | undefined

export interface DateTimeFormatBaseOptions {
  /** Text for a missing value (`null`, `undefined`, `''`). Default: an em dash. */
  empty?: string
  /**
   * BCP 47 locale of the Auto formats and of the time's words ("PM").
   * Default: the browser's locale.
   */
  locale?: string
  /**
   * IANA time zone an instant is shown in. Default: the preferred one
   * (Settings → Account → Preferences), else the browser's. A `YYYY-MM-DD`
   * day is the same day in every zone.
   */
  timeZone?: string
  /**
   * The format to use instead of the page's preference (a settings preview).
   * Default: the preference `useDateTimeFormat` holds.
   */
  preference?: Partial<DateTimeFormatPreference>
}

export interface FormatDateOptions extends DateTimeFormatBaseOptions {
  /**
   * The browser locale's date for the Auto date format: `medium` (default,
   * "Oct 24, 2026" in en-US), `long` ("October 24, 2026") or `numeric`
   * ("10/24/2026", as `toLocaleString()` writes it).
   */
  autoStyle?: 'medium' | 'long' | 'numeric'
  /** Lead with the short weekday: "Sat, 24 Oct 2026". */
  weekday?: boolean
}

export interface FormatTimeOptions extends DateTimeFormatBaseOptions {
  /** Show seconds: "15:05:07". */
  seconds?: boolean
  /**
   * Name the time zone after the time ("15:05:07 UTC") when the time is
   * shown in another zone than the reader's (the chosen one, else the
   * browser's): every date is in that one zone, so naming it is noise.
   */
  timeZoneName?: boolean
}

export type FormatDateTimeOptions = FormatDateOptions & FormatTimeOptions

export interface FormatDayHeadingOptions extends Omit<FormatDateOptions, 'weekday'> {
  /** The moment "Today" is counted from. Default: now. */
  now?: number | Date
  /** Default: "Today". */
  today?: string
  /** Default: "Yesterday". */
  yesterday?: string
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const TIME_PARTS = new Set<string>(['hour', 'minute', 'second', 'fractionalSecond', 'dayPeriod', 'timeZoneName'])

/** A calendar day: `month` 1–12, `weekday` the English short name. */
export interface CalendarParts {
  year: number
  month: number
  day: number
  weekday: string
}

type Resolved =
  | { kind: 'empty' }
  | { kind: 'invalid', text: string }
  // A `YYYY-MM-DD` day: its noon in UTC, shown in UTC, is that day everywhere.
  | { kind: 'day', date: Date, timeZone: 'UTC' }
  | { kind: 'instant', date: Date, timeZone: string | undefined }

const formatters = new Map<string, Intl.DateTimeFormat>()

/** One `Intl.DateTimeFormat` per locale and options: a long history list formats hundreds of dates. */
function formatter(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([locale ?? null, options])
  let cached = formatters.get(key)
  if (!cached) {
    cached = new Intl.DateTimeFormat(locale, options)
    formatters.set(key, cached)
  }
  return cached
}

function resolve(value: DateTimeInput, timeZone: string | undefined): Resolved {
  if (value === null || value === undefined || value === '') return { kind: 'empty' }
  if (typeof value === 'string' && DATE_KEY.test(value)) {
    const day = parseLocalDate(value)
    if (!day) return { kind: 'invalid', text: value }
    return { kind: 'day', date: new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12)), timeZone: 'UTC' }
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return { kind: 'invalid', text: typeof value === 'string' ? value : '' }
  // Reading the preferred zone here is what re-renders a page on a change.
  return { kind: 'instant', date, timeZone: timeZone ?? preferredTimeZone() }
}

/** The calendar day `date` falls on in `timeZone` (default: the browser's). */
export function calendarParts(date: Date, timeZone?: string): CalendarParts {
  const parts = formatter('en-US', {
    year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', timeZone,
  }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? ''
  return { year: Number(part('year')), month: Number(part('month')), day: Number(part('day')), weekday: part('weekday') }
}

const pad = (value: number, width = 2) => String(value).padStart(width, '0')

/** `day` in an explicit date format (never Auto). */
export function explicitDate(day: CalendarParts, format: Exclude<DateFormat, 'auto'>, weekday = false): string {
  const text = format === 'named'
    ? `${day.day} ${SHORT_MONTHS[day.month - 1]} ${day.year}`
    : format === 'dotted'
      ? `${pad(day.day)}.${pad(day.month)}.${day.year}`
      : `${pad(day.year, 4)}-${pad(day.month)}-${pad(day.day)}`
  return weekday ? `${day.weekday}, ${text}` : text
}

/** What goes between an explicit date and its time. */
export function dateTimeSeparator(format: Exclude<DateFormat, 'auto'>): string {
  return format === 'iso' ? ' ' : ', '
}

/** `hourCycle` for a time format; Auto leaves the locale's. */
export function hourCycleFor(format: TimeFormat): Intl.DateTimeFormatOptions['hourCycle'] {
  return format === '24h' ? 'h23' : format === '12h' ? 'h12' : undefined
}

function preferenceOf(options: DateTimeFormatBaseOptions): DateTimeFormatPreference {
  // Reading the shared preference here is what re-renders a page on a change.
  const current = dateTimeFormatPreference()
  return { time: options.preference?.time ?? current.time, date: options.preference?.date ?? current.date }
}

function autoDateFields(style: FormatDateOptions['autoStyle'], weekday: boolean): Intl.DateTimeFormatOptions {
  return {
    ...(weekday ? { weekday: 'short' } : {}),
    year: 'numeric',
    month: style === 'numeric' ? 'numeric' : style === 'long' ? 'long' : 'short',
    day: 'numeric',
  }
}

function timeFields(options: FormatTimeOptions, time: TimeFormat): Intl.DateTimeFormatOptions {
  // Auto keeps the locale's own short time (timeStyle). A chosen 24h/12h is
  // written with explicit fields and hourCycle: hourCycle beside timeStyle is
  // not something every engine has honoured, and timeStyle cannot name the zone.
  const hourCycle = hourCycleFor(time)
  if (!hourCycle && !options.timeZoneName) return { timeStyle: options.seconds ? 'medium' : 'short' }
  return {
    // 24h is zero-padded (09:05) in every locale; a 12-hour time keeps the
    // locale's own hour (9:05 AM).
    hour: hourCycle === 'h23' ? '2-digit' : 'numeric',
    minute: '2-digit',
    ...(options.seconds ? { second: '2-digit' } : {}),
    ...(options.timeZoneName ? { timeZoneName: 'short' } : {}),
    ...(hourCycle ? { hourCycle } : {}),
  }
}

function timeText(date: Date, timeZone: string | undefined, options: FormatTimeOptions, time: TimeFormat): string {
  return formatter(options.locale, { ...timeFields(options, time), timeZone }).format(date)
}

/**
 * A date in the page's date format: "Oct 24, 2026" (Auto, en-US),
 * "24 Oct 2026", "24.10.2026" or "2026-10-24". A `YYYY-MM-DD` value is that
 * calendar day, whatever the time zone; an instant is the day it falls on in
 * `timeZone`. A missing value gives `empty`, an unreadable string itself.
 */
export function formatDate(value: DateTimeInput, options: FormatDateOptions = {}): string {
  const { empty = '—', autoStyle = 'medium', weekday = false } = options
  const resolved = resolve(value, options.timeZone)
  if (resolved.kind === 'empty') return empty
  if (resolved.kind === 'invalid') return resolved.text || empty
  const { date: format } = preferenceOf(options)
  if (format !== 'auto') return explicitDate(calendarParts(resolved.date, resolved.timeZone), format, weekday)
  const fields: Intl.DateTimeFormatOptions = weekday || autoStyle === 'numeric'
    ? autoDateFields(autoStyle, weekday)
    : { dateStyle: autoStyle }
  return formatter(options.locale, { ...fields, timeZone: resolved.timeZone }).format(resolved.date)
}

/**
 * A time of day in the page's time format: the locale's ("3:05 PM" in
 * en-US), "15:05" or "3:05 PM". A `YYYY-MM-DD` day has no time and gives
 * `empty`.
 */
export function formatTime(value: DateTimeInput, options: FormatTimeOptions = {}): string {
  const { empty = '—' } = options
  const resolved = resolve(value, options.timeZone)
  if (resolved.kind === 'empty' || resolved.kind === 'day') return empty
  if (resolved.kind === 'invalid') return resolved.text || empty
  return timeText(resolved.date, resolved.timeZone, zoneNamed(options, resolved.timeZone), preferenceOf(options).time)
}

/**
 * `options` with `timeZoneName` kept only when `timeZone` (where the time is
 * shown; none is the browser's) is not the reader's one zone. A zone that
 * cannot be resolved keeps its name.
 */
function zoneNamed<T extends FormatTimeOptions>(options: T, timeZone: string | undefined): T {
  if (!options.timeZoneName) return options
  const reader = preferredTimeZone() ?? browserTimeZone()
  return sameTimeZone(timeZone ?? browserTimeZone(), reader) ? { ...options, timeZoneName: false } : options
}

/**
 * A date and time in the page's formats: "Oct 24, 2026, 3:05 PM" (Auto,
 * en-US), "24 Oct 2026, 15:05", "24.10.2026, 15:05", "2026-10-24 15:05". A
 * `YYYY-MM-DD` value is a calendar day and shows only the date.
 */
export function formatDateTime(value: DateTimeInput, given: FormatDateTimeOptions = {}): string {
  const { empty = '—', autoStyle = 'medium', weekday = false } = given
  const resolved = resolve(value, given.timeZone)
  if (resolved.kind === 'empty') return empty
  if (resolved.kind === 'invalid') return resolved.text || empty
  if (resolved.kind === 'day') return formatDate(value, given)
  const options = zoneNamed(given, resolved.timeZone)
  const preference = preferenceOf(options)
  if (preference.date !== 'auto') {
    const day = explicitDate(calendarParts(resolved.date, resolved.timeZone), preference.date, weekday)
    return `${day}${dateTimeSeparator(preference.date)}${timeText(resolved.date, resolved.timeZone, options, preference.time)}`
  }
  // Auto in both: one locale format, as the kit wrote it before.
  const autoTime = timeFields(options, 'auto')
  const withDateStyle = 'timeStyle' in autoTime && !weekday && autoStyle !== 'numeric'
  // The reference line's own time fields: its standalone time is what the
  // line holds around its time parts.
  const referenceTime: Intl.DateTimeFormatOptions = withDateStyle || !('timeStyle' in autoTime)
    ? autoTime
    : { hour: 'numeric', minute: '2-digit', ...(options.seconds ? { second: '2-digit' } : {}) }
  const fields: Intl.DateTimeFormatOptions = withDateStyle
    ? { dateStyle: autoStyle, ...autoTime }
    : { ...autoDateFields(autoStyle, weekday), ...referenceTime }
  const reference = formatter(options.locale, { ...fields, timeZone: resolved.timeZone })
  if (preference.time === 'auto') return reference.format(resolved.date)
  // A chosen 24h/12h: the locale's own line with only its time replaced, so
  // the date, what joins it to the time and their order stay the locale's.
  const line = timeSplit(partsAsFormatted(reference, resolved.date))
  if (!line) return reference.format(resolved.date)
  const at = (fieldsOfTime: Intl.DateTimeFormatOptions) =>
    timeSplit(partsAsFormatted(formatter(options.locale, { ...fieldsOfTime, timeZone: resolved.timeZone }), resolved.date))
  const auto = at(referenceTime)
  const chosen = at(timeFields(options, preference.time))
  if (!auto || !chosen) return reference.format(resolved.date)
  // The literals around the Auto time's parts (fr-CA's closing " s", a
  // zone's brackets) belong to the time when the line holds them there:
  // they give way to the chosen time's own (fr-CA 12h "07 s p.m.", el 24h
  // "(UTC)"). What is left joins the time to the date (vi-VN time first).
  const head = auto.before && line.before.endsWith(auto.before) ? line.before.slice(0, -auto.before.length) : line.before
  const tail = line.after.startsWith(auto.after) ? line.after.slice(auto.after.length) : line.after
  return `${head}${chosen.before}${chosen.run}${chosen.after}${tail}`
}

/** A line split at its time: the text before its first time part, the run to its last, and the text after. */
function timeSplit(parts: Intl.DateTimeFormatPart[]): { before: string, run: string, after: string } | undefined {
  const first = parts.findIndex(part => TIME_PARTS.has(part.type))
  if (first < 0) return undefined
  let last = parts.length - 1
  while (!TIME_PARTS.has(parts[last].type)) last -= 1
  const text = (from: number, to?: number) => parts.slice(from, to).map(part => part.value).join('')
  return { before: text(0, first), run: text(first, last + 1), after: text(last + 1) }
}

/**
 * `formatToParts` with the characters `format` writes: V8's `format` puts a
 * plain space where its parts have U+202F ("3:05 PM"), and the kit's text
 * must not change with the path that built it.
 */
function partsAsFormatted(intl: Intl.DateTimeFormat, date: Date): Intl.DateTimeFormatPart[] {
  const text = intl.format(date)
  const parts = intl.formatToParts(date)
  if (parts.reduce((length, part) => length + part.value.length, 0) !== text.length) return parts
  let at = 0
  return parts.map((part) => {
    const value = text.slice(at, at + part.value.length)
    at += part.value.length
    return { ...part, value }
  })
}

/**
 * A month for a heading: the locale's in Auto ("October 2026" in en-US),
 * "October 2026" in English in every other date format.
 */
export function formatMonth(value: DateTimeInput, options: DateTimeFormatBaseOptions = {}): string {
  const { empty = '—' } = options
  const resolved = resolve(value, options.timeZone)
  if (resolved.kind === 'empty') return empty
  if (resolved.kind === 'invalid') return resolved.text || empty
  if (preferenceOf(options).date === 'auto') {
    return formatter(options.locale, { month: 'long', year: 'numeric', timeZone: resolved.timeZone }).format(resolved.date)
  }
  const day = calendarParts(resolved.date, resolved.timeZone)
  return `${LONG_MONTHS[day.month - 1]} ${day.year}`
}

/**
 * A month's name for a month picker, `month` 1–12: the locale's in Auto
 * ("Nov" in en-US, `long`: "November"), English in every other date format,
 * as `formatMonth` names it.
 */
export function formatMonthName(month: number, options: DateTimeFormatBaseOptions & { long?: boolean } = {}): string {
  const { long = false } = options
  if (preferenceOf(options).date !== 'auto') return (long ? LONG_MONTHS : SHORT_MONTHS)[month - 1] ?? ''
  return formatter(options.locale, { month: long ? 'long' : 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month - 1, 15, 12)))
}

/** A year for a heading: the locale's in Auto ("2026" in en-US), the number in every other date format. */
export function formatYear(year: number, options: DateTimeFormatBaseOptions = {}): string {
  if (preferenceOf(options).date !== 'auto') return String(year)
  const date = new Date(Date.UTC(2000, 6, 1, 12))
  date.setUTCFullYear(year)
  return formatter(options.locale, { year: 'numeric', timeZone: 'UTC' }).format(date)
}

const dayKey = (day: CalendarParts) => `${pad(day.year, 4)}-${pad(day.month)}-${pad(day.day)}`

/**
 * The heading of a day group: "Today", "Yesterday", else the day with its
 * weekday in the page's date format ("Sat, Oct 24, 2026" in Auto, en-US;
 * "Sat, 24.10.2026"). Takes a `YYYY-MM-DD` day or an instant (its day in
 * `timeZone`).
 */
export function formatDayHeading(value: DateTimeInput, options: FormatDayHeadingOptions = {}): string {
  const { empty = '—', now = Date.now(), today = 'Today', yesterday = 'Yesterday' } = options
  const resolved = resolve(value, options.timeZone)
  if (resolved.kind === 'empty') return empty
  if (resolved.kind === 'invalid') return resolved.text || empty
  const key = dayKey(calendarParts(resolved.date, resolved.timeZone))
  const current = todayKey(now, options.timeZone)
  if (key === current) return today
  if (key === addLocalDays(current, -1)) return yesterday
  return formatDate(value, { ...options, weekday: true })
}

/**
 * The day it is at `now` (default: now) on the page's zone's clock, as
 * `yyyy-MM-dd`: the chosen zone's (Settings → Account → Preferences), else
 * the browser's. It is the day `formatDayHeading` calls Today and the
 * calendar marks; the runtime's `localDateKey()` is the device's own.
 */
export function todayKey(now: number | Date = Date.now(), timeZone?: string): string {
  return dayKey(calendarParts(new Date(now), timeZone ?? preferredTimeZone()))
}

/** The instants a run of days spans, for an API that filters by `since`/`until`. */
export interface ZoneDayRange {
  since: string
  until: string
}

const DAY_MS = 86_400_000

// `Date.UTC` with the years below 100 as they are (a year still being typed).
function utcOf(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  const at = new Date(0)
  at.setUTCFullYear(year, month - 1, day)
  return at.setUTCHours(hour, minute, second)
}

// A zone's offset at a moment: what its clock reads there, minus UTC.
function zoneOffset(at: number, timeZone: string | undefined): number {
  const parts = formatter('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(at))
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(item => item.type === type)?.value ?? 0)
  return utcOf(part('year'), part('month'), part('day'), part('hour'), part('minute'), part('second')) - Math.floor(at / 1000) * 1000
}

// The instant the day `key` begins on `timeZone`'s clock: its midnight, or
// the first moment after it where a zone skips midnight.
function zoneMidnight(key: string, timeZone: string | undefined): number | null {
  const match = DATE_KEY.test(key) ? key.split('-').map(Number) : null
  if (!match) return null
  const [year, month, day] = match
  const wall = Date.UTC(year, month - 1, day)
  const back = new Date(wall)
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) return null
  const offset = (at: number) => zoneOffset(at, timeZone)
  // The offsets either side of the day cover a clock change on it.
  const candidates = [wall - DAY_MS, wall, wall + DAY_MS].map(near => wall - offset(near))
  const reading = (at: number) => at + offset(at)
  // Midnight on the zone's clock (the first of two where it is repeated) ...
  const exact = candidates.filter(at => reading(at) === wall)
  if (exact.length) return Math.min(...exact)
  // ... or, where the clock skips it, the first moment of the day after the jump.
  const after = candidates.filter(at => reading(at) > wall && reading(at) < wall + DAY_MS)
  return after.length ? Math.min(...after) : null
}

/**
 * From the start of the day `start` to the end of the day `end` (both
 * `yyyy-MM-dd`) on the page's zone's clock (the chosen one, else the
 * browser's; `timeZone` overrides it): the range `todayKey()`'s day and the
 * headings' Today mean. A day a clock change makes 23 or 25 hours long is
 * whole. An invalid day, or an `end` before `start`, gives `null`. The
 * runtime's `localDayRange` is the device's day.
 */
export function dayRange(start: string, end: string = start, timeZone?: string): ZoneDayRange | null {
  const zone = timeZone ?? preferredTimeZone()
  const since = zoneMidnight(start, zone)
  const next = DATE_KEY.test(end) ? addLocalDays(end, 1) : null
  const until = next ? zoneMidnight(next, zone) : null
  if (since === null || until === null || zoneMidnight(end, zone) === null || until <= since) return null
  return { since: new Date(since).toISOString(), until: new Date(until).toISOString() }
}

const TIME_KEY = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?$/

/**
 * The time of day at `at` on the page's zone's clock, as `HH:mm`: what a
 * `TimeInput` beside a `DateInput` on `todayKey(at)` shows for a moment.
 */
export function timeKey(at: number | Date = Date.now(), timeZone?: string): string {
  const time = new Date(Number(at) + zoneOffset(Number(at), timeZone ?? preferredTimeZone()))
  return `${pad(time.getUTCHours())}:${pad(time.getUTCMinutes())}`
}

/**
 * The moment a typed day (`yyyy-MM-dd`) and time (`HH:mm`, or with the seconds
 * a `TimeInput` keeps from its model) name on the page's
 * zone's clock (the chosen one, else the browser's; `timeZone` overrides it),
 * the way back from `todayKey(at)` and `timeKey(at)`. A time the clock goes
 * through twice is the first of the two; one it skips is as much later, as
 * `new Date(y, m, d, h, min)` has it. No day or no time gives `null`.
 */
export function zoneInstant(day: string, time: string, timeZone?: string): string | null {
  const clock = TIME_KEY.exec(time)
  if (!DATE_KEY.test(day) || !clock) return null
  const [year, month, date] = day.split('-').map(Number)
  if (year === 0) return null
  const wall = utcOf(year, month, date, Number(clock[1]), Number(clock[2]), Number(clock[3] ?? 0))
  if (new Date(wall).getUTCMonth() !== month - 1 || new Date(wall).getUTCDate() !== date) return null
  const zone = timeZone ?? preferredTimeZone()
  // The offsets either side cover a clock change near the time.
  const [before, after] = [wall - DAY_MS, wall + DAY_MS].map(near => wall - zoneOffset(near, zone))
  const exact = [before, after].filter(at => at + zoneOffset(at, zone) === wall)
  return new Date(exact.length ? Math.min(...exact) : before).toISOString()
}

export interface FormatShortDayOptions extends DateTimeFormatBaseOptions {
  /** The moment "this year" is counted from. Default: now. */
  now?: number | Date
}

/**
 * A day without its year when it is this year's: "3 Oct" (Named),
 * "03.10" (Dotted, no dot after the month), the locale's month and day in
 * Auto ("Oct 3" in en-US);
 * a day of another year, and every ISO day, in full.
 */
export function formatShortDay(value: DateTimeInput, options: FormatShortDayOptions = {}): string {
  const { empty = '—', now = Date.now() } = options
  const resolved = resolve(value, options.timeZone)
  if (resolved.kind === 'empty') return empty
  if (resolved.kind === 'invalid') return resolved.text || empty
  const day = calendarParts(resolved.date, resolved.timeZone)
  const thisYear = calendarParts(new Date(now), options.timeZone ?? preferredTimeZone()).year
  const { date: format } = preferenceOf(options)
  if (day.year !== thisYear || format === 'iso') return formatDate(value, options)
  if (format === 'named') return `${day.day} ${SHORT_MONTHS[day.month - 1]}`
  if (format === 'dotted') return `${pad(day.day)}.${pad(day.month)}`
  return formatter(options.locale, { month: 'short', day: 'numeric', timeZone: resolved.timeZone }).format(resolved.date)
}

export interface FormatRelativeOptions extends Pick<DateTimeFormatBaseOptions, 'timeZone'> {
  /** The moment it is counted from. Default: now. */
  now?: number | Date
  /** The language of the words. Default: `en`, the kit's own. */
  locale?: string
  /** What a missing value gives. Default: `''`. */
  empty?: string
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
// Within these hours of now a moment is told in hours (or minutes), even
// across midnight: "in 6 hours" at 23:30 for 05:00, not "tomorrow".
const HOURS_SPAN = 6 * HOUR
// Half a unit rounds away from now both ways: +2.5 h and −2.5 h are 3 hours.
const roundAway = (x: number) => Math.sign(x) * Math.round(Math.abs(x))
const relativeFormatters = new Map<string, Intl.RelativeTimeFormat>()
const dayNumber = (day: Pick<CalendarParts, 'year' | 'month' | 'day'>) => Date.UTC(day.year, day.month - 1, day.day) / 86_400_000

/**
 * How far a moment is from now, as a hint beside the moment itself: "in 29
 * days", "tomorrow", "2 hours ago", "in 12 minutes", "now", "in 4 months",
 * "2 years ago". Days are calendar days on the page's zone's clock (the
 * chosen one, else the browser's), the days the date beside it is written
 * in; a moment of the same day there, or within six hours, is told in hours
 * and minutes. A `YYYY-MM-DD` value is that day ("today", "in 3 days").
 * Beyond 60 days, months; beyond a year, years.
 */
export function formatRelative(value: DateTimeInput, options: FormatRelativeOptions = {}): string {
  const { empty = '', locale = 'en' } = options
  const resolved = resolve(value, options.timeZone)
  if (resolved.kind === 'empty') return empty
  if (resolved.kind === 'invalid') return resolved.text || empty
  const key = locale
  let words = relativeFormatters.get(key)
  if (!words) {
    words = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    relativeFormatters.set(key, words)
  }
  const now = new Date(options.now ?? Date.now())
  const zone = options.timeZone ?? preferredTimeZone()
  const today = dayNumber(calendarParts(now, zone))
  if (resolved.kind === 'instant') {
    const ms = resolved.date.getTime() - now.getTime()
    const sameDay = dayNumber(calendarParts(resolved.date, zone)) === today
    if (sameDay || Math.abs(ms) < HOURS_SPAN) {
      if (Math.abs(ms) < MINUTE) return words.format(0, 'second')
      // The unit follows the rounded number: 59.5 minutes is "in 1 hour".
      const minutes = roundAway(ms / MINUTE)
      if (Math.abs(minutes) < 60) return words.format(minutes, 'minute')
      return words.format(roundAway(ms / HOUR), 'hour')
    }
  }
  // A calendar day is that day; an instant, the day it falls on in the zone.
  const days = dayNumber(calendarParts(resolved.date, resolved.kind === 'day' ? 'UTC' : zone)) - today
  if (Math.abs(days) < 60) return words.format(days, 'day')
  const months = roundAway(days / 30.4375)
  if (Math.abs(months) < 12) return words.format(months, 'month')
  return words.format(roundAway(days / 365.25), 'year')
}

export { SHORT_MONTHS as shortMonthNames }

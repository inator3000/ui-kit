// How dates and times are written on this page: one preference every kit
// formatter (`formatDate`, `formatTime`, `formatDateTime`, …) and every kit
// date component reads, and the first day of the week a calendar starts on.
//
// Before sign-in the preference lives in this browser (localStorage, per
// application). Signed in, it is the account's: backend-kit's
// `inator_backend_kit.preferences` keeps it (`/auth/me`'s `preferences`,
// `PATCH /auth/preferences`), so every browser and everything the server
// writes (notifications, push, ntfy) say dates the same way.
// `connectAccountPreferences` (called by the kit's `kit.me()`) switches the
// page over; on the first signed-in load it moves this browser's own choice
// to the account once, unless the account already has one.
import { computed, readonly, shallowRef, type Ref, type ShallowRef } from 'vue'
import { readStoredChoice, writeStoredChoice } from '../runtime/storedChoice'

/** How times are written: the browser locale's way, `15:05` or `3:05 PM`. */
export type TimeFormat = 'auto' | '24h' | '12h'
/** How dates are written: the locale's (`Oct 24, 2026` in en-US), `24 Oct 2026`, `24.10.2026` or `2026-10-24`. */
export type DateFormat = 'auto' | 'named' | 'dotted' | 'iso'
/** The first day of a calendar's week: the locale's, Monday, Sunday or Saturday. */
export type WeekStart = 'auto' | 'mon' | 'sun' | 'sat'

export const TIME_FORMATS: readonly TimeFormat[] = ['auto', '24h', '12h']
export const DATE_FORMATS: readonly DateFormat[] = ['auto', 'named', 'dotted', 'iso']
export const WEEK_STARTS: readonly WeekStart[] = ['auto', 'mon', 'sun', 'sat']

/** The localStorage keys of the preference before sign-in (one set per origin). */
export const TIME_FORMAT_STORAGE_KEY = 'inator.timeFormat'
export const DATE_FORMAT_STORAGE_KEY = 'inator.dateFormat'
export const WEEK_START_STORAGE_KEY = 'inator.weekStart'
export const TIME_ZONE_STORAGE_KEY = 'inator.timeZone'
/** Set once this browser's own choice has gone to an account. */
export const DATE_TIME_MIGRATED_STORAGE_KEY = 'inator.dateTimePreferences.migrated'

/** The page's date and time format (the two the formatters take). */
export interface DateTimeFormatPreference {
  readonly time: TimeFormat
  readonly date: DateFormat
}

/** All four: the format, the clock, the week's first day and the zone (`null`: the browser's). */
export interface DateTimePreferences extends DateTimeFormatPreference {
  readonly weekStart: WeekStart
  readonly timeZone: string | null
}

/** backend-kit's `preferences` (`/auth/me`, `PATCH /auth/preferences`). */
export interface AccountDateTimePreferences {
  date_format: DateFormat
  clock: TimeFormat
  week_start: WeekStart
  time_zone: string | null
  detected_time_zone?: string | null
  detected_locale?: string | null
}

export type AccountDateTimePreferencesPatch = Partial<AccountDateTimePreferences>

/** The backend route the preference is saved through. */
export const ACCOUNT_PREFERENCES_PATH = '/auth/preferences'

export interface ConnectAccountPreferencesOptions {
  /** `/auth/me`'s `preferences`; absent (an older backend) leaves the page on this browser's choice. */
  preferences: AccountDateTimePreferences | null | undefined
  /** `PATCH /auth/preferences` with the fields that change; answers all of them. */
  save: (patch: AccountDateTimePreferencesPatch) => Promise<AccountDateTimePreferences>
  /** The browser's zone and locale, reported for the server's Auto. Default: the browser's. */
  timeZone?: string
  locale?: string
}

// -- state ---------------------------------------------------------------------------

interface State {
  time: ShallowRef<TimeFormat>
  date: ShallowRef<DateFormat>
  weekStart: ShallowRef<WeekStart>
  timeZone: ShallowRef<string | null>
}

let shared: State | null = null
const saving = shallowRef(false)
const error = shallowRef<string | null>(null)
const signedIn = shallowRef(false)
let save: ConnectAccountPreferencesOptions['save'] | null = null
// Each save goes out after the one before has answered: an answer replaces
// all four, so an older one landing last would put back a later change.
let queue: Promise<unknown> = Promise.resolve()

function resolvedZone(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: value }).resolvedOptions().timeZone
  } catch {
    return null
  }
}

/** `value` when `Intl` knows the zone (as it was written: `Europe/Kyiv` stays), else `null`. */
export function knownTimeZone(value: unknown): string | null {
  return resolvedZone(value) ? (value as string) : null
}

/** The two names are one zone (`Europe/Kiev` and `Europe/Kyiv`: the browser's ICU and the server's tzdata may name it apart). */
export function sameTimeZone(a: unknown, b: unknown): boolean {
  const left = resolvedZone(a)
  return left !== null && left === resolvedZone(b)
}

function readStoredZone(): string | null {
  let stored: string | null = null
  try {
    stored = globalThis.localStorage?.getItem(TIME_ZONE_STORAGE_KEY) ?? null
  } catch {
    return null
  }
  return knownTimeZone(stored)
}

function writeStoredZone(zone: string | null) {
  try {
    if (zone) globalThis.localStorage?.setItem(TIME_ZONE_STORAGE_KEY, zone)
    else globalThis.localStorage?.removeItem(TIME_ZONE_STORAGE_KEY)
  } catch {
    // Denied or full storage: the choice holds for this page only.
  }
}

function stored(): DateTimePreferences {
  return {
    time: readStoredChoice(TIME_FORMAT_STORAGE_KEY, TIME_FORMATS, 'auto'),
    date: readStoredChoice(DATE_FORMAT_STORAGE_KEY, DATE_FORMATS, 'auto'),
    weekStart: readStoredChoice(WEEK_START_STORAGE_KEY, WEEK_STARTS, 'auto'),
    timeZone: readStoredZone(),
  }
}

// Read from storage on first use (not at import: the module has no side
// effect, and a server or node test without storage gets Auto).
function load(): State {
  if (shared) return shared
  const initial = stored()
  shared = {
    time: shallowRef(initial.time),
    date: shallowRef(initial.date),
    weekStart: shallowRef(initial.weekStart),
    timeZone: shallowRef(initial.timeZone),
  }
  // Another tab of the same application changed this browser's choice: this
  // page follows, unless it shows the account's.
  globalThis.addEventListener?.('storage', (event: StorageEvent) => {
    if (!shared || signedIn.value) return
    const keys = [TIME_FORMAT_STORAGE_KEY, DATE_FORMAT_STORAGE_KEY, WEEK_START_STORAGE_KEY, TIME_ZONE_STORAGE_KEY]
    if (event.key !== null && !keys.includes(event.key)) return
    adoptLocal(stored())
  })
  return shared
}

function adoptLocal(next: DateTimePreferences) {
  const state = load()
  state.time.value = next.time
  state.date.value = next.date
  state.weekStart.value = next.weekStart
  state.timeZone.value = next.timeZone
}

function adoptAccount(next: AccountDateTimePreferences) {
  const state = load()
  state.time.value = TIME_FORMATS.includes(next.clock) ? next.clock : 'auto'
  state.date.value = DATE_FORMATS.includes(next.date_format) ? next.date_format : 'auto'
  state.weekStart.value = WEEK_STARTS.includes(next.week_start) ? next.week_start : 'auto'
  state.timeZone.value = knownTimeZone(next.time_zone)
}

// -- reading -------------------------------------------------------------------------

/** The current date and time format; read in a render or `computed`, it follows later changes. */
export function dateTimeFormatPreference(): DateTimeFormatPreference {
  const state = load()
  return { time: state.time.value, date: state.date.value }
}

/** All four preferences; read in a render or `computed`, they follow later changes. */
export function dateTimePreferences(): DateTimePreferences {
  const state = load()
  return { time: state.time.value, date: state.date.value, weekStart: state.weekStart.value, timeZone: state.timeZone.value }
}

/** The browser's own zone, or `undefined` where `Intl` cannot say. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}

/** The browser's locale (`navigator.language`), or `undefined`. */
export function browserLocale(): string | undefined {
  return globalThis.navigator?.language || undefined
}

/** The zone instants are shown in: the chosen one, else `undefined` (the browser's). */
export function preferredTimeZone(): string | undefined {
  return load().timeZone.value ?? undefined
}

/** The request header the kit's API client names the page's zone in (backend-kit's `TIME_ZONE_HEADER`). */
export const TIME_ZONE_HEADER = 'X-Timezone'
// An IANA name (`Europe/Kyiv`, `UTC`, `Etc/GMT+3`), never an offset or free text.
const IANA_ZONE_NAME = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/

/**
 * The zone the server counts this page's days in ("today", day boundaries):
 * the one chosen in Settings → Preferences, else the browser's; `undefined`
 * when neither is an IANA name. Read on every request, so a change counts at once.
 */
export function requestTimeZone(): string | undefined {
  const zone = preferredTimeZone() ?? browserTimeZone()
  return zone && zone.length <= 64 && IANA_ZONE_NAME.test(zone) ? zone : undefined
}

// CLDR's first day of the week by region, where `Intl.Locale` cannot say.
const SUNDAY_REGIONS = new Set(('AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ '
  + 'NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW').split(' '))
const SATURDAY_REGIONS = new Set('AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' '))
const LIKELY_REGION: Record<string, string> = {
  en: 'US', ar: 'EG', fa: 'IR', he: 'IL', ja: 'JP', ko: 'KR', pt: 'BR', hi: 'IN', th: 'TH', zh: 'CN',
}

/** The locale's own first day of the week: 0 Sunday, 1 Monday, 6 Saturday. */
export function localeFirstDayOfWeek(locale = browserLocale()): 0 | 1 | 6 {
  if (!locale) return 1
  try {
    const intl = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    const firstDay = intl.getWeekInfo?.().firstDay ?? intl.weekInfo?.firstDay
    if (firstDay === 7) return 0
    if (firstDay === 6) return 6
    if (firstDay === 1) return 1
  } catch {
    // An unknown tag: the table below.
  }
  const [language = '', ...rest] = locale.replace(/_/g, '-').split('-')
  const region = rest.find(part => part.length === 2 || /^\d{3}$/.test(part))?.toUpperCase() ?? LIKELY_REGION[language.toLowerCase()]
  if (region && SUNDAY_REGIONS.has(region)) return 0
  if (region && SATURDAY_REGIONS.has(region)) return 6
  return 1
}

/**
 * The first day of a calendar's week, as `Date.getDay()` counts it (0
 * Sunday, 1 Monday, 6 Saturday): the chosen one, or Auto's, the locale's.
 */
export function firstDayOfWeek(locale?: string): 0 | 1 | 6 {
  const choice = load().weekStart.value
  if (choice === 'sun') return 0
  if (choice === 'mon') return 1
  if (choice === 'sat') return 6
  return localeFirstDayOfWeek(locale)
}

// -- changing ------------------------------------------------------------------------

export interface DateTimePreferenceRefs {
  /** The time format; setting it saves it (the account's when signed in, else this browser's). */
  readonly time: Ref<TimeFormat>
  /** The date format. */
  readonly date: Ref<DateFormat>
  /** The first day of the week. */
  readonly weekStart: Ref<WeekStart>
  /** The zone; `null` is the browser's. */
  readonly timeZone: Ref<string | null>
  /** The preference is the account's (saved on the server), not this browser's. */
  readonly signedIn: Readonly<Ref<boolean>>
  /** A save to the account is on its way. */
  readonly saving: Readonly<Ref<boolean>>
  /** Why the last save was refused; the choice before it is back. */
  readonly error: Readonly<Ref<string | null>>
}

const FIELDS = {
  time: { server: 'clock', key: TIME_FORMAT_STORAGE_KEY },
  date: { server: 'date_format', key: DATE_FORMAT_STORAGE_KEY },
  weekStart: { server: 'week_start', key: WEEK_START_STORAGE_KEY },
  timeZone: { server: 'time_zone', key: TIME_ZONE_STORAGE_KEY },
} as const

type Field = keyof typeof FIELDS

function queued<T>(call: () => Promise<T>): Promise<T> {
  const next = queue.then(call)
  queue = next.catch(() => undefined)
  return next
}

let pending = 0

async function change<F extends Field>(field: F, value: State[F]['value']) {
  const state = load()
  const source = state[field] as ShallowRef<State[F]['value']>
  if (Object.is(source.value, value)) return
  const previous = source.value
  source.value = value
  error.value = null
  const send = save
  if (!send) {
    if (field === 'timeZone') writeStoredZone(value as string | null)
    else writeStoredChoice(FIELDS[field].key, value as string)
    return
  }
  pending += 1
  saving.value = true
  try {
    const answer = await queued(() => send({ [FIELDS[field].server]: value } as AccountDateTimePreferencesPatch))
    if (save === send) adoptAccount(answer)
  } catch {
    // Put the choice before it back, unless a later change replaced it.
    if (save === send && Object.is(source.value, value)) source.value = previous
    if (save === send) error.value = 'The preference could not be saved. Try again.'
  } finally {
    pending -= 1
    saving.value = pending > 0
  }
}

function field<F extends Field>(name: F): Ref<State[F]['value']> {
  const state = load()
  return computed({
    get: () => state[name].value,
    set(next) {
      void change(name, next)
    },
  }) as Ref<State[F]['value']>
}

/**
 * The page's date and time preferences as refs: Settings → Account →
 * Preferences sets them, every kit formatter and date component reads them.
 *
 *   const { time } = useDateTimePreferences()
 *   time.value = '24h'
 */
export function useDateTimePreferences(): DateTimePreferenceRefs {
  return {
    time: field('time'),
    date: field('date'),
    weekStart: field('weekStart'),
    timeZone: field('timeZone'),
    signedIn: readonly(signedIn),
    saving: readonly(saving),
    error: readonly(error),
  }
}

// -- the account ---------------------------------------------------------------------

function migrated(): boolean {
  try {
    return globalThis.localStorage?.getItem(DATE_TIME_MIGRATED_STORAGE_KEY) === '1'
  } catch {
    return true
  }
}

function markMigrated() {
  writeStoredChoice(DATE_TIME_MIGRATED_STORAGE_KEY, '1')
}

/**
 * The page shows (and saves) the signed-in account's preferences from now
 * on. On the first signed-in load in this browser, a choice made here before
 * (the kit's `inator.dateFormat`, `inator.timeFormat`, …) goes to the account
 * where the account still has Auto, once. The browser's zone and locale are
 * reported when they differ from what the account holds, for the server's
 * Auto. Without `preferences` (a backend before backend-kit 2.8.0) nothing
 * changes. Resolves when the account has answered; a refused save leaves the
 * choices showing and is tried again on the next load.
 */
export async function connectAccountPreferences(options: ConnectAccountPreferencesOptions): Promise<void> {
  const account = options.preferences
  if (!account || typeof account !== 'object') return
  const local = stored()
  const patch: AccountDateTimePreferencesPatch = {}
  const firstLoad = !migrated()
  if (firstLoad) {
    if (account.date_format === 'auto' && local.date !== 'auto') patch.date_format = local.date
    if (account.clock === 'auto' && local.time !== 'auto') patch.clock = local.time
    if (account.week_start === 'auto' && local.weekStart !== 'auto') patch.week_start = local.weekStart
    if (!account.time_zone && local.timeZone) patch.time_zone = local.timeZone
  }
  const zone = knownTimeZone(options.timeZone ?? browserTimeZone())
  if (zone && !sameTimeZone(zone, account.detected_time_zone)) patch.detected_time_zone = zone
  const locale = options.locale ?? browserLocale()
  if (locale && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/.test(locale) && locale !== account.detected_locale) {
    patch.detected_locale = locale
  }
  save = options.save
  signedIn.value = true
  error.value = null
  adoptAccount({ ...account, ...patch })
  if (Object.keys(patch).length === 0) {
    if (firstLoad) markMigrated()
    return
  }
  const send = save
  try {
    const answer = await queued(() => send(patch))
    if (save === send) adoptAccount(answer)
    if (firstLoad) markMigrated()
  } catch {
    // The account did not take it: the choices still show, and the next
    // signed-in load tries again.
  }
}

/** Signed out: the page goes back to this browser's own choice. */
export function disconnectAccountPreferences(): void {
  if (!save && !signedIn.value) return
  save = null
  signedIn.value = false
  error.value = null
  adoptLocal(stored())
}

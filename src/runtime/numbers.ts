/**
 * A unit's name by plural form: `[one, other]` for English and other
 * two-form languages, or one entry per `Intl.PluralRules` category
 * (`zero`, `one`, `two`, `few`, `many`) with `other` for the rest.
 */
export type CountUnit =
  | readonly [one: string, other: string]
  | ({ readonly other: string } & Partial<Record<Exclude<Intl.LDMLPluralRule, 'other'>, string>>)

export interface FormatCountOptions {
  /** Text for a missing or non-finite value. Default: an em dash. */
  empty?: string
  /** BCP 47 locale. Default: the browser's locale, like `toLocaleString()`. */
  locale?: string
  /**
   * The language `unit` is written in, when it differs from the number
   * locale: an application whose copy is English everywhere passes `'en'`
   * and gets "21 watches" with uk-UA digits instead of the Ukrainian plural
   * category ("21 watch"). Default: `locale`.
   */
  copyLocale?: string
  /** Name the unit after the number, in the plural form the count needs. */
  unit?: CountUnit
}

const defaultCounts = new Intl.NumberFormat()
const defaultPlurals = new Intl.PluralRules()

function unitFor(value: number, unit: CountUnit, locale: string | undefined): string {
  const category = (locale === undefined ? defaultPlurals : new Intl.PluralRules(locale)).select(value)
  if (Array.isArray(unit)) return category === 'one' ? unit[0] : unit[1]
  const forms = unit as Exclude<CountUnit, readonly [string, string]>
  return forms[category] ?? forms.other
}

/**
 * A count for display, grouped for the reader's locale: 1234567 → "1,234,567"
 * in en-US. With `unit`, the unit follows in the plural form the locale's
 * rules pick: "1 event", "2 events". `null`, `undefined`, `NaN` and
 * infinities give `empty`, without a unit.
 */
export function formatCount(
  value: number | null | undefined,
  { empty = '—', locale, copyLocale = locale, unit }: FormatCountOptions = {},
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return empty
  const count = (locale === undefined ? defaultCounts : new Intl.NumberFormat(locale)).format(value)
  return unit === undefined ? count : `${count} ${unitFor(value, unit, copyLocale)}`
}

export interface FormatDurationOptions {
  /** Text for a missing or non-finite value. Default: an em dash. */
  empty?: string
  /** BCP 47 locale for the digits and grouping. Default: the browser's locale. */
  locale?: string
  /**
   * The language of the unit words ("h", "m"), when it differs from the
   * number locale: `'en'` for English copy. Default: `locale`.
   */
  copyLocale?: string
  /** `Intl` unit width: "3h 42m", "3 hr 42 min", "3 hours 42 minutes". Default: `'narrow'`. */
  unitDisplay?: 'narrow' | 'short' | 'long'
}

const NUMBER_PARTS = new Set(['integer', 'group', 'decimal', 'fraction'])

/** `value` in `unit`, worded in `copyLocale` with the number written for `locale`. */
function formatUnit(value: number, unit: 'hour' | 'minute', options: FormatDurationOptions): string {
  const { locale, copyLocale = locale, unitDisplay = 'narrow' } = options
  const parts = new Intl.NumberFormat(copyLocale, { style: 'unit', unit, unitDisplay }).formatToParts(value)
  const first = parts.findIndex(part => NUMBER_PARTS.has(part.type))
  // Some languages write a lone unit without the number ("دقيقة" for 1).
  if (first === -1) return parts.map(part => part.value).join('')
  let last = first
  while (last + 1 < parts.length && NUMBER_PARTS.has(parts[last + 1].type)) last += 1
  const number = (locale === undefined ? defaultCounts : new Intl.NumberFormat(locale)).format(value)
  return [...parts.slice(0, first).map(part => part.value), number, ...parts.slice(last + 1).map(part => part.value)].join('')
}

/**
 * A duration given in minutes, as hours and minutes: 222 → "3h 42m",
 * 180 → "3h", 42 → "42m", 0 → "0m" in English. The digits and grouping come
 * from `locale`, the unit words from `copyLocale`, so English copy on a uk-UA
 * account reads "1 234h 5m" instead of "1 234г 5х". Minutes are rounded to
 * whole minutes; hours are the largest unit. `null`, `undefined`, `NaN` and
 * infinities give `empty`.
 */
export function formatDuration(
  minutes: number | null | undefined,
  options: FormatDurationOptions = {},
): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return options.empty ?? '—'
  const total = Math.round(Math.abs(minutes))
  const hours = Math.floor(total / 60)
  const rest = total % 60
  const words = [
    ...(hours > 0 ? [formatUnit(hours, 'hour', options)] : []),
    ...(rest > 0 || hours === 0 ? [formatUnit(rest, 'minute', options)] : []),
  ].join(' ')
  return minutes < 0 && total > 0 ? `-${words}` : words
}

export interface FormatBytesOptions {
  /** Text for a missing, negative or non-finite size. Default: an em dash. */
  empty?: string
  /** BCP 47 locale for the digits. Default: the browser's locale. */
  locale?: string
  /** Digits after the decimal point above bytes. Default: 1. */
  fractionDigits?: number
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const

/**
 * A size in bytes for display, in steps of 1024: 532 → "532 B",
 * 1536 → "1.5 KB", 5 * 1024 ** 3 → "5.0 GB" in English. Whole bytes have no
 * fraction; the rest keep `fractionDigits`, so a column of sizes lines up.
 */
export function formatBytes(
  bytes: number | null | undefined,
  { empty = '—', locale, fractionDigits = 1 }: FormatBytesOptions = {},
): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return empty
  let value = bytes
  let unit = 0
  const rounded = () => Number(value.toFixed(unit === 0 ? 0 : fractionDigits))
  // Carry on what is shown: 1023.96 KB is "1.0 MB", not "1,024.0 KB".
  while (rounded() >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  const digits = unit === 0 ? 0 : fractionDigits
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
  return `${number} ${BYTE_UNITS[unit]}`
}

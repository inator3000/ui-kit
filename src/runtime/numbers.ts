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
  { empty = '—', locale, unit }: FormatCountOptions = {},
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return empty
  const count = (locale === undefined ? defaultCounts : new Intl.NumberFormat(locale)).format(value)
  return unit === undefined ? count : `${count} ${unitFor(value, unit, locale)}`
}

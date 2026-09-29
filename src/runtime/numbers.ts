export interface FormatCountOptions {
  /** Text for a missing or non-finite value. Default: an em dash. */
  empty?: string
  /** BCP 47 locale. Default: the browser's locale, like `toLocaleString()`. */
  locale?: string
}

const defaultCounts = new Intl.NumberFormat()

/**
 * A count for display, grouped for the reader's locale: 1234567 → "1,234,567"
 * in en-US. `null`, `undefined`, `NaN` and infinities give `empty`.
 */
export function formatCount(
  value: number | null | undefined,
  { empty = '—', locale }: FormatCountOptions = {},
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return empty
  return (locale === undefined ? defaultCounts : new Intl.NumberFormat(locale)).format(value)
}

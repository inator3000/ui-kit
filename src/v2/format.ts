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

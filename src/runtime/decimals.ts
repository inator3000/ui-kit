// Typed decimals arrive with a comma from decimal keyboards in many locales,
// so both separators are accepted. Anything else that is not blank is invalid
// rather than null, so a form can refuse it instead of saving "no value".
const DECIMAL_INPUT = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/
// "1,000" is a thousand as often as it is one; refusing it beats guessing.
const THOUSANDS_COMMA = /^[+-]?[1-9]\d{0,2},\d{3}$/

/** A typed decimal: blank is a valid `null`, anything unreadable is invalid. */
export type DecimalInput = { valid: true; value: number | null } | { valid: false }

/**
 * Reads a decimal a person typed: `80.5` and `80,5` are both 80.5, blank is
 * `null`. Text that is not one plain number (`80,5,1`, `1e3`, `1,000`, which
 * reads as a thousand in some locales and as one in others) is invalid, so the
 * form can say so instead of storing a different value.
 */
export function parseDecimalInput(value: string | number | null | undefined): DecimalInput {
  if (value === null || value === undefined) return { valid: true, value: null }
  if (typeof value === 'number') return Number.isFinite(value) ? { valid: true, value } : { valid: false }
  const trimmed = value.trim()
  if (!trimmed) return { valid: true, value: null }
  if (!DECIMAL_INPUT.test(trimmed) || THOUSANDS_COMMA.test(trimmed)) return { valid: false }
  return { valid: true, value: Number(trimmed.replace(',', '.')) }
}

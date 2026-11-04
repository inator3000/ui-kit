/** What a person typed, read as a number: "1 234,5" → 1234.5; nothing, or not a number → null. */
export function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/\s/g, '').replace(',', '.')
  if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : null
}

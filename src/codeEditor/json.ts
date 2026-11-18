/**
 * The text as JSON laid out with `indent` spaces, or null when it is not
 * JSON. Keys keep their order and strings their content.
 */
export function formatJson(text: string, indent = 2): string | null {
  if (!text.trim()) return null
  try {
    return `${JSON.stringify(JSON.parse(text), null, indent)}\n`
  } catch {
    return null
  }
}

/**
 * The offsets in `text` just after each character that is not layout
 * (whitespace outside a string), in order.
 */
function* significant(text: string): Generator<number> {
  let quoted = false
  let escaped = false
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at]
    if (quoted) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') quoted = false
    } else if (/\s/.test(char)) {
      continue
    } else if (char === '"') {
      quoted = true
    }
    yield at + 1
  }
}

/**
 * Where `offset` in `before` lands in `after`, the same JSON laid out anew:
 * after as many characters that are not layout, so a caret stays at the
 * key or value it was at, however the lines moved.
 */
export function relayoutOffset(before: string, after: string, offset: number): number {
  let wanted = 0
  for (const end of significant(before)) {
    if (end > offset) break
    wanted += 1
  }
  if (wanted === 0) return 0
  let count = 0
  for (const end of significant(after)) {
    count += 1
    if (count === wanted) return end
  }
  return after.length
}

/**
 * The text as JSON laid out with `indent` spaces, or null when it is not
 * JSON or when laying it out would change more than its layout: a key
 * given twice (the last one would stay), a number past 2^53 or written
 * another way (`1.50`, `1e3`), an escape written another way (`\/`,
 * `\u00e9`), an object whose keys include whole numbers out of ascending
 * order or after other keys (JSON.parse puts those first). Otherwise keys
 * keep their order.
 */
export function formatJson(text: string, indent = 2): string | null {
  if (!text.trim()) return null
  let after: string
  try {
    after = `${JSON.stringify(JSON.parse(text), null, indent)}\n`
  } catch {
    return null
  }
  return content(after) === content(text) ? after : null
}

/** The text without its layout: each character that is not whitespace outside a string. */
function content(text: string): string {
  let out = ''
  for (const end of significant(text)) out += text[end - 1]
  return out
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
 * Where `offset` in `before` lands in `after`, the same JSON laid out anew
 * (as `formatJson` gives it, the same characters but for the layout):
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

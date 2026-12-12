import { StreamLanguage, type StringStream, foldService } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { tags } from '@lezer/highlight'

// YAML for the code field: keys, strings, numbers, true, false and null in
// the colours JSON has, comments, anchors, tags and block-scalar marks of
// their own, and each block folded by its indentation. Only what the field
// draws: reading the text is @inator3000/ui-kit/data-format's. A word is drawn
// as data-format reads it: `1.10`, `no` and `~` as text.

type State = {
  // The quote a string that runs past its line is in.
  quote: '"' | "'" | null
  // The indentation of the line a block scalar (`|`, `>`) opened on: lines
  // indented deeper (and blank ones) are its text.
  block: number | null
  // How deep in `[ ]` and `{ }` the text is.
  flow: number
  indent: number
}

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/

/** What comes after a key: its ':' and a space, the line's end, or (in brackets) the next mark. */
const KEY_END = /^[ \t]*:(?=[ \t]|$|[,[\]{}])/

function quoted(stream: StringStream, state: State): string {
  while (!stream.eol()) {
    const char = stream.next()
    if (state.quote === '"' && char === '\\') stream.next()
    else if (char === state.quote) {
      // '' inside single quotes is one quote.
      if (char === "'" && stream.peek() === "'") stream.next()
      else {
        state.quote = null
        break
      }
    }
  }
  return 'string'
}

function plain(stream: StringStream, state: State): string {
  const start = stream.pos
  while (!stream.eol()) {
    const char = stream.peek() as string
    const rest = stream.string.slice(stream.pos)
    if (char === ':' && (/^:(?:[ \t]|$)/.test(rest) || (state.flow > 0 && /^:[,[\]{}]/.test(rest)))) break
    if (char === '#' && /[ \t]/.test(stream.string.charAt(stream.pos - 1))) break
    if (state.flow > 0 && /[,[\]{}]/.test(char)) break
    stream.next()
  }
  const word = stream.string.slice(start, stream.pos)
  const trimmed = word.trimEnd()
  stream.backUp(word.length - trimmed.length)
  if (KEY_END.test(stream.string.slice(stream.pos))) return 'key'
  if (trimmed === 'true' || trimmed === 'false') return 'bool'
  if (trimmed === 'null') return 'null'
  if (NUMBER.test(trimmed) && String(Number(trimmed)) === trimmed) return 'number'
  return 'string'
}

const parser = {
  name: 'yaml',
  startState: (): State => ({ quote: null, block: null, flow: 0, indent: 0 }),
  copyState: (state: State): State => ({ ...state }),
  token(stream: StringStream, state: State): string | null {
    if (stream.sol()) {
      state.indent = stream.indentation()
      if (state.block !== null) {
        if (/^\s*$/.test(stream.string) || state.indent > state.block) {
          stream.skipToEnd()
          return /^\s*$/.test(stream.string) ? null : 'string'
        }
        state.block = null
      }
    }
    if (state.quote) return quoted(stream, state)
    if (stream.eatSpace()) return null
    const char = stream.peek() as string
    if (char === '#' && (stream.pos === 0 || /\s/.test(stream.string.charAt(stream.pos - 1)))) {
      stream.skipToEnd()
      return 'comment'
    }
    if (stream.sol() && stream.match(/^(?:---|\.\.\.)(?=\s|$)/)) return 'meta'
    if (char === '"' || char === "'") {
      // A quoted key, as JSON writes them: its ':' may come right after.
      if (
        stream.match(/^"(?:[^"\\]|\\.)*"(?=[ \t]*:)/) ||
        stream.match(/^'(?:[^']|'')*'(?=[ \t]*:)/)
      )
        return 'key'
      stream.next()
      state.quote = char
      return quoted(stream, state)
    }
    if (stream.match(/^[-?:](?=[ \t]|$)/)) return 'punctuation'
    if (char === ':' ) {
      stream.next()
      return 'punctuation'
    }
    if (char === '[' || char === '{') {
      stream.next()
      state.flow += 1
      return char === '[' ? 'squareBracket' : 'brace'
    }
    if (char === ']' || char === '}') {
      stream.next()
      state.flow = Math.max(0, state.flow - 1)
      return char === ']' ? 'squareBracket' : 'brace'
    }
    if (char === ',') {
      stream.next()
      return 'punctuation'
    }
    if (/[&*!]/.test(char)) {
      stream.match(/^[&*!][^\s,[\]{}]*/)
      return 'meta'
    }
    if (stream.match(/^[|>][-+0-9]*(?=[ \t]*(?:#.*)?$)/)) {
      state.block = state.indent
      return 'meta'
    }
    return plain(stream, state)
  },
  tokenTable: {
    key: tags.propertyName,
    string: tags.string,
    number: tags.number,
    bool: tags.bool,
    null: tags.null,
    comment: tags.lineComment,
    meta: tags.meta,
    punctuation: tags.separator,
    squareBracket: tags.squareBracket,
    brace: tags.brace,
  },
  languageData: { commentTokens: { line: '#' } },
}

export const yamlLanguage = StreamLanguage.define(parser)

const indentOf = (text: string) => /^[ \t]*/.exec(text)?.[0].length ?? 0
const blank = (text: string) => /^\s*(?:#.*)?$/.test(text)

/**
 * A block by its indentation: the lines after one, indented deeper, up to
 * the last of them (blank lines and comments between them go along). A
 * key's list written at the key's own indentation (`- ` lines) is its too.
 */
export const yamlFolding = foldService.of((state: EditorState, from: number) => {
  const line = state.doc.lineAt(from)
  if (blank(line.text)) return null
  const indent = indentOf(line.text)
  const key = /:\s*(?:#.*)?$/.test(line.text) && !/^\s*-\s/.test(line.text)
  let end: number | null = null
  for (let number = line.number + 1; number <= state.doc.lines; number += 1) {
    const next = state.doc.line(number)
    if (blank(next.text)) continue
    const deeper = indentOf(next.text)
    if (deeper < indent || (deeper === indent && !(key && /^\s*-(?:\s|$)/.test(next.text)))) break
    end = next.to
  }
  return end === null ? null : { from: line.to, to: end }
})

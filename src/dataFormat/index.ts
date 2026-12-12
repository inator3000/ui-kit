// @inator3000/ui-kit/data-format: data written as YAML or JSON text, read and
// written back, for a field where a person edits a definition as text (the
// CodeEditor's `language`). It loads js-yaml: import it lazily, where the
// field shows, as the CodeEditor itself.
import * as yaml from 'js-yaml'
import { FAILSAFE_SCHEMA, Type, YAMLException, dump, load } from 'js-yaml'

// js-yaml's own types, which its type declarations leave out.
const { types } = yaml as unknown as { types: Record<'null' | 'bool' | 'int' | 'float' | 'timestamp', Type> }

export type DataFormat = 'yaml' | 'json'

/** Where reading stopped: 1-based line and column, when the reader said. */
export type DataProblem = { problem: string; line?: number; column?: number }

/** The value read, or what stopped it (`problem: ''` while the text is empty). */
export type DataParsed = { value: unknown } | DataProblem

// A scalar that is not quoted is a number, true, false or null only as JSON
// writes it, so a value never changes from what was written: `no`, `on`,
// `yes` and `off` are words, `1.10`, `012`, `0x1f`, `1e3` and `.inf` text
// (a number only where writing it back gives the same `1.1`, `12`, `1000`),
// `~`, `True` and `NULL` too, and a date stays its text.
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/

const strictNull = new Type('tag:yaml.org,2002:null', {
  kind: 'scalar',
  resolve: (text: string) => text === 'null' || text === '',
  construct: () => null,
  predicate: (value: unknown) => value === null,
  represent: () => 'null',
})

const strictBool = new Type('tag:yaml.org,2002:bool', {
  kind: 'scalar',
  resolve: (text: string) => text === 'true' || text === 'false',
  construct: (text: string) => text === 'true',
  predicate: (value: unknown) => typeof value === 'boolean',
  represent: (value: object) => String(value),
})

const strictNumber = new Type('tag:yaml.org,2002:float', {
  kind: 'scalar',
  resolve: (text: string) => NUMBER.test(text) && String(Number(text)) === text,
  construct: (text: string) => Number(text),
  predicate: (value: unknown) => typeof value === 'number' && Number.isFinite(value),
  represent: (value: object) => String(value),
})

// Read back only what it says: neither YAML's other readings of a word nor
// its dates, merge keys or binary.
const READ = FAILSAFE_SCHEMA.extend({ implicit: [strictNull, strictBool, strictNumber] })

// Written back, a word a YAML 1.2 reader would take for something else is
// quoted: `'1.10'`, `'True'`, `'2026-11-25'`, `'~'`. This tag reads nothing;
// it only says such a word needs its quotes. YAML 1.1's other booleans and
// base-60 numbers (`y`, `n`, `yes`, `no`, `on`, `off`, `1:20`) are words to
// this reader and to YAML 1.2, so they stay plain: a label's `y: 0.4` is
// written as `y: 0.4`, not `'y': 0.4`.
const elsewhere = [types.null, types.bool, types.int, types.float, types.timestamp]
const ambiguous = new Type('tag:inator.ui-kit,2026:ambiguous', {
  kind: 'scalar',
  resolve: (text: string) => elsewhere.some((type) => type.resolve(text)),
  predicate: () => false,
})
const WRITE = READ.extend({ implicit: [ambiguous] })

/** The 1-based line and column of `offset` in `text`. */
function place(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(0, Math.min(offset, text.length)))
  const lines = before.split('\n')
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 }
}

/** "Line 3, column 5: …" */
function said(problem: string, at?: { line: number; column: number }): DataProblem {
  if (!at) return { problem }
  return { problem: `Line ${at.line}, column ${at.column}: ${problem}`, ...at }
}

/**
 * Where JSON reading stops in `text`: the offset of the first character it
 * cannot take, or null when it reads (or nests too deep to say).
 */
function jsonStopsAt(text: string): number | null {
  let at = 0
  const stop = (): never => {
    throw at
  }
  const space = () => {
    while (at < text.length && ' \t\n\r'.includes(text[at])) at += 1
  }
  const string = () => {
    at += 1
    while (at < text.length) {
      const char = text[at]
      if (char === '"') {
        at += 1
        return
      }
      if (char < ' ') stop()
      if (char === '\\') {
        at += 1
        if (!/["\\/bfnrtu]/.test(text[at] ?? '')) stop()
        if (text[at] === 'u') {
          if (!/^[0-9a-fA-F]{4}/.test(text.slice(at + 1, at + 5))) stop()
          at += 4
        }
      }
      at += 1
    }
    stop()
  }
  const value = (): void => {
    space()
    const open = text[at]
    if (open === '{' || open === '[') {
      const close = open === '{' ? '}' : ']'
      at += 1
      space()
      if (text[at] === close) {
        at += 1
        return
      }
      for (;;) {
        if (open === '{') {
          space()
          if (text[at] !== '"') stop()
          string()
          space()
          if (text[at] !== ':') stop()
          at += 1
        }
        value()
        space()
        if (text[at] === ',') at += 1
        else if (text[at] === close) {
          at += 1
          return
        } else stop()
      }
    }
    if (open === '"') return string()
    const word = /^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(text.slice(at))
    if (!word) stop()
    at += (word as RegExpExecArray)[0].length
  }
  try {
    value()
    space()
    if (at < text.length) stop()
    return null
  } catch (thrown) {
    return typeof thrown === 'number' ? thrown : null
  }
}

function parseJson(text: string): DataParsed {
  try {
    return { value: JSON.parse(text) }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    // V8: "… in JSON at position 37 (line 3 column 5)", or no place at all
    // ("Unexpected token '}', …"); Firefox: "JSON.parse: … at line 3
    // column 5 of the JSON data".
    const position = /position (\d+)/.exec(message)
    const lineColumn = /line (\d+) column (\d+)/.exec(message)
    const stops = position ? Number(position[1]) : lineColumn ? null : jsonStopsAt(text)
    const at =
      stops !== null
        ? place(text, stops)
        : lineColumn
          ? { line: Number(lineColumn[1]), column: Number(lineColumn[2]) }
          : undefined
    const plain = message
      .replace(/^JSON\.parse: /, '')
      .replace(
        / in JSON at position \d+.*$|\s*\(line \d+ column \d+\)$| at line \d+ column \d+ of the JSON data$|, "[\s\S]*" is not valid JSON$/,
        '',
      )
    return said(plain, at)
  }
}

function parseYaml(text: string): DataParsed {
  let value: unknown
  // Where the first anchor (`&a`) is written: anchors and aliases are
  // refused, whatever they name (a scalar too), not expanded. js-yaml files
  // an anchor as its node is read (a list or mapping as it opens, a scalar
  // as it closes); its `&name` is the last one written before that.
  let anchored: { line: number; column: number } | null = null
  try {
    value = load(text, {
      schema: READ,
      listener(_event, state) {
        if (anchored) return
        const map = (state as unknown as { anchorMap?: Record<string, unknown> }).anchorMap
        const name = map ? Object.keys(map)[0] : undefined
        if (name === undefined) return
        let at = -1
        for (const found of text.slice(0, state.position).matchAll(/&([^\s,[\]{}]+)/g))
          if (found[1] === name) at = found.index
        anchored = place(text, at < 0 ? state.position : at)
      },
    })
  } catch (error) {
    if (error instanceof YAMLException) {
      const mark = error.mark as { line?: number; column?: number } | undefined
      return said(
        error.reason || error.message,
        mark && typeof mark.line === 'number'
          ? { line: mark.line + 1, column: (mark.column ?? 0) + 1 }
          : undefined,
      )
    }
    return said(error instanceof Error ? error.message : String(error))
  }
  if (anchored) return said('Anchors and aliases (& and *) are not supported: write the value out', anchored)
  return { value }
}

// Text that starts as JSON does: `{"` or `{}`, or `[` and then what JSON
// puts first in a list (`"`, `[`, `{"`, `]`, a number, true, false, null;
// YAML flow lists that start so are read as JSON too): a JSON paste or file. When JSON refuses it, its problem is what is
// said, not a YAML reading of it that would turn `1.0` into text or a
// missing value into null. YAML's own flow style (`{name: Garage}`,
// `[Garage, Kitchen]`, `[{name: Garage}]`) is YAML.
const LOOKS_JSON =
  /^\s*(?:\{\s*["}]|\[\s*(?:["[\]]|\{\s*["}]|-?\d|(?:true|false|null)\s*[,\]]))/

/**
 * The text read as `format`, or what stopped it, with its line and column.
 * YAML reads JSON as well: text that starts as JSON does (`{"`, `{}`, a `[`
 * and then a string, list, object, number or literal) is read as `JSON.parse` reads it (`1.0` stays a number there), its problem
 * JSON's, so a JSON file or paste keeps working in a YAML field; YAML's own
 * `{a: 1}` is YAML. Unquoted, YAML gives a number, true,
 * false or null only as JSON writes it (`no`, `on` and `1.10` stay text);
 * anchors and aliases are refused, a key given twice too.
 */
export function parseData(text: string, format: DataFormat): DataParsed {
  if (!text.trim()) return { problem: '' }
  if (format === 'json') return parseJson(text)
  if (LOOKS_JSON.test(text)) return parseJson(text)
  return parseYaml(text)
}

/**
 * `value` as `format` with two spaces and a final newline. YAML: keys in the
 * value's own order, no anchors or aliases, no line folded however long, and
 * a word a YAML 1.2 reader would take for a number, a boolean, null or a
 * date quoted (`'1.10'`, `'True'`); YAML 1.1's `y`, `no`, `on` and the like
 * plain. `parseData` reads it back as the same value.
 */
export function stringifyData(value: unknown, format: DataFormat): string {
  if (format === 'json') return `${JSON.stringify(value, null, 2)}\n`
  return dump(value, { schema: WRITE, indent: 2, noRefs: true, lineWidth: -1, sortKeys: false, noCompatMode: true })
}

/**
 * The same data written as `to`: `text` when the formats are the same or it
 * is empty, else what stopped reading it. What only the text held (comments,
 * quotes not needed, layout) does not come along.
 */
export function convertData(text: string, from: DataFormat, to: DataFormat): { text: string } | DataProblem {
  if (from === to || !text.trim()) return { text }
  const parsed = parseData(text, from)
  if (!('value' in parsed)) return parsed
  return { text: stringifyData(parsed.value, to) }
}

type Node = { start: number; end: number; result: unknown; children: Node[] }

/** The nodes js-yaml composed reading `text`, as a tree; null when it is not YAML. */
function compose(text: string): Node | null {
  const root: Node = { start: 0, end: 0, result: undefined, children: [] }
  const stack: Node[] = [root]
  try {
    load(text, {
      schema: READ,
      listener(event, state) {
        if (event === 'open') {
          stack.push({ start: state.position, end: state.position, result: undefined, children: [] })
        } else {
          const node = stack.pop() as Node
          node.end = state.position
          node.result = state.result
          stack.at(-1)?.children.push(node)
        }
      },
    })
  } catch {
    return null
  }
  return root.children[0] ?? null
}

/** A node as itself: past the wrappers around it holding the same value. */
function unwrap(node: Node): Node {
  let at = node
  while (at.children.length === 1 && at.children[0].result === at.result) at = at.children[0]
  return at
}

/**
 * Where the key at `path` starts in `text` (YAML, or JSON, which YAML reads):
 * its offset, or null when the text has no such key or is not YAML. For a
 * server's problem ("Unknown field") to name the line it is on.
 */
export function locateKey(text: string, path: readonly (string | number)[]): number | null {
  if (!path.length || typeof path.at(-1) !== 'string') return null
  let node = compose(text)
  for (const [index, part] of path.entries()) {
    if (!node) return null
    node = unwrap(node)
    if (typeof part === 'number') {
      if (!Array.isArray(node.result)) return null
      node = node.children[part] ?? null
      continue
    }
    if (!node.result || typeof node.result !== 'object' || Array.isArray(node.result)) return null
    // A mapping's children are its keys, each followed by ':', and their
    // values (none where a key has no value).
    const kids = node.children
    let found: Node | null = null
    for (let at = 0; at < kids.length; at += 1) {
      const kid = kids[at]
      if (!/^[ \t]*:/.test(text.slice(kid.end, kid.end + 64)) || kid.result !== part) continue
      if (index === path.length - 1) return kid.start
      const next = kids[at + 1]
      found = next && !/^[ \t]*:/.test(text.slice(next.end, next.end + 64)) ? next : null
      break
    }
    node = found
  }
  return null
}

/** The 1-based line `offset` is on in `text`. */
export function lineAt(text: string, offset: number): number {
  return place(text, offset).line
}

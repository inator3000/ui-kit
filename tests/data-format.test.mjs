import assert from './support/assert.mjs'
import test from 'node:test'
import { convertData, lineAt, locateKey, parseData, stringifyData } from '../dist/data-format.js'

// @inator3000/ui-kit/data-format: a definition edited as YAML or JSON text, read
// back as the same data whichever way it went, with where reading stopped.

const PAGE = {
  name: 'Garage',
  cards: [
    { kind: 'query', title: 'RAM', query: 'tag:ram', top_n: 8, hidden: true, field: null, tiles: [] },
    { kind: 'note', title: 'no', text: 'Line one\nLine two\n', ratio: 0.5, order: {}, version: '1.10' },
  ],
}

const value = (parsed) => {
  assert.ok('value' in parsed, JSON.stringify(parsed))
  return parsed.value
}

test('YAML written from the data reads back as the same data, and again as the same YAML', () => {
  const yaml = stringifyData(PAGE, 'yaml')
  assert.deepEqual(value(parseData(yaml, 'yaml')), PAGE)
  const json = convertData(yaml, 'yaml', 'json')
  assert.deepEqual(JSON.parse(json.text), PAGE)
  assert.equal(convertData(json.text, 'json', 'yaml').text, yaml)
})

test('YAML keeps the keys in the order the data has them', () => {
  const yaml = stringifyData({ name: 'b', cards: [], a: 1 }, 'yaml')
  assert.deepEqual(yaml.split('\n').filter(Boolean).map((line) => line.split(':')[0]), ['name', 'cards', 'a'])
})

test('words YAML 1.1 or its core schema would read otherwise stay the text they were', () => {
  const words = ['no', 'on', 'yes', 'off', 'y', 'n', '1.10', '012', '0x1f', '1e3', '.inf', '~', 'null', 'true', 'True', '2026-11-25', '']
  const data = Object.fromEntries(words.map((word, index) => [`w${index}`, word]))
  assert.deepEqual(value(parseData(stringifyData(data, 'yaml'), 'yaml')), data)
})

test('unquoted, only what JSON would write is a number, true, false or null', () => {
  const read = value(parseData('a: no\nb: on\nc: 1.10\nd: 1.1\ne: 8\nf: true\ng: null\nh: ~\ni: 012\nj: -3\nk: 2026-11-25\nl: .inf\nm:\n', 'yaml'))
  assert.deepEqual(read, { a: 'no', b: 'on', c: '1.10', d: 1.1, e: 8, f: true, g: null, h: '~', i: '012', j: -3, k: '2026-11-25', l: '.inf', m: null })
})

test('a word a YAML 1.2 reader would read as something else is written quoted', () => {
  const yaml = stringifyData({ a: 'True', b: '1.10', c: '2026-11-25', d: '~', e: 'null' }, 'yaml')
  assert.match(yaml, /^a: 'True'$/m)
  assert.match(yaml, /^b: '1\.10'$/m)
  assert.match(yaml, /^c: '2026-11-25'$/m)
  assert.match(yaml, /^d: '~'$/m)
  assert.match(yaml, /^e: 'null'$/m)
})

test('y, n, yes, no, on and off, booleans only to YAML 1.1, are written plain as keys and values', () => {
  const words = ['y', 'Y', 'n', 'N', 'yes', 'Yes', 'no', 'NO', 'on', 'On', 'off', 'OFF']
  const data = { x: 1, y: 0.4, ...Object.fromEntries(words.map((word) => [`k${word}`, word])), n: words }
  const yaml = stringifyData(data, 'yaml')
  assert.match(yaml, /^x: 1$/m)
  assert.match(yaml, /^y: 0\.4$/m)
  for (const word of words) {
    assert.match(yaml, new RegExp(`^k${word}: ${word}$`, 'm'))
    assert.match(yaml, new RegExp(`^  - ${word}$`, 'm'))
  }
  assert.match(yaml, /^n:$/m)
  assert.deepEqual(value(parseData(yaml, 'yaml')), data)
  // A base-60 looking word, a number only to YAML 1.1, stays plain too.
  assert.match(stringifyData({ at: '1:20' }, 'yaml'), /^at: 1:20$/m)
})

test('a label template read, written and read again is the same, its y plain', () => {
  const text = 'name: Shelf\nsize: 12x40\nitems:\n  - qrcode: {x: 0, y: 0, size: 12}\n  - text: "{name}"\n    x: 13\n    y: 0.4\n    bold: yes\n'
  const first = value(parseData(text, 'yaml'))
  assert.equal(first.items[1].y, 0.4)
  assert.equal(first.items[1].bold, 'yes')
  const written = stringifyData(first, 'yaml')
  assert.match(written, /^ {4}y: 0\.4$/m)
  assert.match(written, /^ {6}y: 0$/m)
  assert.doesNotMatch(written, /'y'/)
  assert.deepEqual(value(parseData(written, 'yaml')), first)
  assert.equal(stringifyData(value(parseData(written, 'yaml')), 'yaml'), written)
})

test('JSON pasted where YAML is edited reads as JSON reads it', () => {
  const json = '{\n\t"name": "Garage",\n\t"cards": [{"kind": "query", "top_n": 1.0, "query": "a\\/b"}]\n}'
  assert.deepEqual(value(parseData(json, 'yaml')), JSON.parse(json))
  assert.deepEqual(value(parseData(JSON.stringify(PAGE), 'yaml')), PAGE)
  // JSON with a slip is JSON's problem, not a YAML reading with 1.0 as text.
  for (const slip of ['{"w": 1.0, "h": 2.50, "t": "a",}', '{"w": 1.0, "h": }', '{"w": 1.0, "h": 2 # todo\n}', '[1.0, ]']) {
    const read = parseData(slip, 'yaml')
    assert.ok(!('value' in read), `${slip} read as ${JSON.stringify(read)}`)
    assert.equal(read.problem, parseData(slip, 'json').problem)
  }
  assert.ok('problem' in convertData('{"w": 1.0, "n": 3,}', 'yaml', 'json'))
  assert.ok(!('value' in parseData('["a", 1.0,]', 'yaml')))
  // An array of objects or of JSON's words is JSON too: its numbers stay numbers, its slips are JSON's.
  assert.deepEqual(value(parseData('[{"w": 1.0}]', 'yaml')), [{ w: 1 }])
  assert.deepEqual(value(parseData('[true, 1.0]', 'yaml')), [true, 1])
  assert.equal(parseData('[{"w": 1.0,}]', 'yaml').problem, parseData('[{"w": 1.0,}]', 'json').problem)
  // YAML's own flow style is YAML.
  assert.deepEqual(value(parseData('{name: Garage, cards: []}', 'yaml')), { name: 'Garage', cards: [] })
  assert.deepEqual(value(parseData('[Garage, Kitchen]', 'yaml')), ['Garage', 'Kitchen'])
  assert.deepEqual(value(parseData('[{name: Garage}]', 'yaml')), [{ name: 'Garage' }])
})

test('YAML that does not read says its line and column', () => {
  const bad = parseData('name: Garage\ncards:\n  - kind: query\n   title: RAM\n', 'yaml')
  assert.equal(bad.line, 4)
  assert.equal(typeof bad.column, 'number')
  assert.match(bad.problem, /^Line 4, column \d+: /)
  const twice = parseData('name: a\nname: b\n', 'yaml')
  assert.equal(twice.line, 2)
  assert.match(twice.problem, /duplicated/)
})

test('JSON that does not read says its line and column', () => {
  const bad = parseData('{\n  "name": "Garage",\n  "cards": [}\n}', 'json')
  assert.equal(bad.line, 3)
  assert.match(bad.problem, /^Line 3, column \d+: /)
})

test('anchors and aliases are refused, not expanded', () => {
  for (const text of ['a: &x [1, 2]\nb: *x\n', 'a: &x foo\nb: *x\n', 'a: &x foo\nb: 2\n']) {
    const read = parseData(text, 'yaml')
    assert.ok(!('value' in read), `${text} read as ${JSON.stringify(read)}`)
    assert.match(read.problem, /^Line 1, column 4: Anchors and aliases/)
  }
  // The anchor's own place, however many lines its node runs to.
  for (const [text, line, column] of [['a: &x\n  k: 1\n  j: 2\nb: 3\n', 1, 4], ['list:\n  - one\n  - &x\n    deep: 1\n', 3, 5], ['&root\na: 1\n', 1, 1], ['# &x\nb: &x foo\n', 2, 4], ['a: "&x"\nb: &x foo\n', 2, 4], ['b: &x "a &y"\n', 1, 4]]) {
    const read = parseData(text, 'yaml')
    assert.deepEqual([read.line, read.column], [line, column], text)
  }
})

test('empty text is nothing yet, with no problem to say', () => {
  assert.deepEqual(parseData('  \n', 'yaml'), { problem: '' })
  assert.deepEqual(parseData('', 'json'), { problem: '' })
})

test('the text does not convert while it does not read; the same format is the text itself', () => {
  assert.ok('problem' in convertData('a: [', 'yaml', 'json'))
  assert.deepEqual(convertData('a: 1 # kept\n', 'yaml', 'yaml'), { text: 'a: 1 # kept\n' })
})

test('the key at a path is found where it is written, in YAML and in JSON', () => {
  const yaml = 'name: Garage\ncards:\n  - kind: query\n    title: RAM\n    extra: 1\n  - {kind: note, bad: 2}\n'
  assert.equal(lineAt(yaml, locateKey(yaml, ['cards', 0, 'extra'])), 5)
  assert.equal(lineAt(yaml, locateKey(yaml, ['cards', 1, 'bad'])), 6)
  assert.equal(lineAt(yaml, locateKey(yaml, ['name'])), 1)
  assert.equal(locateKey(yaml, ['cards', 2, 'extra']), null)
  assert.equal(locateKey(yaml, ['nope']), null)
  const json = '{\n  "name": "Garage",\n  "cards": [\n    {\n      "kind": "query",\n      "extra": 1\n    }\n  ]\n}\n'
  assert.equal(lineAt(json, locateKey(json, ['cards', 0, 'extra'])), 6)
  // A key whose value is empty, then another: each is its own.
  const empty = 'a:\nb:\n  c: 1\n'
  assert.equal(lineAt(empty, locateKey(empty, ['b', 'c'])), 3)
  assert.equal(locateKey('a: [', ['a']), null)
  // A value that is a later key's name is not that key.
  const echo = 'title: query\nquery: x\n'
  assert.equal(lineAt(echo, locateKey(echo, ['query'])), 2)
})

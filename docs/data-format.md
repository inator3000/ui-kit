# Data as YAML or JSON text

`@inator3000/ui-kit/data-format` reads and writes the data a person edits as text
(a dashboard definition, a recipe): YAML or JSON, the same data whichever way
it goes. The [CodeEditor](code-editor.md) shows the text (`language="yaml"`);
this entry reads it. It loads `js-yaml` (a dependency of the kit): import it
lazily, where the field shows, as the CodeEditor.

```ts
const { parseData, stringifyData, convertData } = await import('@inator3000/ui-kit/data-format')

text.value = stringifyData(definition, 'yaml')
const parsed = parseData(text.value, 'yaml')
if ('value' in parsed) save(parsed.value)
else problem.value = parsed.problem // "Line 4, column 3: bad indentation of a mapping entry"
```

The server keeps taking JSON: the conversion is the browser's.

## Reading

`parseData(text, format)` gives `{ value }`, or `{ problem, line?, column? }`
with the 1-based line and column where reading stopped (`problem` starts
"Line 4, column 3: "). Empty text is `{ problem: '' }`: nothing to read yet,
nothing to say.

- **YAML reads JSON.** Text that starts as JSON does (`{"` or `{}`, or `[`
  and then a string, `[`, `{"`, `]`, a number, `true`, `false` or `null`) is
  read as `JSON.parse` reads it (`1.0` stays a number there), and where JSON
  refuses it (a trailing comma, a missing value) the problem is JSON's, so a
  JSON file or paste works where YAML is edited exactly as it did in a JSON
  field. YAML's own flow style (`{name: Garage}`, `[Garage, Kitchen]`,
  `[{name: Garage}]`) is YAML.
- **A word stays what was written.** Unquoted, only what JSON would write is
  a number, `true`, `false` or `null` (and an empty value, null). `no`, `on`,
  `yes` and `off` are words, as are `~`, `True`, a date (`2026-11-25`), and a
  number written another way than JSON writes it back: `1.10`, `012`,
  `0x1f`, `1e3`, `.inf`. Quote nothing to keep text text; write `1.1` for the
  number.
- **Refused:** a key given twice, anchors and aliases (`&a`, `*a`, of a
  scalar too: write the value out), and tags YAML's JSON schema does not
  have (`!!binary`, `!!timestamp`).
- JSON (`format: 'json'`) is `JSON.parse`, its problem with line and column
  in every browser.

## Writing

`stringifyData(value, format)` writes two spaces and a final newline. YAML:
keys in the value's own order, no anchors or aliases, long lines left
whole, and a word a YAML 1.2 reader (js-yaml's default schema, say) would
take for something else quoted: `'1.10'`, `'True'`, `'~'`, `'2026-11-25'`.
What only YAML 1.1 reads otherwise (the booleans `y`, `n`, `yes`, `no`, `on`,
`off`, base-60 numbers like `1:20`) is a word here and in YAML 1.2, and is
written plain, as a key and as a value: `y: 0.4`, `answer: no`.
`parseData` reads it back as the same value. The text is YAML 1.2: a file
written with it and read by a YAML 1.1 reader (PyYAML, Ruby's Psych) has
`on`, `off`, `yes` and `no` (`On`, `ON`…) read as booleans there and
`1:20`-style words (`10:30`) as base-60 numbers; read it with `parseData`
(or any YAML 1.2 reader) to get the words back.

`convertData(text, from, to)` is the two together: `{ text }`, or the problem
reading `from`. What only the text held (comments, layout, quotes) does not
come along; say so where a person edits YAML.

## Where a key is

`locateKey(text, path)` is the offset where the key at `path` (`['cards', 2,
'title']`) starts in YAML or JSON text, or null; `lineAt(text, offset)` its
1-based line. For a server's problem ("Unknown field") to name its line.

# CodeEditor

`@inator3000/ui-kit/code-editor` is a code field on CodeMirror 6: line numbers,
each object and array folded from the gutter, matching brackets, and the
syntax in the kit's dark tokens. Its language is JSON or YAML; a YAML block
folds by its indentation.

It is an entry of its own, so CodeMirror reaches only the pages that show
one. Load it lazily:

```ts
import { defineAsyncComponent } from 'vue'

const CodeEditor = defineAsyncComponent(() =>
  import('@inator3000/ui-kit/code-editor').then((module) => module.CodeEditor),
)
```

```vue
<div class="page-json">
  <CodeEditor ref="editor" v-model="text" label="Page as JSON" />
</div>
<Button @click="editor?.format()">Format</Button>
```

The field fills the box it is given (`height: 100%`) and scrolls inside it,
both ways: a long line never widens the page, so give the box a height
(`height: min(56vh, 520px)`). It draws its own frame and focus boundary.

## Props

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `modelValue` | `string` | | The text, as `v-model`. A new text from outside (a file read, a reload) starts the field afresh: Undo goes no further back. |
| `label` | `string` | | The field's accessible name. |
| `language` | `'json' \| 'yaml'` | `'json'` | Changing it redraws the text in the new language; the text stays (convert it with `convertData` from [`/data-format`](data-format.md)). |
| `readonly` | `boolean` | `false` | Shown, selectable and foldable, but takes no typing. |
| `placeholder` | `string` | `''` | Shown while the text is empty. |

## Exposed

- `format(): boolean` lays the JSON out with two spaces, keys in their order,
  as one step of Undo. The caret (and any selection) stays at the key or value
  it was at. It changes only the layout: text that is not JSON, or that laying
  out would change (a key given twice, a number past 2^53 or written another
  way such as `1.50` or `1e3`, an escape written another way such as `\/`, an
  object whose keys include whole numbers out of ascending order or after
  other keys, as `{"b": 1, "1": 2}`, which `JSON.parse` would reorder), is
  left as it is and `false` comes back. Shift+Alt+F does the same from the
  keyboard. In YAML, `format()` writes the data out anew as
  `stringifyData` does (two spaces, keys in their order), the caret on the
  line it was on; text that does not read as YAML, or that has a comment
  (which would go), is left as it is and `false` comes back.
- `foldAll()`, `unfoldAll()` fold or open every object and array that spans
  lines. Ctrl+Shift+[ and Ctrl+Shift+] (⌘⌥[ and ⌘⌥] on a Mac) fold the one at
  the caret.
- `focus()`.

## Helpers

- `formatJson(text, indent = 2): string | null` is `format()` on a string,
  with a final newline; `null` when it would not lay the text out.
- `relayoutOffset(before, after, offset): number` is where `offset` in
  `before` lands in `after`, the same JSON laid out anew.

## Colours

Keys take `--color-info`, strings `--color-success`, numbers
`--color-warning`, `true`, `false` and `null` `--color-danger`, each falling
back to the kit's tone (`--ik-tone-*-fallback`) where an application sets
none. Punctuation is `--color-text-muted`, the field `--color-surface-inset`.
In YAML a word is drawn as `/data-format` reads it: `no`, `on` and `1.10` in
the string colour, `null`, `true` and `false` as literals. Comments are
`--color-text-dim` in italics; anchors, tags and the `|` and `>` of a block
scalar take `--color-brand`.

## CodeMirror

`@codemirror/state`, `view`, `language`, `commands`, `lang-json` and
`@lezer/highlight` are peer dependencies of the kit (6.x, 1.x), external to
its build: npm installs them with the kit, one copy in the application,
and a range of the application's own that does not meet the kit's is a
conflict at install, not a second copy that breaks at runtime. An
application bundler that splits vendor code should give them a lazy chunk
of their own, so they stay out of the first load.

YAML needs no CodeMirror package beyond these: its highlighting is the
kit's own stream language. Reading YAML is `js-yaml`, a dependency of the
kit (`/data-format`), which the field loads with it.

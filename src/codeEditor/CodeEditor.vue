<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { json } from '@codemirror/lang-json'
import {
  bracketMatching,
  foldAll,
  foldGutter,
  foldKeymap,
  indentOnInput,
  syntaxHighlighting,
  unfoldAll,
} from '@codemirror/language'
import { Compartment, EditorSelection, EditorState } from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as placeholderText,
} from '@codemirror/view'
import { formatJson, relayoutOffset } from './json'
import { codeHighlight, codeTheme } from './theme'

// A code field: line numbers, folding of each object and array from the
// gutter, matching brackets and the kit's colours for the syntax. It fills
// the box it is given and scrolls inside it, both ways, so a long line
// never widens the page. JSON is the one language for now.
const props = withDefaults(
  defineProps<{
    /** The text, as `v-model`. */
    modelValue: string
    /** What the text is, for assistive technology ("Page as JSON"). */
    label: string
    language?: 'json'
    readonly?: boolean
    placeholder?: string
  }>(),
  { language: 'json', readonly: false, placeholder: '' },
)
const emit = defineEmits<{ 'update:modelValue': [text: string] }>()

const host = ref<HTMLElement | null>(null)
let view: EditorView | null = null
const editable = new Compartment()
const hint = new Compartment()

function readonlyExtensions(readonly: boolean) {
  return [EditorState.readOnly.of(readonly), EditorView.editable.of(!readonly)]
}

/**
 * Lay the text out as JSON (two spaces), as one step Undo takes back; the
 * caret stays at the key or value it was at. False, and nothing changes,
 * when the text is not JSON.
 */
function format(): boolean {
  if (!view) return false
  const before = view.state.doc.toString()
  const after = formatJson(before)
  if (after === null) return false
  if (after === before) return true
  const ranges = view.state.selection.ranges.map((range) =>
    EditorSelection.range(
      relayoutOffset(before, after, range.anchor),
      relayoutOffset(before, after, range.head),
    ),
  )
  view.dispatch({
    changes: { from: 0, to: before.length, insert: after },
    selection: EditorSelection.create(ranges, view.state.selection.mainIndex),
    scrollIntoView: true,
    userEvent: 'format',
  })
  return true
}

onMounted(() => {
  view = new EditorView({
    parent: host.value as HTMLElement,
    state: EditorState.create({
      doc: props.modelValue,
      extensions: [
        lineNumbers(),
        foldGutter({ openText: '⌄', closedText: '›' }),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        drawSelection(),
        history(),
        indentOnInput(),
        bracketMatching(),
        json(),
        syntaxHighlighting(codeHighlight),
        codeTheme,
        EditorState.tabSize.of(2),
        keymap.of([
          { key: 'Shift-Alt-f', run: () => format(), preventDefault: true },
          ...defaultKeymap,
          ...historyKeymap,
          ...foldKeymap,
        ]),
        EditorView.contentAttributes.of({
          'aria-label': props.label,
          'aria-multiline': 'true',
          spellcheck: 'false',
          autocapitalize: 'off',
          autocorrect: 'off',
        }),
        editable.of(readonlyExtensions(props.readonly)),
        hint.of(props.placeholder ? placeholderText(props.placeholder) : []),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) emit('update:modelValue', update.state.doc.toString())
        }),
      ],
    }),
  })
})

// A new text from outside (a file read, a page reloaded) replaces what is
// there; the text the editor itself just sent back changes nothing.
watch(
  () => props.modelValue,
  (text) => {
    if (!view || text === view.state.doc.toString()) return
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } })
  },
)
watch(
  () => props.readonly,
  (readonly) => view?.dispatch({ effects: editable.reconfigure(readonlyExtensions(readonly)) }),
)
watch(
  () => props.placeholder,
  (text) =>
    view?.dispatch({ effects: hint.reconfigure(text ? placeholderText(text) : []) }),
)

onBeforeUnmount(() => {
  view?.destroy()
  view = null
})

defineExpose({
  format,
  /** Fold every object and array that spans lines. */
  foldAll: () => (view ? foldAll(view) : false),
  unfoldAll: () => (view ? unfoldAll(view) : false),
  focus: () => view?.focus(),
})
</script>

<template>
  <div ref="host" class="ik-code-editor" style="height: 100%; min-width: 0" />
</template>

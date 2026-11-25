<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { json } from '@codemirror/lang-json'
import {
  bracketMatching,
  codeFolding,
  ensureSyntaxTree,
  foldAll,
  foldGutter,
  foldKeymap,
  foldedRanges,
  indentOnInput,
  syntaxHighlighting,
  unfoldAll,
  unfoldEffect,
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
import { yamlFolding, yamlLanguage } from './yaml'
import { parseData, stringifyData } from '../dataFormat'

// A code field: line numbers, folding of each object and array from the
// gutter, matching brackets and the kit's colours for the syntax. It fills
// the box it is given and scrolls inside it, both ways, so a long line
// never widens the page. JSON or YAML (a block folded by its indentation).
const props = withDefaults(
  defineProps<{
    /** The text, as `v-model`. */
    modelValue: string
    /** What the text is, for assistive technology ("Page as JSON"). */
    label: string
    language?: 'json' | 'yaml'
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
const name = new Compartment()
const syntax = new Compartment()

function labelled(label: string) {
  return EditorView.contentAttributes.of({ 'aria-label': label })
}

function languageExtensions(language: 'json' | 'yaml') {
  return language === 'yaml' ? [yamlLanguage, yamlFolding] : json()
}

function readonlyExtensions(readonly: boolean) {
  return [EditorState.readOnly.of(readonly), EditorView.editable.of(!readonly)]
}

/**
 * Whether the YAML in the field has a comment, which laying it out would
 * drop; true too when the parse does not finish in time to say.
 */
function commented(state: EditorState): boolean {
  const tree = ensureSyntaxTree(state, state.doc.length, 1000)
  if (!tree) return true
  let found = false
  tree.iterate({
    enter: (node) => {
      if (node.name === 'comment') found = true
      return !found
    },
  })
  return found
}

/**
 * The YAML laid out anew, as `stringifyData` writes it; null when it is not
 * YAML or has a comment.
 */
function formattedYaml(state: EditorState): string | null {
  const parsed = parseData(state.doc.toString(), 'yaml')
  if (!('value' in parsed) || commented(state)) return null
  return stringifyData(parsed.value, 'yaml')
}

/**
 * Lay the text out (two spaces), as one step Undo takes back. JSON: the
 * caret stays at the key or value it was at; false, and nothing changes,
 * when the text is not JSON or laying it out would change a value
 * (`formatJson`). YAML: written anew as `stringifyData` writes it, the caret
 * on the line it was on; false, and nothing changes, when the text is not
 * YAML or has a comment, which would go.
 */
function format(): boolean {
  if (!view) return false
  const before = view.state.doc.toString()
  if (props.language === 'yaml') {
    const after = formattedYaml(view.state)
    if (after === null) return false
    if (after === before) return true
    const lines = after.split('\n')
    const line = Math.min(view.state.doc.lineAt(view.state.selection.main.head).number, lines.length)
    const at = line > 1 ? lines.slice(0, line - 1).join('\n').length + 1 : 0
    view.dispatch({
      changes: { from: 0, to: before.length, insert: after },
      selection: EditorSelection.cursor(at),
      scrollIntoView: true,
      userEvent: 'format',
    })
    return true
  }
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

/** How far a press may stray, in CSS pixels, and still be a tap. */
const TAP_SLOP = 10

/**
 * The "…" of a folded block. A press on it opens the block when it is let
 * go where it went down, whatever is under it then: a press that first
 * focuses the field has the line redrawn, and may have the text moved,
 * under the pointer (the field went back to its top during about one press
 * in five at 390), so a release judged by what it landed on opened nothing.
 * A press that strays, or becomes a scroll, opens nothing.
 */
function foldPlaceholder(view: EditorView, onclick: (event: Event) => void) {
  const element = document.createElement('span')
  element.textContent = '…'
  element.className = 'cm-foldPlaceholder'
  element.setAttribute('aria-label', view.state.phrase('folded code'))
  element.title = view.state.phrase('unfold')
  element.onclick = onclick
  element.onpointerdown = (down) => {
    if (!down.isPrimary || down.button !== 0) return
    // The block pressed, by where it starts in the text.
    const at = view.posAtDOM(element)
    const page = element.ownerDocument
    const release = (up: PointerEvent) => {
      if (up.pointerId !== down.pointerId) return
      page.removeEventListener('pointerup', release, true)
      page.removeEventListener('pointercancel', release, true)
      if (up.type !== 'pointerup') return
      if (Math.hypot(up.clientX - down.clientX, up.clientY - down.clientY) > TAP_SLOP) return
      const blocks: { from: number; to: number }[] = []
      foldedRanges(view.state).between(at, at, (from, to) => {
        if (from === at) blocks.push({ from, to })
      })
      if (blocks.length) view.dispatch({ effects: blocks.map((block) => unfoldEffect.of(block)) })
    }
    page.addEventListener('pointerup', release, true)
    page.addEventListener('pointercancel', release, true)
  }
  return element
}

/** A state of `doc` with the field's extensions as the props have them now. */
function freshState(doc: string) {
  return EditorState.create({
    doc,
    extensions: [
      lineNumbers(),
      codeFolding({ placeholderDOM: foldPlaceholder }),
      foldGutter({ openText: '⌄', closedText: '›' }),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      drawSelection(),
      history(),
      indentOnInput(),
      bracketMatching(),
      syntax.of(languageExtensions(props.language)),
      syntaxHighlighting(codeHighlight),
      codeTheme,
      EditorState.tabSize.of(2),
      keymap.of([
        { key: 'Shift-Alt-f', run: () => format(), preventDefault: true },
        ...defaultKeymap,
        ...historyKeymap,
        ...foldKeymap,
      ]),
      name.of(labelled(props.label)),
      EditorView.contentAttributes.of({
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
  })
}

/**
 * A box around the field that grows in by a transition (the Modal, from half
 * its size): CodeMirror reads its scale when it measures, and a transform
 * tells it nothing when it changes. Drawn half-way through, the field placed
 * each press as at that scale once the dialog stood still, so a press on a
 * fold arrow folded another line or none. When a transition of a box around
 * it ends, it measures again; one elsewhere on the page changes nothing.
 */
function remeasure(event: Event) {
  if (view && event.target instanceof Node && event.target.contains(view.dom)) view.requestMeasure()
}

onMounted(() => {
  view = new EditorView({ parent: host.value as HTMLElement, state: freshState(props.modelValue) })
  document.addEventListener('transitionend', remeasure, true)
})

// A new text from outside (a file read, a page reloaded) starts the field
// afresh: Undo never brings back what it replaced, nor an edit made before.
// The text the editor itself just sent back changes nothing.
watch(
  () => props.modelValue,
  (text) => {
    if (!view || text === view.state.doc.toString()) return
    view.setState(freshState(text))
  },
)
watch(
  () => props.label,
  (label) => view?.dispatch({ effects: name.reconfigure(labelled(label)) }),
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
watch(
  () => props.language,
  (language) => view?.dispatch({ effects: syntax.reconfigure(languageExtensions(language)) }),
)

onBeforeUnmount(() => {
  document.removeEventListener('transitionend', remeasure, true)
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

import { HighlightStyle } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'

// The editor in the kit's dark tokens, each with the kit's own value behind
// it so the field reads the same where an application sets none. A tone is
// the application's `--color-*` where it sets one, else the kit's fallback.
const tone = (name: 'info' | 'success' | 'warning' | 'danger', fallback: string) =>
  `var(--color-${name}, var(--ik-tone-${name}-fallback, ${fallback}))`
const brand = 'var(--color-brand, var(--color-text-muted, #a0a0a8))'
const mono =
  'var(--ik-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)'

export const codeTheme = EditorView.theme(
  {
    // The boundary, radius and focus ring of the kit's controls
    // (control.css), on the sunken inset surface: opaque, as the gutter
    // stays put over the lines while they scroll sideways.
    '&': {
      height: '100%',
      minWidth: '0',
      color: 'var(--color-text, #cccccc)',
      backgroundColor: 'var(--color-surface-inset, #141418)',
      border: '1px solid rgba(255, 255, 255, .08)',
      borderRadius: '9px',
      fontSize: '13px',
      transition: 'border-color .15s ease, box-shadow .15s ease',
    },
    '&.cm-focused': {
      outline: 'none',
      borderColor: `color-mix(in srgb, ${brand} 60%, transparent)`,
      boxShadow: `0 0 0 2px color-mix(in srgb, ${brand} 16%, transparent)`,
    },
    '.cm-scroller': { fontFamily: mono, lineHeight: '20px', overflow: 'auto' },
    '.cm-content': { padding: '10px 0', caretColor: 'var(--color-text-strong, #e2e3e5)' },
    '.cm-line': { padding: '0 10px 0 6px' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--color-text-strong, #e2e3e5)' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
      { backgroundColor: `color-mix(in srgb, ${brand} 30%, transparent)` },
    '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--color-text, #cccccc) 4%, transparent)' },
    '.cm-gutters': {
      color: 'var(--color-text-dim, #90909a)',
      backgroundColor: 'var(--color-surface-inset, #141418)',
      borderRight: '1px solid var(--color-border, #2a2a2e)',
      borderRadius: '9px 0 0 9px',
    },
    '.cm-gutter.cm-lineNumbers .cm-gutterElement': { padding: '0 4px 0 10px', minWidth: '3ch' },
    '.cm-activeLineGutter': {
      color: 'var(--color-text, #cccccc)',
      backgroundColor: 'transparent',
    },
    // A fold marker is a hit as wide as the gutter allows, a chevron in it.
    '.cm-foldGutter .cm-gutterElement': {
      width: '18px',
      textAlign: 'center',
      cursor: 'pointer',
      color: 'var(--color-text-dim, #90909a)',
    },
    '.cm-foldGutter .cm-gutterElement:hover': { color: brand },
    '.cm-foldPlaceholder': {
      margin: '0 2px',
      padding: '0 6px',
      color: 'var(--color-text-muted, #a0a0a8)',
      backgroundColor: 'var(--color-surface-2, #212125)',
      border: '1px solid var(--color-border, #2a2a2e)',
      borderRadius: '6px',
      cursor: 'pointer',
    },
    '&.cm-focused .cm-matchingBracket': {
      color: 'var(--color-text-strong, #e2e3e5)',
      backgroundColor: `color-mix(in srgb, ${brand} 24%, transparent)`,
      outline: '1px solid color-mix(in srgb, var(--color-text, #cccccc) 30%, transparent)',
    },
    '&.cm-focused .cm-nonmatchingBracket': {
      color: tone('danger', '#ff8fa1'),
    },
    '.cm-placeholder': { color: 'var(--color-text-dim, #90909a)' },
  },
  { dark: true },
)

/**
 * Keys, strings, numbers and the literals each in a tone of their own;
 * YAML's comments dim, its anchors, tags and block marks in the brand.
 */
export const codeHighlight = HighlightStyle.define([
  { tag: tags.propertyName, color: tone('info', '#7dd3fc') },
  { tag: tags.string, color: tone('success', '#4ade80') },
  { tag: tags.number, color: tone('warning', '#fbbf24') },
  { tag: [tags.bool, tags.null], color: tone('danger', '#ff8fa1') },
  { tag: [tags.separator, tags.squareBracket, tags.brace], color: 'var(--color-text-muted, #a0a0a8)' },
  { tag: tags.invalid, color: tone('danger', '#ff8fa1'), textDecoration: 'underline wavy' },
  { tag: tags.comment, color: 'var(--color-text-dim, #90909a)', fontStyle: 'italic' },
  { tag: tags.meta, color: brand },
])

// @inator3000/ui-kit/code-editor: a code field on CodeMirror 6, an entry of its
// own so an application loads it (and CodeMirror) only where it shows one,
// best behind defineAsyncComponent or a dynamic import.
export { default as CodeEditor } from './CodeEditor.vue'
export { formatJson, relayoutOffset } from './json'

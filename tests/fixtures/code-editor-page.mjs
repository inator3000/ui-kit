// CodeEditor in a 320px-tall box, for code-editor-browser.test.mjs.
// `window.state.text` is the v-model, `.language` its language; `window.editor` the exposed methods;
// `window.state.width` the box's width; `window.state.zoom` and `.zoomIn` a
// transform and its transition on the box, as a dialog that grows in.
import { createApp, h, reactive, ref } from 'vue'
import { CodeEditor } from '../../dist/code-editor.js'

const state = reactive({ text: '', width: 600, readonly: false, language: 'json', label: 'Page as JSON', zoom: 'none', zoomIn: 'none' })
window.state = state
const editor = ref(null)

createApp({
  setup: () => () =>
    h('div', { style: { width: `${state.width}px`, height: '320px', padding: '8px', transform: state.zoom, transition: state.zoomIn } }, [
      h(CodeEditor, {
        ref: editor,
        modelValue: state.text,
        'onUpdate:modelValue': (text) => { state.text = text },
        label: state.label,
        readonly: state.readonly,
        language: state.language,
        placeholder: '{ "name": … }',
      }),
    ]),
}).mount('#app')
window.editor = () => editor.value

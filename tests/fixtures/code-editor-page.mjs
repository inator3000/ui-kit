// CodeEditor in a 320px-tall box, for code-editor-browser.test.mjs.
// `window.state.text` is the v-model; `window.editor` the exposed methods;
// `window.state.width` the box's width.
import { createApp, h, reactive, ref } from 'vue'
import { CodeEditor } from '../../dist/code-editor.js'

const state = reactive({ text: '', width: 600, readonly: false, label: 'Page as JSON' })
window.state = state
const editor = ref(null)

createApp({
  setup: () => () =>
    h('div', { style: { width: `${state.width}px`, height: '320px', padding: '8px' } }, [
      h(CodeEditor, {
        ref: editor,
        modelValue: state.text,
        'onUpdate:modelValue': (text) => { state.text = text },
        label: state.label,
        readonly: state.readonly,
        placeholder: '{ "name": … }',
      }),
    ]),
}).mount('#app')
window.editor = () => editor.value

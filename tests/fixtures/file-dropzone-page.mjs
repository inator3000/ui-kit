// A FileDropzone and a picture in the same page, for
// file-dropzone-drag.test.mjs. `window.state.files` holds the names the
// dropzone took.
import { createApp, h, reactive } from 'vue'
import { FileDropzone } from '../../dist/index.js'

const state = reactive({ files: [] })
window.state = state

createApp({
  render: () => [
    h('img', { id: 'photo', alt: 'A photo in the page', width: 80, height: 60, src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }),
    h(FileDropzone, {
      modelValue: state.files.map(name => new File(['x'], name)),
      multiple: true,
      'onUpdate:modelValue': (files) => { state.files = files.map(file => file.name) },
    }),
  ],
}).mount('#app')

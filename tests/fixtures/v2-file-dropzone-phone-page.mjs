// Two v2 FileDropzones in Fields, for v2-file-dropzone-phone-browser.test.mjs:
// thinginator's Add thing photos (`multiple`, photos only, a title of its
// own and `camera`) and a document (one file, no camera). `window.state`
// holds the names each took.
import { createApp, h, reactive } from 'vue'
import { Field, FileDropzone, FormStack, PHOTO_ACCEPT } from '../../dist/v2.js'

// A phone's layout viewport (without it a mobile page is laid out 980px wide).
const viewport = document.createElement('meta')
viewport.name = 'viewport'
viewport.content = 'width=device-width, initial-scale=1'
document.head.append(viewport)

const state = reactive({ photos: [], document: [] })
window.state = state
const files = names => names.map(name => new File(['x'], name, { type: 'image/jpeg' }))

createApp({
  render: () => h('div', { style: { padding: '16px', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, h(FormStack, null, () => [
    h(Field, { id: 'f-photos', label: 'Photos' }, () => h(FileDropzone, {
      modelValue: files(state.photos),
      'onUpdate:modelValue': (value) => { state.photos = value.map(file => file.name) },
      accept: PHOTO_ACCEPT,
      multiple: true,
      camera: true,
      title: 'Drop or choose photos',
      phoneTitle: 'Choose photos',
      hint: 'JPEG, PNG, WebP or AVIF',
    })),
    h(Field, { id: 'f-document', label: 'Document' }, () => h(FileDropzone, {
      modelValue: files(state.document),
      'onUpdate:modelValue': (value) => { state.document = value.map(file => file.name) },
      title: 'Choose a file or drop it here',
      hint: 'PDF, photo or text · up to 25 MB',
    })),
  ])),
}).mount('#app')

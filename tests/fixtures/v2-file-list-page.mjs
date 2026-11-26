// A Thing form's Photos field, for v2-file-list-browser.test.mjs: a
// reorderable FileList of four photos (two picked here, two saved, the saved
// ones' thumbnails drawn on a canvas) with a Remove at each row's end, and a
// compact FileDropzone under it, the target alone. `window.state.order` is
// the names in their order, `window.state.moves` each move the list asked.
import { createApp, h, reactive } from 'vue'
import { Button, Field, FileDropzone, FileList, FormStack, PHOTO_ACCEPT } from '../../dist/v2.js'

const viewport = document.createElement('meta')
viewport.name = 'viewport'
viewport.content = 'width=device-width, initial-scale=1'
document.head.append(viewport)

// A wide picture (3:1): a square tile crops it, never squeezes it.
function picture(colour) {
  const canvas = document.createElement('canvas')
  canvas.width = 300
  canvas.height = 100
  const context = canvas.getContext('2d')
  context.fillStyle = colour
  context.fillRect(0, 0, 300, 100)
  return canvas.toDataURL('image/png')
}
function pickedPhoto(name, colour) {
  const [, data] = picture(colour).split(',')
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0))
  return new File([bytes], name, { type: 'image/png' })
}

const items = [
  { key: 'IMG_1.jpg', name: 'IMG_1.jpg', type: 'image/jpeg', size: 365_363, thumbnailUrl: picture('#c33') },
  { key: 'IMG_2.jpg', name: 'IMG_2.jpg', type: 'image/jpeg', size: 120_000, thumbnailUrl: picture('#3c3') },
  { key: 'new-1.png', file: pickedPhoto('new-1.png', '#33c') },
  { key: 'new-2.png', file: pickedPhoto('new-2.png', '#cc3'), meta: 'Uploading…', state: 'busy' },
]

// A photo the browser cannot draw (HEIC, TIFF in Chromium): shown on demand.
const odd = [
  { key: 'IMG_0001.HEIC', file: new File([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99])], 'IMG_0001.HEIC', { type: 'image/heic' }) },
  { key: 'broken.jpg', name: 'broken.jpg', type: 'image/jpeg', size: 1000, thumbnailUrl: 'data:image/jpeg;base64,AAAA', openable: true },
]

const state = reactive({ items, moves: [], picked: [], odd: false, oddItems: odd, opened: [] })
// The broken one's thumbnail mended under the same key (an upload settling).
window.mendOdd = () => { state.oddItems = [state.oddItems[0], { ...state.oddItems[1], thumbnailUrl: picture('#999') }] }
window.state = state
Object.defineProperty(state, 'order', { get: () => state.items.map(item => item.key) })

createApp({
  render: () => h('div', { style: { padding: '16px', maxWidth: '560px', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, h(FormStack, null, () => [
    h(Field, { id: 'f-photos', label: 'Photos', group: true }, () => [
      h(FileList, {
        items: state.items,
        reorderable: true,
        label: 'Photos',
        onMove: (from, to) => {
          state.moves.push([from, to])
          const next = [...state.items]
          const [moved] = next.splice(from, 1)
          next.splice(to, 0, moved)
          state.items = next
        },
      }, {
        actions: ({ item }) => h(Button, { variant: 'quiet', tone: 'danger', size: 'small', 'aria-label': `Remove ${item.key}` }, () => 'Remove'),
      }),
      state.odd ? h(FileList, { id: 'odd-list', items: state.oddItems, onOpen: (index) => state.opened.push(index) }) : null,
      h(FileDropzone, {
        modelValue: [],
        'onUpdate:modelValue': (value) => { state.picked = value.map(file => file.name) },
        accept: PHOTO_ACCEPT,
        multiple: true,
        camera: true,
        compact: true,
        listed: false,
        title: 'Add more photos',
        hint: 'JPEG, PNG, WebP or AVIF',
      }),
    ]),
  ])),
}).mount('#app')

// The v2 photo stack for v2-photos-layout.test.mjs: a button that opens a
// PhotoViewer on canvas-drawn photos (`window.show({ shapes, index,
// actionCount, info })`, resolving once the photo has painted), a
// PhotoGallery in a 640px column (`window.gallery(shapes)`), a FileDropzone
// beside a picture in the page (`window.state.files`), and two
// EntityAvatars: one whose image fails, one of initials at 84px.
// `window.state.emitted` holds what the viewer emitted; `window.state.busy`
// is the viewer's `busy`.
import { createApp, h, nextTick, reactive } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { EntityAvatar, FileDropzone, PhotoGallery, PhotoViewer } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#8b9ef7', primaryHover: '#a5b4fa', primaryPressed: '#6f82e6' })
const HUES = [30, 200, 140, 280, 340, 60]

/** A JPEG data URL of the given size: a gradient, its number, and a bright corner where a film stamps its date. */
function picture(index, [width, height], longest = 800) {
  const canvas = document.createElement('canvas')
  const scale = longest / Math.max(width, height)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height)
  const hue = HUES[index % HUES.length]
  gradient.addColorStop(0, `hsl(${hue} 45% 62%)`)
  gradient.addColorStop(1, `hsl(${hue + 30} 40% 30%)`)
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = 'rgba(255,255,255,0.85)'
  context.font = `700 ${Math.round(Math.min(canvas.width, canvas.height) / 3)}px sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(String(index + 1), canvas.width / 2, canvas.height / 2)
  context.fillStyle = '#ff9a3d'
  context.font = `700 ${Math.round(canvas.height / 14)}px monospace`
  context.textAlign = 'right'
  context.textBaseline = 'bottom'
  context.fillText("'87 6 14", canvas.width - 16, canvas.height - 12)
  return canvas.toDataURL('image/jpeg', 0.85)
}

const glyph = () => h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 }, [h('path', { d: 'M12 3l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 10l6-1z' })])
const KEYS = ['edit', 'link', 'portrait', 'cover', 'download', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen']
function actions(count) {
  const list = KEYS.slice(0, Math.max(count - 1, 0)).map((key) => ({ key, label: key[0].toUpperCase() + key.slice(1), icon: glyph }))
  if (count > 0) {
    list.push({
      key: 'delete',
      label: 'Delete',
      icon: glyph,
      tone: 'danger',
      confirm: { title: 'Delete this photo?', text: 'It is linked to 3 people.', confirmLabel: 'Delete' },
    })
  }
  return list
}

const state = reactive({ items: [], index: null, actions: [], emitted: [], files: [], gallery: [], busy: false })
window.state = state

createApp({
  render: () => h('div', { id: 'frame', style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
    h('button', { id: 'opener', type: 'button', onClick: () => { state.index = 0 } }, 'Open'),
    h(PhotoViewer, {
      items: state.items,
      index: state.index,
      actions: state.actions,
      busy: state.busy,
      label: 'Media',
      'onUpdate:index': (value) => { state.index = value },
      onAction: (key, item) => { state.emitted.push([key, item.id]) },
    }, {
      info: ({ item }) => h('p', { class: 'fixture-info' }, item.long ? 'A longer note. '.repeat(60) : 'Linked to 3 people and 1 event.'),
    }),
    h('div', { id: 'column', style: 'max-width: 640px; margin-top: 16px' }, h(PhotoGallery, {
      id: 'gallery',
      label: 'Server shelf',
      photos: state.gallery,
      onUpload: (files) => { state.files.push(...files.map(file => file.name)) },
    })),
    h('div', { style: 'display: flex; gap: 16px; align-items: center; margin-top: 16px; max-width: 480px' }, [
      h('img', { id: 'photo', alt: 'A photo in the page', width: 80, height: 60, src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }),
      h(FileDropzone, {
        id: 'dropzone',
        modelValue: state.files.map(name => new File(['x'], name)),
        multiple: true,
        title: 'Drop or choose files',
        hint: 'JPEG, PNG, WebP or AVIF',
        'onUpdate:modelValue': (files) => { state.files = files.map(file => file.name) },
      }),
    ]),
    h('div', { style: 'display: flex; gap: 16px; align-items: center; margin-top: 16px' }, [
      h(EntityAvatar, { id: 'avatar-broken', name: 'Misaka Mikoto', src: 'data:image/png;base64,broken', size: 36 }),
      h(EntityAvatar, { id: 'avatar-initials', name: 'Server shelf', shape: 'rounded', tone: 'brand', size: 84 }),
    ]),
  ]),
}).mount('#app')

window.gallery = async (shapes) => {
  state.gallery = shapes.map((shape, index) => {
    const url = picture(index, shape, 400)
    return { id: `g${index}`, thumbnailUrl: url, originalUrl: url, name: `IMG_${index + 41}.jpg`, sizeBytes: 1_800_000 + index * 310_000, width: shape[0], height: shape[1] }
  })
  await nextTick()
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

window.show = async ({ shapes = [[1200, 1600], [1600, 1200], [1600, 1200]], index = 0, actionCount = 5, info = 'open', long = false } = {}) => {
  state.index = null
  await nextTick()
  state.items = shapes.map((shape, place) => {
    const url = picture(place, shape, 800)
    return {
      id: `p${place}`,
      previewUrl: url,
      title: `Photo ${place + 1}`,
      meta: ['14 Jun 1987 · Dibrova'],
      description: 'Fictional sample.',
      long,
    }
  })
  state.actions = actions(actionCount)
  state.index = index
  await nextTick()
  if (index === null) return
  await waitForPhoto()
  // The page has no storage of its own worth keeping: the panel's choice is set here.
  const toggle = document.querySelector('.ik-photo-viewer [aria-label="Details"]')
  if (toggle && (toggle.getAttribute('aria-pressed') === 'true') !== (info === 'open')) {
    toggle.click()
    await nextTick()
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }
}

/** Resolves once the photo on screen is the requested one and has painted, and the dialog's transition is over. */
async function waitForPhoto() {
  for (let frame = 0; frame < 300; frame += 1) {
    const image = document.querySelector('.ik-photo-viewer__image')
    const expected = state.items[state.index]
    const src = image?.getAttribute('src')
    if (src && src === expected?.previewUrl && image.complete && image.naturalWidth) {
      await new Promise(resolve => setTimeout(resolve, 260))
      return
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
  }
  throw new Error('the photo never showed')
}
window.waitForPhoto = waitForPhoto

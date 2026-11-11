// Cut-out product photos for v2-photo-fit.test.mjs: transparent PNGs of an
// orange object in the middle with a marker in each corner of the image
// (green, blue, magenta, cyan), so a screenshot tells whether the whole
// photo is shown (all four markers) and what is drawn round the object
// (the frame's own surface, or a smudge). `window.gallery(shapes)` fills a
// v2 PhotoGallery (#gallery) and the root's (#root-gallery, under naive's
// dark theme as an application has it) in 640px columns;
// `window.show(shapes, index)` opens a v2 PhotoViewer on them and resolves
// once the photo has painted.
import { createApp, h, nextTick, reactive } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { PhotoGallery as RootPhotoGallery, createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { PhotoGallery, PhotoViewer } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#8b9ef7', primaryHover: '#a5b4fa', primaryPressed: '#6f82e6' })

const OBJECT = [255, 136, 0]
const MARKERS = [[0, 255, 0], [0, 0, 255], [255, 0, 255], [0, 255, 255]]

function cutout([width, height], longest = 600) {
  const canvas = document.createElement('canvas')
  const scale = longest / Math.max(width, height)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  const rgb = ([r, g, b]) => `rgb(${r} ${g} ${b})`
  context.fillStyle = rgb(OBJECT)
  context.fillRect(canvas.width * 0.3, canvas.height * 0.3, canvas.width * 0.4, canvas.height * 0.4)
  const side = Math.round(Math.min(canvas.width, canvas.height) * 0.2)
  const corners = [[0, 0], [canvas.width - side, 0], [0, canvas.height - side], [canvas.width - side, canvas.height - side]]
  corners.forEach(([x, y], place) => {
    context.fillStyle = rgb(MARKERS[place])
    context.fillRect(x, y, side, side)
  })
  return canvas.toDataURL('image/png')
}

const state = reactive({ gallery: [], items: [], index: null })
window.state = state

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () => h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
    h('div', { style: 'max-width: 640px' }, h(PhotoGallery, { id: 'gallery', label: 'Lamp', photos: state.gallery })),
    h('div', { style: 'max-width: 640px; margin-top: 16px' }, h(RootPhotoGallery, { id: 'root-gallery', label: 'Lamp', photos: state.gallery })),
    h(PhotoViewer, {
      items: state.items,
      index: state.index,
      label: 'Photos',
      'onUpdate:index': (value) => { state.index = value },
    }),
  ])),
}).mount('#app')

const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

async function decoded(selector) {
  for (let frame = 0; frame < 300; frame += 1) {
    const images = [...document.querySelectorAll(selector)]
    if (images.length && images.every(image => image.complete && image.naturalWidth)) return
    await frames()
  }
}

window.gallery = async (shapes) => {
  state.gallery = shapes.map((shape, index) => {
    const url = cutout(shape, 400)
    return { id: `g${index}`, thumbnailUrl: url, originalUrl: url, name: `lamp-${index}.png` }
  })
  await nextTick()
  await decoded('#gallery img, #root-gallery img')
  await frames()
}

window.show = async (shapes, index = 0) => {
  state.index = null
  await nextTick()
  state.items = shapes.map((shape, place) => ({ id: `p${place}`, previewUrl: cutout(shape), title: `Lamp ${place + 1}` }))
  state.index = index
  await nextTick()
  await decoded('.ik-photo-viewer__image, .ik-photo-viewer__thumb img')
  // The dialog's fade.
  await new Promise(resolve => setTimeout(resolve, 400))
}

/**
 * What a screenshot (base64 PNG) holds: which markers show, and the share
 * of its pixels that are neither the object, a marker nor `ground`.
 */
window.inspectShot = async (base64, ground) => {
  const image = new Image()
  image.src = `data:image/png;base64,${base64}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  const near = (r, g, b, [R, G, B], slack = 40) => Math.abs(r - R) <= slack && Math.abs(g - G) <= slack && Math.abs(b - B) <= slack
  const markers = MARKERS.map(() => 0)
  let other = 0
  const total = data.length / 4
  for (let at = 0; at < data.length; at += 4) {
    const [r, g, b] = [data[at], data[at + 1], data[at + 2]]
    const marker = MARKERS.findIndex(colour => near(r, g, b, colour))
    if (marker >= 0) markers[marker] += 1
    else if (!near(r, g, b, OBJECT) && !near(r, g, b, ground, 6)) other += 1
  }
  return { markers, otherShare: other / total }
}

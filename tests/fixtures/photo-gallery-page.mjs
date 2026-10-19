// A PhotoGallery in a page column under naive's dark theme and an app brand,
// for photo-gallery-layout.test.mjs and the release screenshots.
// `window.show(props)` re-renders it with photos of the given shapes
// (`shapes: [[w, h], …]`) and any other props; `window.state` holds what it emitted.
import { createApp, h, nextTick, reactive } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { PhotoGallery, createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const HUES = [24, 200, 140, 280, 340, 60, 170]

/** A JPEG data URL of the given size: a gradient with its number on it. */
function picture(index, [width, height]) {
  const canvas = document.createElement('canvas')
  const scale = 400 / Math.max(width, height)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height)
  const hue = HUES[index % HUES.length]
  gradient.addColorStop(0, `hsl(${hue} 55% 58%)`)
  gradient.addColorStop(1, `hsl(${hue + 40} 45% 28%)`)
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = 'rgba(255,255,255,0.85)'
  context.font = `700 ${Math.round(Math.min(canvas.width, canvas.height) / 3)}px sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(String(index + 1), canvas.width / 2, canvas.height / 2)
  return canvas.toDataURL('image/jpeg', 0.85)
}

function photos(shapes) {
  return shapes.map((shape, index) => {
    const url = picture(index, shape)
    return {
      id: `p${index}`,
      thumbnailUrl: url,
      originalUrl: url,
      name: `IMG_20${String(index + 41).padStart(2, '0')}.jpg`,
      sizeBytes: 1_800_000 + index * 310_000,
      width: shape[0],
      height: shape[1],
    }
  })
}

const state = reactive({ props: { photos: [] }, upload: [], deleted: [], cover: [] })
window.state = state

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)' } },
      h('div', { id: 'column', style: 'max-width: 640px' }, h(PhotoGallery, {
        label: 'Server shelf',
        ...state.props,
        onUpload: (files) => { state.upload.push(files.map(file => file.name)) },
        onDelete: (photo) => { state.deleted.push(photo.id) },
        onSetCover: (photo) => { state.cover.push(photo.id) },
      })),
    ),
  ),
}).mount('#app')

window.show = async ({ shapes = [], ...props } = {}) => {
  state.props = { photos: photos(shapes), ...props }
  await nextTick()
  // Let the data-URL images decode before anything is measured or shot.
  await Promise.all([...document.images].map(image => image.decode().catch(() => {})))
}

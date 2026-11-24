// A v2 AvatarCropDialog for v2-avatar-crop-browser.test.mjs, on the dark
// page an application gives it. The picture is one flat light colour
// (`COLOUR`), 600×400, so a screenshot tells how bright each part of the
// dialog draws it: the crop previews and the picture inside the square at
// full brightness, the picture outside it dimmed. The upload double records
// each crop it is sent (`window.sent`) and answers with a URL.
// `window.openCrop(colour?)` opens the dialog on that picture (or one of
// `colour`) and resolves once it has painted.
import { createApp, h, nextTick, reactive } from 'vue'
import { AvatarCropDialog } from '../../dist/v2.js'

export const COLOUR = [240, 200, 120]

const state = reactive({ show: false, file: null })
window.state = state
window.COLOUR = COLOUR
window.sent = []

// A phone lays the page out at its own width, as an application's page does.
const meta = document.createElement('meta')
meta.name = 'viewport'
meta.content = 'width=device-width, initial-scale=1'
document.head.append(meta)

const upload = {
  busy: { value: false },
  error: { value: null },
  clearError() {},
  remove: async () => true,
  async upload(file, crop) {
    window.sent.push(crop)
    return '/api/avatars/u1/new'
  },
}

function picture(colour) {
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 400
  const context = canvas.getContext('2d')
  context.fillStyle = `rgb(${colour.join(' ')})`
  context.fillRect(0, 0, canvas.width, canvas.height)
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}

createApp({
  render: () => h('div', { style: 'min-height: 100vh; background: var(--color-surface-0, #121214)' }, [
    h(AvatarCropDialog, {
      show: state.show,
      file: state.file,
      upload,
      'onUpdate:show': (value) => { state.show = value },
    }),
  ]),
}).mount('#app')

const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

window.openCrop = async (colour = COLOUR) => {
  state.file = await picture(colour)
  state.show = true
  await nextTick()
  for (let frame = 0; frame < 300; frame += 1) {
    if (document.querySelector('.ik-avatar-crop__box')) break
    await frames()
  }
  // The Modal's entrance is 220ms.
  await new Promise(resolve => setTimeout(resolve, 400))
  await frames()
}

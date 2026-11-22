// CodeScanner in a 400×300 box over a camera the page fakes, for
// code-scanner-browser.test.mjs. `window.setup(options)` installs the
// camera and mounts the scanner:
//   cameras: [{ id, label }]   what enumerateDevices lists (one by default)
//   fail: 'NotAllowedError'…   getUserMedia rejects with that DOMException
//   insecure: true             the page is not a secure context
//   native: [{ value, format, corners }] | 'none'
//                               a BarcodeDetector that sees these codes;
//                               'none' one that supports no format; left out,
//                               no BarcodeDetector at all
// `window.show(text, { x, y, scale })` draws the QR code of `text` in the
// camera's 640×480 picture (`window.show(null)` an empty one).
// `window.asked` holds every getUserMedia call's video constraints,
// `window.events` the scanner's `code` and `problem` events in order,
// `window.streams` every stream it gave, `window.looks` how often the stand-in BarcodeDetector was asked
// (after `window.hold()` its answers wait, `window.waiting` many of them, until `window.release()`), `window.boxes` the overlay slot's last boxes; `window.remount()` mounts the
// scanner anew, as the next visit to its page.
import { createApp, h, reactive } from 'vue'
import { CodeScanner, QrCode, createCodeDetector, qrMatrix, qrPixels, qrPng } from '../../dist/codes.js'

window.asked = []
window.looks = 0
let held = null
window.waiting = 0
window.hold = () => { held = [] }
window.release = () => {
  const answers = held ?? []
  held = null
  window.waiting = 0
  for (const answer of answers) answer()
}
// Every stream getUserMedia gave, to see whether its camera was let go.
window.streams = []
window.events = []
window.boxes = []
const state = reactive({ active: true })
window.state = state

const picture = document.createElement('canvas')
picture.width = 640
picture.height = 480
const paint = picture.getContext('2d')
let shown = null
function draw() {
  paint.fillStyle = '#ddd'
  paint.fillRect(0, 0, 640, 480)
  if (!shown) return
  const { data, width, height } = qrPixels(qrMatrix(shown.text), { scale: shown.scale })
  paint.putImageData(new ImageData(data, width, height), shown.x, shown.y)
}
window.show = (text, { x = 220, y = 140, scale = 5 } = {}) => {
  shown = text ? { text, x, y, scale } : null
  draw()
}
// A canvas stream sends a frame when the canvas changes: redraw it steadily.
setInterval(draw, 50)

// What a decoder reads from `QrCode`'s SVG for `value`, drawn 400px wide,
// and from `qrPng(value)`.
window.readBack = async (value) => {
  const box = document.createElement('div')
  document.body.append(box)
  const qr = createApp({ setup: () => () => h(QrCode, { value }) })
  qr.mount(box)
  const svg = box.innerHTML
  qr.unmount()
  box.remove()
  const read = async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 400
    canvas.getContext('2d').drawImage(image, 0, 0, 400, 400)
    return (await (await createCodeDetector()).detect(canvas)).map(code => code.value)
  }
  const png = URL.createObjectURL(await qrPng(value))
  return { svg: await read(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`), png: await read(png) }
}

// How many QR codes `QrCode` draws for `value`.
window.drawsQr = (value) => {
  const box = document.createElement('div')
  document.body.append(box)
  const qr = createApp({ setup: () => () => h(QrCode, { value }) })
  qr.mount(box)
  const count = box.querySelectorAll('svg.ik-qr').length
  qr.unmount()
  box.remove()
  return count
}

window.setup = (options = {}) => {
  const cameras = options.cameras ?? [{ id: 'cam-back', label: 'Back camera' }]
  if (options.insecure) Object.defineProperty(window, 'isSecureContext', { value: false })
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      async getUserMedia({ video }) {
        window.asked.push(JSON.parse(JSON.stringify(video)))
        if (options.fail) throw new DOMException('fake', options.fail)
        const exact = video.deviceId?.exact
        const camera = cameras.find(one => one.id === exact) ?? cameras[0]
        if (exact && camera.id !== exact) throw new DOMException('gone', 'OverconstrainedError')
        const stream = picture.captureStream(20)
        const track = stream.getVideoTracks()[0]
        const settings = track.getSettings.bind(track)
        track.getSettings = () => ({ ...settings(), deviceId: camera.id })
        window.streams.push(stream)
        return stream
      },
      async enumerateDevices() {
        return cameras.map(one => ({ kind: 'videoinput', deviceId: one.id, label: one.label, groupId: '' }))
      },
    },
  })
  if (options.native) {
    window.BarcodeDetector = class {
      static async getSupportedFormats() {
        return options.native === 'none' ? [] : ['qr_code', 'ean_13']
      }
      async detect() {
        window.looks += 1
        if (held) {
          window.waiting += 1
          await new Promise(answer => held.push(answer))
        }
        return options.native.map(code => ({ rawValue: code.value, format: code.format, cornerPoints: code.corners }))
      }
    }
  }
  mount()
}

let app = null
window.remount = () => {
  app.unmount()
  mount()
}
window.unmount = () => app.unmount()
// The tab to the background (`hidden` true) or back, as the browser says it.
window.hide = (hidden) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}
function mount() {
  app = createApp({
    setup: () => () =>
      h('div', { style: { width: '400px', height: '340px', display: 'flex' } }, [
        h(CodeScanner, {
          style: { flex: '1' },
          active: state.active,
          interval: 40,
          onCode: (value, code) => window.events.push({ code: value, format: code.format }),
          onProblem: problem => window.events.push({ problem }),
        }, {
          overlay: ({ codes }) => {
            window.boxes = codes.map(code => code.box)
            return codes.map(code => h('div', { class: 'fixture-card', style: { position: 'absolute', left: `${code.box.left}px`, top: `${code.box.top}px` } }, code.value))
          },
        }),
      ]),
  })
  app.mount('#app')
}

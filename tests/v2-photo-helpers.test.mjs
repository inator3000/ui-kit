import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// The photo stack's pure helpers, from the clean layer's entry: the zoom
// stops at 1× and 6× and a pan never brings the photo's edge inside the
// frame; `matchesAccept` reads an `<input accept>` list; `formatBytes`
// steps by 1024 and carries on what is shown; `PHOTO_ACCEPT` names the
// four photo types. The root exports the same functions (one module).
const v2 = await loadModule('/dist/v2.js')
const root = await loadModule('/dist/index.js')
const { usePhotoZoom, PHOTO_ZOOM_MAX, matchesAccept, formatBytes, PHOTO_ACCEPT } = v2
const { ref } = await import('vue')
after(closeDom)

/** A 400×300 frame at the page's origin. */
function frame() {
  const element = document.createElement('div')
  element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300, x: 0, y: 0, toJSON() { return this } })
  return ref(element)
}

test('the zoom steps by 1.4 from 1× and stops at 1× and 6×; fitting resets the pan', async () => {
  const zoom = usePhotoZoom(frame())
  assert.equal(zoom.scale.value, 1)
  assert.equal(zoom.zoomed.value, false)
  assert.equal(zoom.percent.value, '100 %')
  zoom.zoomIn()
  assert.equal(zoom.percent.value, '140 %')
  assert.equal(zoom.zoomed.value, true)
  zoom.zoomOut()
  zoom.zoomOut()
  assert.equal(zoom.scale.value, 1, 'never under 1×')
  zoom.zoomTo(50)
  assert.equal(zoom.scale.value, PHOTO_ZOOM_MAX)
  assert.equal(PHOTO_ZOOM_MAX, 6)
  zoom.pan(-1000, -1000)
  zoom.zoomTo(1)
  assert.deepEqual([zoom.scale.value, zoom.style.value.transform], [1, 'translate(0px, 0px) scale(1)'])
  await settle()
})

test('a pan is bounded by how far the photo overhangs the frame, and a fitted photo does not pan', () => {
  // A 4:3 photo fills the 400×300 frame: at 2× it overhangs 200px sideways and 150px up and down.
  const zoom = usePhotoZoom(frame(), () => [800, 600])
  zoom.pan(50, 50)
  assert.equal(zoom.style.value.transform, 'translate(0px, 0px) scale(1)', 'fitted, a pan does nothing')
  zoom.zoomTo(2)
  zoom.pan(-1000, 1000)
  assert.equal(zoom.style.value.transform, 'translate(-200px, 150px) scale(2)')
  zoom.pan(5000, -5000)
  assert.equal(zoom.style.value.transform, 'translate(200px, -150px) scale(2)')
})

test('a photo narrower than the frame stays centred across it however it is panned', () => {
  // A tall 300×600 photo fits the frame's height: at 2× it is 300px wide in a 400px frame.
  const zoom = usePhotoZoom(frame(), () => [300, 600])
  zoom.zoomTo(2)
  zoom.pan(500, 0)
  assert.equal(zoom.style.value.transform, 'translate(0px, 0px) scale(2)', 'no room sideways')
  zoom.pan(0, -5000)
  assert.equal(zoom.style.value.transform, 'translate(0px, -150px) scale(2)')
})

test('a double-tap zooms to 2.5× at the point and back to fit; the wheel zooms around its point', () => {
  const zoom = usePhotoZoom(frame(), () => [800, 600])
  zoom.toggleAt(400, 300)
  assert.equal(zoom.scale.value, 2.5)
  // The bottom right corner stays under the finger: the photo moves up and left as far as it may.
  assert.equal(zoom.style.value.transform, 'translate(-300px, -225px) scale(2.5)')
  zoom.toggleAt(400, 300)
  assert.equal(zoom.scale.value, 1)
  zoom.wheel({ clientX: 200, clientY: 150, deltaY: -400 })
  assert.ok(zoom.scale.value > 2.5 && zoom.scale.value < 3, `a 400px wheel up is e: ${zoom.scale.value}`)
  assert.equal(zoom.style.value.transform, `translate(0px, 0px) scale(${zoom.scale.value})`, 'zoomed at the centre, the photo stays centred')
})

test('matchesAccept reads MIME types, type/* and extensions, case-insensitively; an empty list takes everything', () => {
  const jpeg = new File(['x'], 'IMG_1.JPG', { type: 'image/jpeg' })
  const pdf = new File(['x'], 'manual.pdf', { type: 'application/pdf' })
  const unknown = new File(['x'], 'notes.TXT', { type: '' })
  assert.equal(matchesAccept(jpeg, PHOTO_ACCEPT), true)
  assert.equal(matchesAccept(pdf, PHOTO_ACCEPT), false)
  assert.equal(matchesAccept(pdf, 'image/*, .pdf'), true)
  assert.equal(matchesAccept(jpeg, 'image/*'), true)
  assert.equal(matchesAccept(unknown, '.txt'), true)
  assert.equal(matchesAccept(unknown, 'text/plain'), false)
  assert.equal(matchesAccept(unknown, ''), true)
  assert.equal(matchesAccept(unknown, ' , '), true)
  assert.equal(PHOTO_ACCEPT, 'image/jpeg,image/png,image/webp,image/avif')
})

test('formatBytes steps by 1024, keeps one fraction digit above bytes, carries what rounds up, and says nothing for no size', () => {
  assert.equal(formatBytes(532), '532 B')
  assert.equal(formatBytes(1536), '1.5 KB')
  assert.equal(formatBytes(5 * 1024 ** 3, { locale: 'en-GB' }), '5.0 GB')
  assert.equal(formatBytes(1023.96 * 1024, { locale: 'en-GB' }), '1.0 MB')
  assert.equal(formatBytes(2_400_000, { locale: 'en-GB' }), '2.3 MB')
  assert.equal(formatBytes(1536, { fractionDigits: 0 }), '2 KB')
  assert.equal(formatBytes(null), '—')
  assert.equal(formatBytes(-1, { empty: 'n/a' }), 'n/a')
  assert.equal(formatBytes(Number.NaN), '—')
})

test('the root exports the clean layer\'s helpers, not copies: one drag tracker, one decode cache', () => {
  assert.equal(root.PHOTO_ACCEPT, v2.PHOTO_ACCEPT)
  assert.equal(root.isOutsideFileDrag, v2.isOutsideFileDrag)
  assert.equal(root.trackInPageDrags, v2.trackInPageDrags)
  assert.equal(root.formatBytes, v2.formatBytes)
  assert.equal(root.createAuthedImages, v2.createAuthedImages)
  assert.equal(root.useAuthedImage, v2.useAuthedImage)
  assert.equal(root.useOwnedObjectUrl, v2.useOwnedObjectUrl)
})

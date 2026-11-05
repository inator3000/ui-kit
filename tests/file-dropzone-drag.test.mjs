import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Chromium hands a picture dragged inside the page over as a file too, so a
// photo nudged with the mouse landed in a FileDropzone as a new upload
// (thinginator3000, Misaka 17830; audit E1: familyinator, healthinator and
// steaminator had the same bug). The dropzone takes files dragged in from
// outside the page only. Real DragEvents with a real DataTransfer: Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/file-dropzone-page.mjs')
})
after(closeBrowser)

/**
 * Drag a file over the dropzone and drop it, as the browser does; `fromPage`
 * starts the drag on the picture in the page. What the dropzone said to each
 * step: whether it accepted the drag (cancelled dragover) and showed itself
 * as the target while the file was over it.
 */
function dragFile(name, { fromPage = false, end = true } = {}) {
  return page.evaluate(async ([name, fromPage, end]) => {
    const zone = document.querySelector('.ak-file-dropzone')
    const photo = document.getElementById('photo')
    const data = new DataTransfer()
    data.items.add(new File(['x'], name, { type: 'image/png' }))
    const fire = (target, type) => {
      const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data })
      target.dispatchEvent(event)
      return event.defaultPrevented
    }
    if (fromPage) fire(photo, 'dragstart')
    fire(zone, 'dragenter')
    const accepted = fire(zone, 'dragover')
    await new Promise(resolve => requestAnimationFrame(resolve))
    const highlighted = zone.classList.contains('ak-file-dropzone--dragging')
    // A drop the browser refused (dragover not cancelled) never fires.
    if (accepted) fire(zone, 'drop')
    if (fromPage && end) fire(photo, 'dragend')
    return { accepted, highlighted }
  }, [name, fromPage, end])
}

const files = () => page.evaluate(() => [...window.state.files])

async function reset() {
  await page.evaluate(() => { window.state.files = [] })
}

test('a file dragged in from outside the page is taken', { skip }, async () => {
  await reset()
  assert.deepEqual(await dragFile('scan.png'), { accepted: true, highlighted: true })
  assert.deepEqual(await files(), ['scan.png'])
})

test('a picture dragged inside the page is refused and never becomes an upload', { skip }, async () => {
  await reset()
  assert.deepEqual(await dragFile('photo.png', { fromPage: true }), { accepted: false, highlighted: false })
  assert.deepEqual(await files(), [])
})

test('after an in-page drag ends, files from outside are taken again', { skip }, async () => {
  await reset()
  await dragFile('photo.png', { fromPage: true })
  assert.deepEqual(await dragFile('scan.png'), { accepted: true, highlighted: true })
  assert.deepEqual(await files(), ['scan.png'])
})

test('an in-page drag whose end never arrived is forgotten at the next press of the pointer', { skip }, async () => {
  await reset()
  await dragFile('photo.png', { fromPage: true, end: false })
  await page.mouse.click(400, 400)
  assert.deepEqual(await dragFile('scan.png'), { accepted: true, highlighted: true })
  assert.deepEqual(await files(), ['scan.png'])
})

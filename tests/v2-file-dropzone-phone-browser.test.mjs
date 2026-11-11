import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 FileDropzone on a phone (Misaka, thinginator's Add thing on a
// phone): nothing is dragged in there, so the target says nothing of a
// drop, and with `camera` a second target opens the camera, whose photo is
// taken as a picked file is. A desktop keeps its words and has no camera.
// Chromium at a phone's width with touch, and at a desktop's; the file
// chooser is the browser's own (Playwright's `filechooser`).
let phone
let desktop
before(async () => {
  if (skip) return
  phone = await openPage('../fixtures/v2-file-dropzone-phone-page.mjs', { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
  desktop = await openPage('../fixtures/v2-file-dropzone-phone-page.mjs', { viewport: { width: 1280, height: 720 } })
})
after(closeBrowser)

const titles = page => page.evaluate(() => [...document.querySelectorAll('.ik-dropzone')].map(zone => [...zone.querySelectorAll('.ik-dropzone__target .ik-dropzone__title')].map(title => title.textContent.trim())))
const camera = (page, field) => page.locator(`#${field} button`, { hasText: 'Take a photo' })
const jpeg = name => ({ name, mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) })

test('on a phone the words say nothing of a drop: phoneTitle, or "Choose a file" by default', { skip }, async () => {
  const [photos, document] = await titles(phone)
  assert.equal(photos[0], 'Choose photos', 'the photos\' phoneTitle')
  assert.equal(document[0], 'Choose a file', 'the default without one')
  for (const words of [...photos, ...document]) assert.doesNotMatch(words, /drop/i)
})

test('on a desktop the title is as given and there is no camera', { skip }, async () => {
  const [photos, document] = await titles(desktop)
  assert.deepEqual(photos, ['Drop or choose photos'])
  assert.deepEqual(document, ['Choose a file or drop it here'])
  assert.equal(await camera(desktop, 'f-photos').count(), 0)
  assert.equal(await desktop.locator('input[capture]').count(), 0)
})

test('on a phone with camera a second target, 44px and more to tap, opens the camera; its photo is taken as a picked file', { skip }, async () => {
  const button = camera(phone, 'f-photos')
  assert.equal(await button.count(), 1, 'the camera target')
  const box = await button.boundingBox()
  assert.ok(box.width >= 44 && box.height >= 44, `a finger's target: ${box.width}×${box.height}`)
  const target = await phone.locator('#f-photos .ik-dropzone__target').first().boundingBox()
  const zone = await phone.locator('#f-photos .ik-dropzone').boundingBox()
  assert.ok(box.x >= target.x + target.width && box.x + box.width <= zone.x + zone.width + 0.5, 'beside the target, inside the dropzone')
  const [chooser] = await Promise.all([phone.waitForEvent('filechooser'), button.tap()])
  assert.equal(await chooser.element().evaluate(input => input.getAttribute('capture')), 'environment', 'the rear camera')
  await chooser.setFiles([jpeg('camera.jpg')])
  await phone.waitForTimeout(100)
  assert.deepEqual(await phone.evaluate(() => [...window.state.photos]), ['camera.jpg'])
  // A second photo is added, as `multiple` adds a picked file.
  const [again] = await Promise.all([phone.waitForEvent('filechooser'), button.tap()])
  await again.setFiles([jpeg('second.jpg')])
  await phone.waitForTimeout(100)
  assert.deepEqual(await phone.evaluate(() => [...window.state.photos]), ['camera.jpg', 'second.jpg'])
  // And `accept` holds for it as for the picker.
  const [refused] = await Promise.all([phone.waitForEvent('filechooser'), button.tap()])
  await refused.setFiles([{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }])
  await phone.waitForTimeout(100)
  assert.deepEqual(await phone.evaluate(() => [...window.state.photos]), ['camera.jpg', 'second.jpg'], 'not a photo: refused')
})

test('without camera a phone has no camera target', { skip }, async () => {
  assert.equal(await camera(phone, 'f-document').count(), 0)
  assert.equal(await phone.locator('#f-document input[capture]').count(), 0)
})

test('at 360 to 430px the camera target and the dropzone keep inside the row, side by side and as tall', { skip }, async () => {
  for (const width of [360, 390, 430]) {
    await phone.setViewportSize({ width, height: 740 })
    await phone.waitForTimeout(50)
    const layout = await phone.evaluate(() => {
      const zone = document.querySelector('#f-photos .ik-dropzone').getBoundingClientRect()
      const [target, cam] = [...document.querySelectorAll('#f-photos .ik-dropzone__target')].map(el => el.getBoundingClientRect())
      return { zone: zone.right, target: [target.left, target.right, target.height], cam: [cam.left, cam.right, cam.height] }
    })
    assert.ok(layout.cam[1] <= layout.zone + 0.5, `${width}: the camera inside the row`)
    assert.ok(layout.cam[0] >= layout.target[1], `${width}: beside the target, not over it`)
    assert.equal(layout.cam[2], layout.target[2], `${width}: as tall as the target`)
  }
})

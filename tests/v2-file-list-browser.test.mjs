import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// The v2 FileList in Chromium (thinginator's Thing form Photos, Misaka
// 2026-11-26): every photo, picked or saved, is one row with a square
// picture of it, cropped to fill (a wide one is not squeezed); a mouse drags
// a row by its handle, a finger on the handle at once; on a touch screen the
// handle is a 44px target; the compact FileDropzone under it is one row.
let desktop
let phone
before(async () => {
  if (skip) return
  desktop = await openPage('../fixtures/v2-file-list-page.mjs')
  phone = await openPage('../fixtures/v2-file-list-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
})
after(closeBrowser)

const order = page => page.evaluate(() => [...window.state.order])
const rowBox = (page, index) => page.evaluate((index) => {
  const { left, top, width, height } = document.querySelectorAll('.ik-file-list li')[index].getBoundingClientRect()
  return { left, top, width, height }
}, index)
const handleCentre = (page, index) => page.evaluate((index) => {
  const { left, top, width, height } = document.querySelectorAll('.ik-file-list li')[index].querySelector('[data-file-list-handle]').getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2, width, height }
}, index)

test('every row shows a square picture of its photo, 44–56px, cropped to fill', { skip }, async () => {
  await until(desktop, () => document.querySelectorAll('.ik-file-list li img').length, 4)
  await until(desktop, () => [...document.querySelectorAll('.ik-file-list li img')].every(img => img.complete && img.naturalWidth > 0), true)
  const pictures = await desktop.evaluate(() => [...document.querySelectorAll('.ik-file-list li')].map((row) => {
    const img = row.querySelector('img')
    const box = img.getBoundingClientRect()
    return { width: box.width, height: box.height, fit: getComputedStyle(img).objectFit, natural: img.naturalWidth / img.naturalHeight }
  }))
  for (const picture of pictures) {
    assert.ok(Math.abs(picture.width - picture.height) < 0.5, `square: ${picture.width}×${picture.height}`)
    assert.ok(picture.width >= 44 && picture.width <= 56, `44–56px: ${picture.width}`)
    assert.equal(picture.fit, 'cover')
    assert.ok(Math.abs(picture.natural - 3) < 0.01, 'the photo itself is wide: the tile crops it')
  }
  const text = await desktop.evaluate(() => document.querySelector('.ik-file-list li').textContent)
  assert.match(text, /IMG_1\.jpg/)
  assert.match(text, /image\/jpeg · 356\.8 KB/)
})

test('a mouse drags a row by its handle to another place', { skip }, async () => {
  const from = await handleCentre(desktop, 0)
  const third = await rowBox(desktop, 2)
  await desktop.mouse.move(from.x, from.y)
  await desktop.mouse.down()
  await desktop.mouse.move(from.x, third.top + third.height / 2 + 6, { steps: 14 })
  await settled(desktop, 0)
  await desktop.mouse.up()
  await until(desktop, () => window.state.moves.length, 1)
  assert.deepEqual(await order(desktop), ['IMG_2.jpg', 'new-1.png', 'IMG_1.jpg', 'new-2.png'])
})

test('a press on the row away from the handle drags nothing', { skip }, async () => {
  const before = await order(desktop)
  const row = await rowBox(desktop, 1)
  const second = await rowBox(desktop, 3)
  await desktop.mouse.move(row.left + row.width / 2, row.top + row.height / 2)
  await desktop.mouse.down()
  await desktop.mouse.move(row.left + row.width / 2, second.top + second.height / 2, { steps: 10 })
  await desktop.mouse.up()
  await settled(desktop, 250)
  assert.deepEqual(await order(desktop), before)
})

test('on a touch screen the handle is a 44px target and a finger on it drags at once', { skip }, async () => {
  const handle = await handleCentre(phone, 3)
  assert.ok(handle.width >= 44 && handle.height >= 44, `${handle.width}×${handle.height}`)
  const first = await rowBox(phone, 0)
  const cdp = await phone.context().newCDPSession(phone)
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await finger('touchStart', handle.x, handle.y)
  const toY = first.top + first.height / 2 - 6
  for (let i = 1; i <= 10; i++) await finger('touchMove', handle.x, handle.y + ((toY - handle.y) * i) / 10)
  await finger('touchEnd')
  await until(phone, () => window.state.moves.length, 1)
  assert.deepEqual(await order(phone), ['new-2.png', 'IMG_1.jpg', 'IMG_2.jpg', 'new-1.png'])
})

test('the compact dropzone is one row as wide as the list, on a desktop and on a phone', { skip }, async () => {
  for (const page of [desktop, phone]) {
    const { zone, targets, list } = await page.evaluate(() => {
      const box = element => element.getBoundingClientRect()
      return {
        zone: box(document.querySelector('.ik-dropzone')),
        targets: [...document.querySelectorAll('.ik-dropzone__target')].map(target => ({ top: box(target).top, height: box(target).height })),
        list: box(document.querySelector('.ik-file-list')),
      }
    })
    assert.ok(zone.height <= 56, `one compact row: ${zone.height}px`)
    for (const target of targets) assert.ok(Math.abs(target.top - targets[0].top) < 1, 'the camera beside the target, not under it')
    assert.ok(Math.abs(zone.width - list.width) < 1, 'as wide as the list')
  }
})

test('a photo the browser cannot draw shows the document glyph, not a broken picture', { skip }, async () => {
  await desktop.evaluate(() => { window.state.odd = true })
  await until(desktop, () => document.querySelectorAll('#odd-list li').length, 2)
  await until(desktop, () => document.querySelectorAll('#odd-list li .ik-file-list__glyph').length, 2)
  const broken = await desktop.evaluate(() => [...document.querySelectorAll('#odd-list li img')].filter(img => img.complete && img.naturalWidth === 0).length)
  assert.equal(broken, 0)
  // The openable one too: no Open button over a picture that is not there.
  assert.equal(await desktop.evaluate(() => document.querySelectorAll('#odd-list li button').length), 0)
})

test('a row whose picture failed shows the new one its item gets under the same key', { skip }, async () => {
  // On its own as after the test before: the odd list shown, its broken thumbnail failed first.
  await desktop.evaluate(() => { window.state.odd = true })
  await until(desktop, () => document.querySelectorAll('#odd-list li .ik-file-list__glyph').length, 2)
  await desktop.evaluate(() => window.mendOdd())
  await until(desktop, () => {
    const img = document.querySelectorAll('#odd-list li')[1]?.querySelector('img')
    return !!img && img.complete && img.naturalWidth > 0
  }, true)
  assert.equal(await desktop.evaluate(() => document.querySelectorAll('#odd-list li')[1].querySelector('.ik-file-list__glyph')), null)
  await desktop.locator('#odd-list li button[aria-label="Open broken.jpg"]').click()
  assert.deepEqual(await desktop.evaluate(() => [...window.state.opened]), [1])
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openRoutedPage } from './support/browser.mjs'

// v2 FloatingPanel (owner decision 2026-12-05 01:38): one non-modal window
// for familyinator's map and tree panels and cheatinator's radar windows.
// The page behind stays live; it drags by its header or the arrow keys on
// its heading and stays inside its surface; several can be open and a press
// brings one to the front; it opens where the page holds it or where it was
// left (`remember`); `resizable` sizes it within its bounds; × and Escape
// close it, a press outside only with `lightDismiss`; on a phone it is the
// v2 Modal's sheet, or the window with `phone="window"`.
after(closeBrowser)

const box = (page, selector) => page.evaluate(sel => {
  const el = document.querySelector(sel)
  return el ? el.getBoundingClientRect().toJSON() : null
}, selector)
const state = page => page.evaluate(() => JSON.parse(JSON.stringify(window.state)))
const settle = page => page.waitForTimeout(250)

test('non-modal: the surface behind still takes presses; a labelled dialog, centred on its surface; focus on its ×, back to the opener on Escape', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.evaluate(() => localStorage.clear())
  await page.click('#open-a')
  await settle(page)
  const panel = await page.evaluate(() => {
    const el = document.querySelector('#panel-a')
    return { role: el.getAttribute('role'), modal: el.getAttribute('aria-modal'), label: document.getElementById(el.getAttribute('aria-labelledby'))?.textContent, focus: document.activeElement?.getAttribute('aria-label') }
  })
  assert.deepEqual(panel, { role: 'dialog', modal: 'false', label: 'Lviv', focus: 'Close Lviv' })
  const surface = await box(page, '#surface')
  const a = await box(page, '#panel-a')
  assert.equal(Math.round(a.width), 380)
  assert.ok(Math.abs((a.x + a.width / 2) - (surface.x + surface.width / 2)) <= 1, 'centred across the surface')
  assert.ok(Math.abs((a.y + a.height / 2) - (surface.y + surface.height / 2)) <= 1, 'centred down the surface')
  await page.click('#behind')
  assert.equal((await state(page)).presses, 1, 'the map behind took the press')
  assert.equal((await state(page)).a, true, 'and the panel stays')
  await page.focus('#panel-a .ik-floating-panel__heading')
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal((await state(page)).a, false)
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'open-a', 'focus back on the opener')
  await page.close()
})

test('drags by its header and by the arrow keys on its heading, kept 12px inside its surface; the page is told where (surface px)', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.click('#open-b')
  await settle(page)
  const surface = await box(page, '#surface')
  const start = await box(page, '#panel-b')
  const told = (await state(page)).bPosition
  assert.deepEqual(told, { x: Math.round(start.x - surface.x), y: Math.round(start.y - surface.y) }, 'its first place, told')
  const header = await box(page, '#panel-b .ik-floating-panel__header')
  await page.mouse.move(header.x + 40, header.y + 10)
  await page.mouse.down()
  await page.mouse.move(header.x + 40 - 100, header.y + 10 + 50, { steps: 4 })
  await page.mouse.up()
  const moved = await box(page, '#panel-b')
  assert.deepEqual([Math.round(moved.x - start.x), Math.round(moved.y - start.y)], [-100, 50])
  assert.deepEqual((await state(page)).bPosition, { x: Math.round(moved.x - surface.x), y: Math.round(moved.y - surface.y) })
  // Far past the left top: held 12px inside the surface.
  const header2 = await box(page, '#panel-b .ik-floating-panel__header')
  await page.mouse.move(header2.x + 40, header2.y + 10)
  await page.mouse.down()
  await page.mouse.move(header2.x - 2000, header2.y - 2000, { steps: 4 })
  await page.mouse.up()
  const held = await box(page, '#panel-b')
  assert.deepEqual([Math.round(held.x - surface.x), Math.round(held.y - surface.y)], [12, 12])
  // A press on a header button does not drag.
  await page.click('#follow')
  assert.deepEqual(await box(page, '#panel-b'), held)
  await page.focus('#panel-b .ik-floating-panel__heading')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')
  const keyed = await box(page, '#panel-b')
  assert.deepEqual([Math.round(keyed.x - held.x), Math.round(keyed.y - held.y)], [12, 32])
  // The page moves it: it goes there.
  await page.evaluate(() => { window.state.bPosition = { x: 200, y: 100 } })
  await settle(page)
  const set = await box(page, '#panel-b')
  assert.deepEqual([Math.round(set.x - surface.x), Math.round(set.y - surface.y)], [200, 100])
  await page.close()
})

test('several open: a press in the one behind brings it to the front', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.click('#open-a')
  await page.click('#open-b')
  await settle(page)
  const order = () => page.evaluate(() => ['#panel-a', '#panel-b'].map(sel => {
    const el = document.querySelector(sel)
    return { z: Number(getComputedStyle(el).zIndex), front: el.classList.contains('ik-floating-panel--front') }
  }))
  let [a, b] = await order()
  assert.ok(b.z > a.z && b.front && !a.front, 'the last opened is in front')
  await page.evaluate(() => { window.state.bPosition = { x: 500, y: 20 } })
  await settle(page)
  await page.click('#panel-a .ik-floating-panel__body')
  ;[a, b] = await order()
  assert.ok(a.z > b.z && a.front && !b.front, 'a press brought A forward')
  await page.close()
})

test('remember: it opens where it was left, in this page and the next', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.evaluate(() => localStorage.clear())
  await page.click('#open-a')
  await settle(page)
  await page.focus('#panel-a .ik-floating-panel__heading')
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Shift+ArrowLeft')
  const left = await box(page, '#panel-a')
  await page.click('#open-a')
  await settle(page)
  await page.click('#open-a')
  await settle(page)
  assert.deepEqual(await box(page, '#panel-a'), left, 'reopened where it was left')
  await page.reload()
  await page.waitForTimeout(100)
  const stored = await page.evaluate(() => localStorage.getItem('ik-floating-panel:test-place'))
  assert.ok(stored && JSON.parse(stored).position, `stored: ${stored}`)
  await page.close()
})

test('resizable: the grip sizes it between its bounds, by pointer and keys; the page is told the size', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.evaluate(() => { window.state.bPosition = { x: 40, y: 40 }; window.state.bSize = { width: 520, height: 260 } })
  await page.click('#open-b')
  await settle(page)
  const grip = await box(page, '#panel-b .ik-floating-panel__grip')
  assert.ok(grip, 'a grip')
  const before = await box(page, '#panel-b')
  assert.deepEqual([Math.round(before.width), Math.round(before.height)], [520, 260], 'the size the page holds')
  await page.mouse.move(grip.x + 8, grip.y + 8)
  await page.mouse.down()
  await page.mouse.move(grip.x + 8 + 60, grip.y + 8 + 80, { steps: 4 })
  await page.mouse.up()
  const after1 = await box(page, '#panel-b')
  assert.deepEqual([Math.round(after1.width - before.width), Math.round(after1.height - before.height)], [60, 80])
  assert.deepEqual((await state(page)).bSize, { width: Math.round(after1.width), height: Math.round(after1.height) })
  // Past its max width and its min height: held there.
  await page.mouse.move(grip.x + 68, grip.y + 88)
  await page.mouse.down()
  await page.mouse.move(grip.x + 2000, grip.y - 2000, { steps: 4 })
  await page.mouse.up()
  const held = await box(page, '#panel-b')
  assert.deepEqual([Math.round(held.width), Math.round(held.height)], [700, 200])
  await page.focus('#panel-b .ik-floating-panel__grip')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowDown')
  const keyed = await box(page, '#panel-b')
  assert.deepEqual([Math.round(keyed.width), Math.round(keyed.height)], [688, 212])
  assert.equal(Math.round(keyed.x), Math.round(held.x), 'its left top corner stays')
  await page.close()
})

test('× closes it; a press outside closes only a lightDismiss one, and not a press on what opened it', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.click('#open-a')
  await page.click('#open-c')
  await settle(page)
  await page.click('#behind')
  await settle(page)
  let now = await state(page)
  assert.equal(now.c, false, 'the light one closed')
  assert.equal(now.a, true, 'the other stays')
  await page.click('#open-c')
  await settle(page)
  await page.click('#panel-c .ik-floating-panel__body')
  assert.equal((await state(page)).c, true, 'a press inside keeps it')
  await page.click('#panel-a .ik-floating-panel__close')
  await settle(page)
  now = await state(page)
  assert.equal(now.a, false)
  await page.close()
})

test('a v2 ComboBox in it opens its list and picks; Escape in the list closes the list, not the panel', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.click('#open-b')
  await settle(page)
  await page.click('#panel-b .ik-combo input')
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal((await state(page)).b, true, 'the panel stays')
  await page.click('#panel-b .ik-combo input')
  await settle(page)
  await page.click('.ik-combo__option >> text=Three')
  await settle(page)
  assert.equal((await state(page)).pick, 3)
  assert.equal((await state(page)).b, true)
  await page.close()
})

test('on a phone: the Modal sheet with its title; phone="window" keeps the window', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs', '/', { viewport: { width: 390, height: 800 }, hasTouch: true })
  await page.click('#open-a')
  await settle(page)
  const sheet = await page.evaluate(() => {
    const dialog = document.querySelector('dialog.ik-modal[open]')
    return { open: !!dialog, sheet: dialog?.classList.contains('ik-modal--sheet'), title: dialog?.querySelector('.ik-modal__title')?.textContent, window: !!document.querySelector('section.ik-floating-panel') }
  })
  assert.deepEqual(sheet, { open: true, sheet: true, title: 'Lviv', window: false })
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal((await state(page)).a, false)
  await page.evaluate(() => { window.state.phone = 'window' })
  await page.click('#open-a')
  await settle(page)
  const win = await page.evaluate(() => ({ window: !!document.querySelector('section.ik-floating-panel'), dialog: !!document.querySelector('dialog.ik-modal[open]') }))
  assert.deepEqual(win, { window: true, dialog: false })
  await page.close()
})

// Rei r1 on #435: every panel is a role="dialog", so a press in another
// open panel never light-dismissed; only the top layer (an open modal
// dialog, a popover) is exempt now.
test('lightDismiss: a press in another open panel dismisses it', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.evaluate(() => localStorage.clear())
  await page.click('#open-a')
  await page.click('#open-c')
  await settle(page)
  await page.click('#panel-a .ik-floating-panel__body')
  await settle(page)
  const now = await state(page)
  assert.equal(now.c, false, 'the light one closed')
  assert.equal(now.a, true)
  await page.close()
})

test('Escape on a trigger whose list is open is the list\'s, even when it stops nothing', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.click('#open-c')
  await settle(page)
  await page.focus('#c-menu')
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal((await state(page)).c, true, 'the panel stays')
  await page.close()
})

test('the window shrinking moves it back inside: 12px from the new edge', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs', '/', { viewport: { width: 1280, height: 800 } })
  await page.click('#open-c')
  await settle(page)
  const header = await box(page, '#panel-c .ik-floating-panel__header')
  await page.mouse.move(header.x + 40, header.y + 10)
  await page.mouse.down()
  await page.mouse.move(header.x + 40 + 1200, header.y + 10, { steps: 4 })
  await page.mouse.up()
  await settle(page)
  assert.ok(Math.abs((await box(page, '#panel-c')).right - 1268) <= 1, 'at the right edge')
  await page.setViewportSize({ width: 820, height: 800 })
  await settle(page)
  const right = (await box(page, '#panel-c')).right
  assert.ok(Math.abs(right - 808) <= 1, `12px inside the new edge, at ${right}`)
  await page.close()
})

test('--ik-floating-panel-bottom keeps it above a covered foot', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs', '/', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => document.documentElement.style.setProperty('--ik-floating-panel-bottom', '100px'))
  await page.click('#open-c')
  await settle(page)
  const header = await box(page, '#panel-c .ik-floating-panel__header')
  await page.mouse.move(header.x + 40, header.y + 10)
  await page.mouse.down()
  await page.mouse.move(header.x + 40, header.y + 10 + 900, { steps: 4 })
  await page.mouse.up()
  await settle(page)
  const bottom = (await box(page, '#panel-c')).bottom
  assert.ok(Math.abs(bottom - (800 - 112)) <= 1, `100px inset + 12px, its foot at ${bottom}`)
  await page.close()
})

test('a pointer: no ring on its heading, × or grip for a Shift; the focus goes back to the opener unringed', { skip }, async () => {
  const page = await openRoutedPage('../fixtures/v2-floating-panel-page.mjs')
  await page.evaluate(() => localStorage.clear())
  await page.click('#open-b')
  await settle(page)
  const shadow = sel => page.evaluate(s => getComputedStyle(document.querySelector(s)).boxShadow, sel)
  for (const part of ['.ik-floating-panel__heading', '.ik-floating-panel__close', '.ik-floating-panel__grip']) {
    const sel = `#panel-b ${part}`
    const target = await box(page, sel)
    // A press that focuses it, released off it: no click (the × would close).
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2)
    await page.mouse.down()
    await page.mouse.move(5, 5)
    await page.mouse.up()
    await page.evaluate(s => document.querySelector(s).focus(), sel)
    await page.keyboard.press('Shift')
    assert.equal(await page.evaluate(s => document.activeElement === document.querySelector(s) && document.activeElement.matches(':focus-visible'), sel), true, `${part} focused and :focus-visible`)
    assert.equal(await shadow(sel), 'none', `${part}: no box-shadow ring under a pointer`)
  }
  await page.mouse.click(5, 5)
  await page.click('#open-a')
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'open-a')
  assert.equal(await page.evaluate(() => document.activeElement.matches(':focus-visible')), false, 'opened by a pointer: back unringed')
  await page.close()
})

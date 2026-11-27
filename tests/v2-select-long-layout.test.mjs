import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A Select narrower than its chosen value shows the value on one line, cut
// with "…" before the chevron: never under it, never wrapping out of the box
// (the closed control as tall as with a short value). That holds where the
// kit draws the list (base-select, a desktop Chromium) and where the browser
// keeps its own (a phone). The open list still shows every option whole.
// Layout and pixels, so Chromium.
after(closeBrowser)

const LONG = 'Label maker 29 × 90 mm · Brother DK-11201'
const phone = { isMobile: true, hasTouch: true, viewport: { width: 412, height: 600 } }

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)

// Pixels of a page region: [r, g, b, a, ...] at device pixels.
async function pixels(page, clip) {
  const png = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async b64 => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0)
    return Array.from(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data)
  }, png)
}
const lit = data => {
  let n = 0
  for (let i = 0; i < data.length; i += 4) if (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] > 110) n++
  return n
}
async function litRows(page, clip) {
  const data = await pixels(page, clip)
  const rows = []
  for (let y = 0; y < clip.height; y++) {
    for (let x = 0; x < clip.width; x++) {
      const i = (y * clip.width + x) * 4
      if (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] > 110) { rows.push(y); break }
    }
  }
  return rows
}
const differing = (a, b) => {
  let n = 0
  for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 24) n++
  return n
}

// The element that shows the chosen value: the innermost one in the control,
// outside the list's options, whose text is the label.
function geometry([id, label]) {
  const root = document.querySelector(`#${id}`).closest('.ik-select')
  const value = [...root.querySelectorAll('*')].filter(e => e.tagName !== 'OPTION' && !e.closest('option') && e.textContent.trim() === label)
    .find(e => ![...e.children].some(c => c.textContent.trim() === label))
  const box = e => e.getBoundingClientRect().toJSON()
  const chevron = root.querySelector('.ik-select__chevron svg')
  if (!value) return { value: null, control: box(root), chevron: box(chevron) }
  const s = getComputedStyle(value)
  const rect = box(value)
  const range = document.createRange()
  range.selectNodeContents(value)
  const text = range.getBoundingClientRect()
  return {
    control: box(root),
    chevron: box(chevron),
    value: { rect, contentRight: rect.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth), textOverflow: s.textOverflow, cut: value.scrollWidth > value.clientWidth, textMiddle: (text.top + text.bottom) / 2 },
  }
}

async function oneLineBeforeTheChevron(page, id, shortId) {
  const long = await page.evaluate(geometry, [id, LONG])
  assert.ok(long.value, `#${id} shows its value outside the list`)
  assert.ok(long.value.contentRight <= long.chevron.left, `#${id}: the value's text box ends at ${long.value.contentRight}, before the chevron at ${long.chevron.left}`)
  assert.equal(long.value.textOverflow, 'ellipsis', `#${id}: cut with "…"`)
  assert.ok(long.value.cut, `#${id}: the value is longer than its box, so it is cut`)
  assert.ok(long.value.rect.height <= long.control.height, `#${id}: the value's box (${long.value.rect.height}px) is within the control (${long.control.height}px)`)
  near(long.value.textMiddle, (long.control.top + long.control.bottom) / 2, `#${id}: the value's text is centred in the control`)
  const short = await page.evaluate(geometry, [shortId, 'A4'])
  near(long.control.height, short.control.height, `#${id} is as tall as a Select with a short value`)

  // Pixels: from the end of the text box to the control's right edge the
  // long Select looks like the short one (the chevron, nothing under it),
  // and nothing is drawn under the control.
  const strip = box => ({ x: Math.ceil(long.value.contentRight) + 1, y: box.top + 2, width: Math.floor(box.right) - 2 - Math.ceil(long.value.contentRight) - 1, height: box.height - 4 })
  const tail = await pixels(page, strip(long.control))
  const shortTail = await pixels(page, strip(short.control))
  assert.equal(differing(tail, shortTail), 0, `#${id}: nothing of the value next to or under the chevron`)
  // One line: the lit rows of the text, left of the chevron, are one
  // line's band (a 14px face: 18px at most).
  const textArea = { x: Math.round(long.control.left) + 2, y: Math.round(long.control.top) + 1, width: Math.floor(long.chevron.left - long.control.left) - 4, height: Math.round(long.control.height) - 2 }
  const rows = await litRows(page, textArea)
  assert.ok(rows.length > 0 && rows.at(-1) - rows[0] < 18, `#${id}: the value is one line (lit rows ${rows[0]}–${rows.at(-1)})`)
  const below = await pixels(page, { x: long.control.left, y: long.control.bottom + 1, width: long.control.width, height: 14 })
  assert.equal(lit(below), 0, `#${id}: no text spills under the control`)
}

test('desktop (base-select): a long value is one line, cut with "…" before the chevron; the open list shows it whole', { skip }, async () => {
  const page = await openPage('../fixtures/v2-select-long-page.mjs')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#long')).appearance), 'base-select', 'the kit draws this list')
  await oneLineBeforeTheChevron(page, 'long', 'short')
  await oneLineBeforeTheChevron(page, 'field', 'short')

  await page.click('#long')
  await page.waitForFunction(() => document.querySelector('#long').matches(':open') && Number(getComputedStyle(document.querySelector('#long'), '::picker(select)').opacity) === 1)
  const rows = await page.evaluate(() => [...document.querySelectorAll('#long option')].filter(o => !o.hidden).map(o => {
    const s = getComputedStyle(o)
    return { text: o.textContent.trim(), visible: o.checkVisibility(), clipped: o.scrollWidth > o.clientWidth + 1, ellipsis: s.textOverflow === 'ellipsis' }
  }))
  assert.deepEqual(rows.map(r => r.text), ['Label maker 29 × 90 mm · Brother DK-11201', 'A4 3 × 8 · Avery L7159 · 63.5 × 33.9 mm', 'A4'])
  for (const row of rows) {
    assert.ok(row.visible, `"${row.text}" is shown in the list`)
    assert.ok(!row.clipped && !row.ellipsis, `"${row.text}" is whole in the list`)
  }
  await page.keyboard.press('Escape')
  await page.close()
})

test('phone (the browser\'s own list): a long value is one line, cut with "…" before the chevron', { skip }, async () => {
  const page = await openPage('../fixtures/v2-select-long-page.mjs', phone)
  await page.waitForTimeout(100)
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('#long')).appearance), 'base-select', 'the system keeps this list')
  await oneLineBeforeTheChevron(page, 'long', 'short')
  await oneLineBeforeTheChevron(page, 'field', 'short')
  await page.close()
})

import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// No tab label touches or crosses its own slot, nor the current tab's pill
// (thinginator, 2026-12-04: on a 320–412px phone "Maintenance", the current
// tab with a badge of 38, filled its pill edge to edge while the other labels
// had air). Every label keeps room on both sides; the labels share one size,
// shrinking only when they cannot all fit, and a narrow phone keeps them
// readable. The page loads the kit's own faces (Inter), as an application
// does, so the labels have the widths they have on a phone.
after(closeBrowser)

const entry = '../fixtures/v2-tab-label-fit-page.mjs'

async function measure(width, search = '', path = '/maintenance', change, shows = 'Instandhaltung') {
  const html = `<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>
    <script>history.replaceState(null, '', ${JSON.stringify(`${path}${search}`)})</script>`
  const page = await openDistPage(html, { entry, viewport: { width, height: 760 }, reducedMotion: 'reduce' })
  await page.waitForSelector('.ik-app-tabs .ik-app-tabs__badge')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(150)
  assert.ok(await page.evaluate(() => [...document.fonts].some(face => face.family === 'Inter' && face.status === 'loaded')), 'Inter has loaded')
  if (change) {
    await page.evaluate(change)
    await page.waitForFunction(text => [...document.querySelectorAll('.ik-app-tabs__label')].some(label => label.textContent === text), shows)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(150)
  }
  const seen = await page.evaluate(() => {
    const box = element => element.getBoundingClientRect()
    const bar = document.querySelector('.ik-app-tabs')
    const style = getComputedStyle(bar)
    const inner = box(bar).width - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth)
      - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const indicator = document.querySelector('.ik-app-tabs__indicator')
    const pill = indicator ? box(indicator) : undefined
    const slots = [...bar.querySelectorAll('.ik-app-tabs__tab')].map((tab) => {
      const label = tab.querySelector('.ik-app-tabs__label')
      const slot = box(tab)
      if (!label) return { name: tab.getAttribute('aria-label'), left: slot.left, right: slot.right, width: slot.width }
      const range = document.createRange()
      range.selectNodeContents(label)
      const text = range.getBoundingClientRect()
      // What shows of the text: its run, cut to the label's box.
      const shown = { left: Math.max(text.left, box(label).left), right: Math.min(text.right, box(label).right) }
      return {
        name: label.textContent,
        current: tab.getAttribute('aria-current') === 'page',
        size: parseFloat(getComputedStyle(label).fontSize),
        cut: label.scrollWidth > label.clientWidth + 0.5,
        left: slot.left, right: slot.right, width: slot.width,
        inSlot: Math.min(shown.left - slot.left, slot.right - shown.right),
        inPill: pill ? Math.min(shown.left - pill.left, pill.right - shown.right) : undefined,
      }
    })
    return { inner, slots }
  })
  await page.close()
  return seen
}

function assertFits(seen, at, { slotRoom, pillRoom }) {
  const labelled = seen.slots.filter(slot => slot.size !== undefined)
  for (const slot of labelled) {
    assert.ok(slot.inSlot >= slotRoom, `${at}: "${slot.name}" keeps ${slotRoom}px inside its slot (${slot.inSlot.toFixed(1)})`)
    if (slot.current && pillRoom !== undefined) {
      assert.ok(slot.inPill >= pillRoom, `${at}: "${slot.name}" keeps ${pillRoom}px inside the current tab's pill (${slot.inPill.toFixed(1)})`)
    }
  }
  assert.equal(new Set(labelled.map(slot => slot.size)).size, 1, `${at}: one size for every label (${labelled.map(slot => slot.size)})`)
  // The slots stay on the bar, side by side, each a finger's width.
  const total = seen.slots.reduce((sum, slot) => sum + slot.width, 0)
  assert.ok(total <= seen.inner + 0.5, `${at}: the slots fit the bar (${total.toFixed(1)} of ${seen.inner.toFixed(1)})`)
  seen.slots.forEach((slot, i) => {
    assert.ok(slot.width >= 44, `${at}: "${slot.name}" is at least 44px wide (${slot.width.toFixed(1)})`)
    if (i) assert.ok(slot.left >= seen.slots[i - 1].right - 0.5, `${at}: "${slot.name}" does not overlap the slot before it`)
  })
  assert.ok(seen.slots.some(slot => slot.current), `${at}: a tab is current`)
}

test('the current tab\'s long label keeps clear of its pill and slot on a 320 and a 360 phone, at full size', { skip }, async () => {
  for (const width of [320, 360, 390]) {
    const seen = await measure(width)
    const at = `${width}px`
    assertFits(seen, at, { slotRoom: 6, pillRoom: 8 })
    const labelled = seen.slots.filter(slot => slot.size !== undefined)
    assert.ok(labelled.every(slot => !slot.cut), `${at}: no label is cut (${labelled.filter(slot => slot.cut).map(slot => slot.name)})`)
    assert.ok(labelled[0].size >= 9.5, `${at}: the labels stay readable (${labelled[0].size}px)`)
  }
})

test('with a phone\'s larger text the labels shrink together and still keep clear', { skip }, async () => {
  for (const [width, scale] of [[320, 1.3], [360, 1.3], [360, 1.15], [412, 1.3]]) {
    const seen = await measure(width, `?scale=${scale}`)
    const at = `${width}px at ×${scale}`
    assertFits(seen, at, { slotRoom: 6, pillRoom: 8 })
    const labelled = seen.slots.filter(slot => slot.size !== undefined)
    assert.ok(labelled.every(slot => !slot.cut), `${at}: no label is cut`)
    assert.ok(labelled[0].size >= 9.5, `${at}: the labels stay readable (${labelled[0].size}px)`)
  }
})

test('labels too long for any size end in an ellipsis inside their padding, not past it', { skip }, async () => {
  const seen = await measure(320, '?words=long')
  assertFits(seen, '320px, long words', { slotRoom: 6, pillRoom: 8 })
  const labelled = seen.slots.filter(slot => slot.size !== undefined)
  assert.ok(labelled[0].size >= 9, `the labels stop shrinking at a readable size (${labelled[0].size}px)`)
})

test('labels that change after the bar is up (another language) fit again', { skip }, async () => {
  for (const width of [320, 390]) {
    const seen = await measure(width, '', '/maintenance', () => window.lengthen())
    const at = `${width}px, labels changed`
    assert.ok(seen.slots.some(slot => slot.name === 'Instandhaltung'), `${at}: the new labels show`)
    assert.ok(seen.slots.some(slot => slot.name === 'Weitere Seiten'), `${at}: More's new label shows`)
    assertFits(seen, at, { slotRoom: 6, pillRoom: 8 })
    // As if it had opened with them: the same slots, the same size, as much of each label shown.
    const fresh = await measure(width, '?words=long')
    const shape = ({ slots }) => slots.map(slot => `${slot.name} ${Math.round(slot.width)}px ${slot.size}px${slot.cut ? ' cut' : ''}`)
    assert.deepEqual(shape(seen), shape(fresh), `${at}: laid out as when it opens with these labels`)
  }
})

test('More\'s label changing alone fits again too', { skip }, async () => {
  const seen = await measure(320, '', '/maintenance', () => window.renameMore(), 'Weitere Seiten')
  assertFits(seen, '320px, More renamed', { slotRoom: 6, pillRoom: 8 })
  const fresh = await measure(320, '?more=long')
  const shape = ({ slots }) => slots.map(slot => `${slot.name} ${Math.round(slot.width)}px ${slot.size}px${slot.cut ? ' cut' : ''}`)
  assert.deepEqual(shape(seen), shape(fresh), '320px, More renamed: laid out as when it opens with that label')
})

test('with the centre "+" the labels keep clear too, and the "+" keeps its slot', { skip }, async () => {
  const seen = await measure(320, '?action=1')
  assertFits(seen, '320px with "+"', { slotRoom: 6, pillRoom: 8 })
  const plus = seen.slots.find(slot => slot.size === undefined)
  assert.ok(plus.width >= 48, `the "+" slot holds its 48px disc (${plus.width.toFixed(1)})`)
})

test('docked, every label keeps clear of its slot\'s edges', { skip }, async () => {
  for (const width of [320, 360]) {
    const seen = await measure(width, '?style=docked')
    assertFits(seen, `${width}px docked`, { slotRoom: 3 })
  }
})

test('tabs whose labels all fit their share keep equal slots', { skip }, async () => {
  const seen = await measure(412, '?style=docked', '/')
  const widths = seen.slots.map(slot => slot.width)
  assert.ok(Math.max(...widths) - Math.min(...widths) < 1, `equal slots (${widths.map(w => w.toFixed(1))})`)
})

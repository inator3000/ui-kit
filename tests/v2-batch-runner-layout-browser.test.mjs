import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2's BatchRunner (2.61.0) on a desktop is one toolbar row over its
// progress; on a phone its controls wrap inside the screen, nothing cut off
// or pushing the page sideways, the action field as wide as its line.
after(closeBrowser)

const measure = page => page.evaluate(() => {
  const box = el => el.getBoundingClientRect()
  const runner = document.querySelector('.ik-batch-runner')
  const frame = box(document.querySelector('#frame'))
  const controls = [...runner.querySelectorAll('button, [role="combobox"], [role="spinbutton"], .ik-chip, [role="progressbar"]')]
    .filter(el => box(el).width > 0)
  return {
    pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    outside: controls.filter(el => box(el).right > frame.right + 0.5 || box(el).left < frame.left - 0.5).map(el => el.textContent.trim() || el.getAttribute('aria-label')),
    toolbarRows: new Set([...runner.querySelector('.ik-batch-runner__toolbar').querySelectorAll('button, [role="combobox"], .ik-chip')]
      .filter(el => box(el).width > 0)
      .map(el => Math.round(box(el).top + box(el).height / 2))).size,
    // Room left at the end of the action field's line: none when it fills it.
    actionLineSlack: (() => {
      const row = runner.querySelector('.ik-batch-runner__execution')
      const action = box(runner.querySelector('.ik-batch-runner__action'))
      const sameLine = [...row.children].map(box).filter(b => b.width > 0 && b.top < action.bottom && b.bottom > action.top)
      return box(row).right - Math.max(...sameLine.map(b => b.right))
    })(),
    rowWidth: box(runner.querySelector('.ik-batch-runner__execution')).width,
    // The runner's content box: its width less its frame and inset.
    contentWidth: (() => { const st = getComputedStyle(runner); return runner.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) })(),
  }
})

test('it is a card of its own, as the root\'s runner was, its parts inside the inset', { skip }, async () => {
  const page = await openPage('../fixtures/v2-batch-runner-page.mjs', { viewport: { width: 1280, height: 800 } })
  const frame = await page.evaluate(() => {
    const runner = document.querySelector('.ik-batch-runner')
    const s = getComputedStyle(runner)
    const box = runner.getBoundingClientRect()
    const chip = runner.querySelector('.ik-chip').getBoundingClientRect()
    return { border: `${s.borderTopWidth} ${s.borderTopStyle}`, radius: s.borderTopLeftRadius, background: s.backgroundColor, left: chip.left - box.left, top: chip.top - box.top }
  })
  assert.equal(frame.border, '1px solid')
  assert.equal(frame.radius, '14px')
  assert.notEqual(frame.background, 'rgba(0, 0, 0, 0)', 'on the card surface')
  assert.ok(frame.left >= 16 && frame.top >= 12, `its parts inside the inset: ${frame.left}, ${frame.top}`)
  // A view that sets the card tokens sets the runner's frame too.
  const tinted = await page.evaluate(() => {
    const s = getComputedStyle(document.querySelector('#tinted .ik-batch-runner'))
    return [s.backgroundColor, s.borderTopLeftRadius, s.borderTopColor]
  })
  assert.deepEqual(tinted, ['rgb(40, 20, 60)', '6px', 'rgb(200, 0, 0)'])
})

test('on a desktop the toolbar is one row', { skip }, async () => {
  const page = await openPage('../fixtures/v2-batch-runner-page.mjs', { viewport: { width: 1280, height: 800 } })
  const m = await measure(page)
  assert.equal(m.pageOverflow, 0)
  assert.deepEqual(m.outside, [])
  assert.ok(m.toolbarRows <= 2, `one row of controls (centres within a pixel): ${m.toolbarRows}`)
})

for (const width of [390, 360]) {
  test(`on a ${width}px phone everything stays inside the screen`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-batch-runner-page.mjs', { viewport: { width, height: 800 }, hasTouch: true, isMobile: true })
    const m = await measure(page)
    assert.equal(m.pageOverflow, 0, 'no sideways scroll')
    assert.deepEqual(m.outside, [], 'no control past the frame')
    assert.ok(m.rowWidth >= m.contentWidth - 1, `the controls take the card's whole width: ${m.rowWidth} of ${m.contentWidth}`)
    assert.ok(m.actionLineSlack < 1, `the action field fills its line: ${m.actionLineSlack}px left`)
  })
}

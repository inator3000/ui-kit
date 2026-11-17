import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// In a SettingsGroup a device's notifications row (PushNotificationsRow) is
// one of the rows: its name on the rows' text inset, no surface or frame of
// its own. An InlineNotice among the rows stands on that same inset, inside
// the frame's sides as the rows' text is, rather than from edge to edge.
after(closeBrowser)

const measure = page => page.evaluate(() => {
  const box = selector => document.querySelector(selector).getBoundingClientRect()
  const frame = box('.ik-settings-group__frame')
  const label = id => Math.round(box(`#${id} .ik-settings-row__label`).left)
  const surface = el => {
    const s = getComputedStyle(el)
    return { background: s.backgroundColor, border: s.borderTopWidth }
  }
  const push = document.querySelector('#row-push')
  return {
    labels: ['row-plain', 'row-push', 'row-switch', 'row-select'].map(label),
    pushSurfaces: [push, ...push.querySelectorAll('*:not(.ik-toggle, .ik-button, .ik-button *)')].map(surface)
      .filter(s => s.background !== 'rgba(0, 0, 0, 0)' || s.border !== '0px'),
    switchRight: Math.round(box('#row-push .ik-toggle').right),
    otherSwitchRight: Math.round(box('#row-switch .ik-toggle').right),
    notice: { left: Math.round(box('#notice').left), right: Math.round(box('#notice').right) },
    controlRight: Math.round(box('#row-select .ik-control').right),
    frame: { left: Math.round(frame.left), right: Math.round(frame.right) },
  }
})

for (const [width, height] of [[1280, 800], [390, 844]]) {
  test(`at ${width}px the device's notifications row and a notice line up with the group's rows`, { skip }, async () => {
    const page = await openPage('../fixtures/settings-group-switches-page.mjs', { viewport: { width, height } })
    await page.waitForSelector('#row-push .ik-toggle')
    const m = await measure(page)
    await page.close()
    assert.equal(new Set(m.labels).size, 1, `row names start together: ${m.labels}`)
    assert.deepEqual(m.pushSurfaces, [], 'the row has no surface or frame of its own')
    assert.equal(m.switchRight, m.otherSwitchRight, 'its switch ends where the other row\'s does')
    assert.equal(m.notice.left, m.labels[0], 'the notice starts on the rows\' text inset')
    assert.equal(m.notice.right, m.controlRight, 'the notice ends where the rows\' controls do')
    assert.ok(m.notice.left > m.frame.left && m.notice.right < m.frame.right, `inside the frame: ${JSON.stringify(m)}`)
  })
}

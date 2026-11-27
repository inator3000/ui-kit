import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The chip that says how a session signed in sits by the device's name and
// never takes the row from it: a single sign-on provider with a long name is
// cut short with an ellipsis, and the device's name and the row's Sign out
// stay whole, on a computer and on a phone.
after(closeBrowser)

const measure = page => page.evaluate(() => {
  const row = [...document.querySelectorAll('.ik-settings-sessions .ik-settings-row')]
    .find(one => one.textContent.includes('Firefox on Linux'))
  const box = element => element.getBoundingClientRect()
  const chip = row.querySelector('.ik-settings-sessions__method')
  const chipText = chip.querySelector('.ik-chip__label')
  const name = row.querySelector('.ik-settings-sessions__label')
  const signOut = [...row.querySelectorAll('button')].find(one => one.textContent.trim() === 'Sign out')
  return {
    chipCut: chipText.scrollWidth > chipText.clientWidth + 1,
    chipWidth: box(chip).width,
    rowWidth: box(row).width,
    nameCut: name.scrollWidth > name.clientWidth + 1,
    signOutInside: box(signOut).right <= box(row).right + 0.5 && box(signOut).width > 40,
    overlap: box(chip).right > box(signOut).left && box(chip).bottom > box(signOut).top && box(chip).top < box(signOut).bottom,
  }
})

for (const width of [1280, 390]) {
  test(`at ${width}px a long provider name is cut short; the device's name and Sign out stay whole`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-settings-sessions-page.mjs', { viewport: { width, height: 800 } })
    await page.waitForSelector('.ik-settings-sessions__method')
    const seen = await measure(page)
    await page.close()

    assert.equal(seen.chipCut, true, JSON.stringify(seen))
    assert.ok(seen.chipWidth < seen.rowWidth / 2, JSON.stringify(seen))
    assert.equal(seen.nameCut, false, JSON.stringify(seen))
    assert.equal(seen.signOutInside, true, JSON.stringify(seen))
    assert.equal(seen.overlap, false, JSON.stringify(seen))
  })
}

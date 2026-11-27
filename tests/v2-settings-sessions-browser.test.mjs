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

// Every session row has the same shape at every width, whatever its text:
// the device's name on one line (cut with an ellipsis), then its chips on a
// line of their own ("This device" first, then how it signed in), then
// "address · last active" on one line, then "Signed in <date>" on its own
// line; Sign out in a column at the row's end, centred, never under the text
// or over it. "Sign out all other sessions" stays whole at the head's end.
const shape = page => page.evaluate(() => {
  const box = element => element.getBoundingClientRect()
  // The innermost element in the row whose text has every one of `parts`.
  const innermost = (row, parts) => [...row.querySelectorAll('*')]
    .filter(one => parts.every(part => one.textContent.includes(part)))
    .filter((one, _, all) => !all.some(other => other !== one && one.contains(other)))[0]
  const lineHeight = element => parseFloat(getComputedStyle(element).lineHeight)
  const rows = [...document.querySelectorAll('.ik-settings-sessions .ik-settings-row')]
  const read = row => {
    const main = row.querySelector('.ik-row__main')
    const top = box(main).top
    const name = row.querySelector('.ik-settings-sessions__label')
    const chips = [...row.querySelectorAll('.ik-chip')]
    // The fixture's addresses.
    const ip = ['203.0.113.7', '198.51.100.4', '198.51.100.9', '2001:db8:85a3:4d2f:1a2b:8a2e:370:7334'].find(one => row.textContent.includes(one))
    const seen = innermost(row, [ip, 'Active'].filter(Boolean))
    const since = innermost(row, ['Signed in'])
    const signOut = [...row.querySelectorAll('button')].find(one => one.textContent.trim() === 'Sign out')
    const lines = { name, seen, since }
    return {
      text: name.textContent.trim(),
      offsets: {
        name: box(name).top - top,
        chips: chips.length ? Math.min(...chips.map(chip => box(chip).top)) - top : null,
        seen: box(seen).top - top,
        since: box(since).top - top,
      },
      // Each of them one line high.
      oneLine: Object.fromEntries(Object.entries(lines).map(([key, element]) => [key, box(element).height <= lineHeight(element) + 1])),
      chipsOneLine: chips.every(chip => Math.abs(box(chip).top - box(chips[0]).top) <= 1),
      // "This device" is never the chip that gives way.
      thisWhole: chips.filter(chip => chip.textContent.trim() === 'This device').map(chip => chip.querySelector('.ik-chip__label') ?? chip).every(label => label.scrollWidth <= label.clientWidth + 1),
      chipOrder: chips.map(chip => [box(chip).left, chip.textContent.trim()]).sort((a, b) => a[0] - b[0]).map(([, label]) => label),
      nameCut: name.scrollWidth > name.clientWidth + 1,
      signOutLeft: box(signOut).left,
      signOutWhole: signOut.scrollWidth <= signOut.clientWidth + 1 && box(signOut).height < 40,
      signOutCentred: Math.abs((box(signOut).top + box(signOut).bottom) / 2 - (box(main).top + box(main).bottom) / 2) <= 1,
      textClear: [name, seen, since, ...chips].every(element => box(element).right <= box(signOut).left + 0.5),
    }
  }
  const head = document.querySelector('.ik-settings-sessions .ik-settings-group__head')
  const title = head.querySelector('.ik-settings-group__title')
  const all = [...head.querySelectorAll('button')].find(one => one.textContent.includes('Sign out all other sessions'))
  return {
    rows: rows.map(read),
    head: {
      titleCut: title.scrollWidth > title.clientWidth + 1,
      buttonWhole: all.scrollWidth <= all.clientWidth + 1 && box(all).height < 40,
      buttonAtEnd: Math.abs(box(all).right - box(head).right) <= 1,
      buttonClear: box(all).left >= box(title).right || box(all).top >= box(title).bottom,
    },
  }
})

// 320px: the narrowest phone, where the head no longer fits on one line.
for (const width of [320, 360, 390, 768, 1280]) {
  test(`at ${width}px every session row has the same shape, Sign out apart from its text`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-settings-sessions-page.mjs', { viewport: { width, height: 1000 } })
    await page.waitForSelector('.ik-settings-sessions .ik-settings-row')
    const seen = await shape(page)
    await page.close()
    const say = JSON.stringify(seen)

    const withChips = seen.rows.filter(row => row.offsets.chips !== null)
    assert.equal(withChips.length, 4, say)
    for (const row of withChips) {
      for (const line of ['name', 'chips', 'seen', 'since']) {
        assert.ok(Math.abs(row.offsets[line] - withChips[0].offsets[line]) <= 1, `${row.text} ${line}: ${say}`)
      }
      assert.ok(row.offsets.name < row.offsets.chips && row.offsets.chips < row.offsets.seen && row.offsets.seen < row.offsets.since, `${row.text}: ${say}`)
      assert.equal(row.chipsOneLine, true, `${row.text}: ${say}`)
      assert.equal(row.thisWhole, true, `${row.text}: ${say}`)
    }
    // A session without chips leaves their line out, the rest in the same order.
    const bare = seen.rows.find(row => row.text === 'Unknown device')
    assert.ok(bare.offsets.name < bare.offsets.seen && bare.offsets.seen < bare.offsets.since, say)
    assert.ok(Math.abs(bare.offsets.since - bare.offsets.seen - (withChips[0].offsets.since - withChips[0].offsets.seen)) <= 1, say)

    for (const row of seen.rows) {
      assert.deepEqual(row.oneLine, { name: true, seen: true, since: true }, `${row.text}: ${say}`)
      assert.equal(row.signOutWhole, true, `${row.text}: ${say}`)
      assert.equal(row.signOutCentred, true, `${row.text}: ${say}`)
      assert.equal(row.textClear, true, `${row.text}: ${say}`)
      assert.ok(Math.abs(row.signOutLeft - seen.rows[0].signOutLeft) <= 1, `${row.text}: ${say}`)
    }
    assert.deepEqual(seen.rows[0].chipOrder.slice(0, 1), ['This device'], say)
    assert.equal(seen.rows[0].chipOrder.length, 2, say)
    if (width <= 390) assert.equal(seen.rows.find(row => row.text.startsWith('Samsung')).nameCut, true, say)

    assert.deepEqual(seen.head, { titleCut: false, buttonWhole: true, buttonAtEnd: true, buttonClear: true }, say)
  })
}

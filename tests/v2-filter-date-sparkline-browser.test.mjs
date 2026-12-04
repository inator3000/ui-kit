import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// v2's FilterDateRange and Sparkline (2.58.0), for applications leaving the
// root entry. FilterDateRange keeps the root's model (the local midnight of
// each day in milliseconds, or null), so swapping the import changes no page
// code: its two v2 DateInputs under one caption, the start never after the
// end. Sparkline: the root's line, area and end dot as plain SVG, an image
// only when named.
after(closeBrowser)

// Away from UTC, so a local midnight is not the UTC one.
const open = () => openPage('../fixtures/v2-filter-date-sparkline-page.mjs', { timezoneId: 'America/New_York' })

test('FilterDateRange is one captioned group of two named date fields', { skip }, async () => {
  const page = await open()
  const group = page.locator('#empty fieldset')
  assert.equal(await group.locator('legend').textContent(), 'Created')
  assert.equal(await page.getByRole('group', { name: 'Created' }).count(), 1)
  assert.equal(await page.getByLabel('Created from', { exact: true }).getAttribute('type'), 'date')
  assert.equal(await page.getByLabel('Created to', { exact: true }).getAttribute('type'), 'date')
  // The defaults name the fields as the root's did.
  assert.equal(await page.locator('#preset').getByLabel('Start date', { exact: true }).count(), 1)
  assert.equal(await page.locator('#preset').getByLabel('End date', { exact: true }).count(), 1)
})

test('a picked day is its local midnight in milliseconds, and each end bounds the other', { skip }, async () => {
  const page = await open()
  const from = page.getByLabel('Created from', { exact: true })
  const to = page.getByLabel('Created to', { exact: true })
  await from.fill('2026-12-01')
  await to.fill('2026-12-09')
  const r = await page.evaluate(() => ({
    range: { ...window.range },
    want: { start: new Date(2026, 11, 1).getTime(), end: new Date(2026, 11, 9).getTime() },
  }))
  assert.deepEqual(r.range, r.want)
  assert.equal(await to.getAttribute('min'), '2026-12-01', 'the end cannot be before the start')
  assert.equal(await from.getAttribute('max'), '2026-12-09', 'the start cannot be after the end')
})

test('a day typed past the other end is not taken: the range never turns inside out', { skip }, async () => {
  const page = await open()
  const from = page.getByLabel('Created from', { exact: true })
  const to = page.getByLabel('Created to', { exact: true })
  await from.fill('2026-12-01')
  await to.fill('2026-12-09')
  const day = (y, m, d) => page.evaluate(([y, m, d]) => new Date(y, m, d).getTime(), [y, m, d])
  const range = () => page.evaluate(() => ({ ...window.range }))
  const keyOf = time => page.evaluate((time) => {
    const d = new Date(time)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }, time)
  // Typed, not filled: digit by digit as a person does it (en-US: mm dd
  // yyyy), the range read after every key.
  const typeInto = async (field, digits) => {
    await field.focus()
    const seen = []
    for (const key of digits) {
      await page.keyboard.type(key)
      seen.push(await range())
    }
    return seen
  }
  // An unfinished day is no day (null); a range with one end open is not inside out.
  const inOrder = r => r.start === null || r.end === null || r.start <= r.end
  for (const r of await typeInto(from, '12202026')) assert.ok(inOrder(r), `start after end: ${JSON.stringify(r)}`)
  assert.equal((await range()).end, await day(2026, 11, 9), 'the end stays')
  await page.locator('body').click({ position: { x: 5, y: 700 } })
  assert.equal(await from.inputValue(), await keyOf((await range()).start), 'once focus leaves, the field shows the start taken, not Dec 20')
  for (const r of await typeInto(to, '11012026')) assert.ok(inOrder(r), `end before start: ${JSON.stringify(r)}`)
  await page.locator('body').click({ position: { x: 5, y: 700 } })
  const endNow = (await range()).end
  assert.equal(await to.inputValue(), endNow === null ? '' : await keyOf(endNow), 'the end field shows the end taken, not Nov 1')
  // A day in range is typed through: the year passes 0002 … 0202 on the way,
  // and the filter jumps to none of those.
  const ends = (await typeInto(to, '12152026')).map(r => r.end)
  assert.ok(ends.every(end => end === null || end >= Date.UTC(1000, 0, 1)), 'no year still being typed reaches the filter')
  assert.equal(ends.at(-1), await day(2026, 11, 15))
})

test('days already set show in their fields, and clearing one sets it to null', { skip }, async () => {
  const page = await open()
  const preset = page.locator('#preset')
  assert.equal(await preset.getByLabel('Start date', { exact: true }).inputValue(), '2026-11-03')
  assert.equal(await preset.getByLabel('End date', { exact: true }).inputValue(), '2026-11-20')
  await preset.getByRole('button', { name: 'Clear the date' }).first().click()
  assert.equal(await page.evaluate(() => window.preset.start), null)
  const ends = await page.evaluate(() => [window.preset.end, new Date(2026, 10, 20).getTime()])
  assert.equal(ends[0], ends[1], 'the other day stays')
})

const sparkline = (page, id) => page.evaluate((id) => {
  const svg = document.querySelector(`#${id} svg`)
  const line = svg.querySelector('path[fill="none"]')
  const area = [...svg.querySelectorAll('path')].find(path => path !== line)
  const dot = svg.querySelector('circle')
  const box = svg.getBoundingClientRect()
  return {
    role: svg.getAttribute('role'),
    name: svg.getAttribute('aria-label'),
    hidden: svg.getAttribute('aria-hidden'),
    width: box.width,
    height: box.height,
    line: line?.getAttribute('d') ?? null,
    lineColor: line ? getComputedStyle(line).stroke : null,
    area: area?.getAttribute('d') ?? null,
    dot: dot ? [Number(dot.getAttribute('cx')), Number(dot.getAttribute('cy'))] : null,
  }
}, id)

test('a named Sparkline is an image of its values: a line, the area under it, a dot on the last', { skip }, async () => {
  const page = await open()
  const s = await sparkline(page, 'spark-named')
  assert.equal(s.role, 'img')
  assert.equal(s.name, 'Logins this week')
  assert.equal(s.width, 200, 'as wide as its box')
  assert.equal(s.height, 40)
  assert.equal(s.line.match(/[ML]/g).length, 4, 'one point per value')
  assert.ok(s.area.endsWith('Z'), 'the area closes along the bottom')
  assert.equal(s.lineColor, 'rgb(0, 128, 255)', 'drawn in the text colour')
  const ys = s.line.split(/[ML]/).filter(Boolean).map(point => Number(point.split(',')[1]))
  assert.ok(ys[3] < ys[1] && ys[1] < ys[2] && ys[2] < ys[0], 'higher values are higher up: 5 above 3 above 2 above 1')
  const last = s.line.split(/[ML]/).filter(Boolean).at(-1).trim().split(',').map(Number)
  assert.ok(Math.abs(s.dot[0] - last[0]) < 0.01 && Math.abs(s.dot[1] - last[1]) < 0.01, 'the dot is on the last value')
})

test('an unnamed Sparkline is decorative and skips values that are not numbers', { skip }, async () => {
  const page = await open()
  const plain = await sparkline(page, 'spark-plain')
  assert.equal(plain.role, null)
  assert.equal(plain.hidden, 'true')
  assert.equal(plain.line.match(/[ML]/g).length, 3)
  const one = await sparkline(page, 'spark-one')
  const [, y1, , y2] = one.line.match(/-?[\d.]+/g).map(Number)
  assert.equal(y1, y2, 'a single value is a level line')
  const none = await sparkline(page, 'spark-none')
  assert.deepEqual([none.line, none.area, none.dot], [null, null, null], 'no values, nothing drawn')
})

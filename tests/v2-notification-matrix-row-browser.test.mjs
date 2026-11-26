import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Following a row of Settings → Notifications' events table to its boxes:
// the row under the pointer is lit across its whole width, its App · Push ·
// ntfy cells included, in the kit's list-row hover fill with rounded
// corners; so is the row whose box the keyboard is on, and the head row
// with the All boxes. A finger leaves no row lit; the keyboard's row still is.
after(closeBrowser)

const entry = '../fixtures/v2-notification-matrix-page.mjs'
const desktop = { viewport: { width: 900, height: 720 } }
const phone = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }

// Points of the row named `name` clear of its words and boxes, in CSS px:
// in its padding at its start, middle and end, and in each box's cell
// beside the box (off its 16px square); and the very corner of the lit
// area, which is rounded and so stays the card's.
const points = (page, name) => page.evaluate((name) => {
  const row = document.querySelector(`[role="group"][aria-label="${name}"]`).closest('.ik-row')
  const r = row.getBoundingClientRect()
  // How far a row's lit area stays in from its sides inside a card.
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;width:var(--ik-row-underlay-inset)'
  row.append(probe)
  const inset = probe.getBoundingClientRect().width
  probe.remove()
  const cells = [...row.querySelectorAll('input[type="checkbox"]')].map((input) => {
    const cell = input.closest('.ik-notification-prefs__column').getBoundingClientRect()
    const box = input.closest('label').querySelector('.ik-check__box').getBoundingClientRect()
    return { where: `cell of ${input.getAttribute('aria-label')}`, x: cell.left + 3, y: box.top + box.height / 2 }
  })
  const label = row.querySelector('.ik-settings-row__label').getBoundingClientRect()
  return {
    name,
    label: { x: label.left + 4, y: label.top + label.height / 2 },
    lit: [
      { where: 'row start', x: r.left + inset + 8, y: r.top + 3 },
      { where: 'row middle', x: (r.left + r.right) / 2, y: r.top + 3 },
      { where: 'row end', x: r.right - inset - 8, y: r.bottom - 3 },
      ...cells,
    ],
    corner: { where: 'corner', x: r.left + inset + .5, y: r.top + .5 },
  }
}, name)

// The page's colours at `spots`, read from a screenshot.
async function colours(page, spots) {
  // Once the fill's fade (the row's transition) has run.
  await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {})))
  })
  const dpr = await page.evaluate(() => devicePixelRatio)
  const png = (await page.screenshot()).toString('base64')
  return page.evaluate(async ({ png, dpr, spots }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    return spots.map(({ x, y }) => [...context.getImageData(Math.floor(x * dpr), Math.floor(y * dpr), 1, 1).data.subarray(0, 3)].join())
  }, { png, dpr, spots })
}

const spotsOf = row => [...row.lit, row.corner]

async function open(options) {
  const page = await openPage(entry, options)
  await page.waitForSelector('input[aria-label="All events via ntfy"]')
  await page.evaluate(() => document.fonts.ready)
  return page
}

// The rows named `names`, their colours before and after `act`.
async function watch(page, names, act) {
  const rows = []
  for (const name of names) rows.push(await points(page, name))
  const before = await colours(page, rows.flatMap(spotsOf))
  await act(rows)
  const after = await colours(page, rows.flatMap(spotsOf))
  let at = 0
  return rows.map((row) => {
    const n = spotsOf(row).length
    const seen = { ...row, before: before.slice(at, at + n), after: after.slice(at, at + n) }
    at += n
    return seen
  })
}

function assertLit(row) {
  for (const [index, spot] of row.lit.entries()) {
    assert.notEqual(row.after[index], row.before[index], `${row.name}: lit at ${spot.where}`)
  }
  assert.equal(new Set(row.after.slice(0, row.lit.length)).size, 1, `${row.name}: one fill across the row: ${row.after.join(' | ')}`)
  assert.equal(row.after.at(-1), row.before.at(-1), `${row.name}: its corner is rounded, like a list row's`)
}

function assertUnlit(row) {
  for (const [index, spot] of row.lit.entries()) {
    assert.equal(row.after[index], row.before[index], `${row.name}: not lit at ${spot.where}`)
  }
}

// The colour the kit's list-row hover (`--ik-row-hover`) gives the card,
// painted in the padding of the row named `name`.
async function kitHover(page, name) {
  const spot = await page.evaluate((name) => {
    const row = document.querySelector(`[role="group"][aria-label="${name}"]`).closest('.ik-row')
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;z-index:-1;left:calc(var(--ik-row-underlay-inset) + 6px);top:1px;width:10px;height:4px;background:var(--ik-row-hover);pointer-events:none'
    row.append(probe)
    const r = probe.getBoundingClientRect()
    return { x: r.left + 5, y: r.top + 2 }
  }, name)
  const [colour] = await colours(page, [spot])
  return colour
}

test('on a desktop the row under the pointer is lit across its width, box cells included, in the list rows\' hover fill', { skip }, async () => {
  const page = await open(desktop)
  const [hovered, beside] = await watch(page, ['Maintenance overdue', 'Maintenance due'], ([row]) => page.mouse.move(row.label.x, row.label.y))
  assertLit(hovered)
  assertUnlit(beside)
  assert.equal(hovered.after[0], await kitHover(page, 'Daily maintenance digest'), 'the fill of a kit list row under the pointer')
  await page.close()
})

test('on a desktop the head row with the All boxes is lit too, from a box\'s cell', { skip }, async () => {
  const page = await open(desktop)
  const [head, first] = await watch(page, ['All events', 'Maintenance due'], async ([row]) => {
    const cell = row.lit.find(spot => spot.where === 'cell of All events via Push')
    await page.mouse.move(cell.x, cell.y)
  })
  assertLit(head)
  assertUnlit(first)
  await page.close()
})

async function tabTo(page, name) {
  for (let tab = 0; tab < 40; tab++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(name => document.activeElement?.getAttribute('aria-label') === name, name)) return
  }
  assert.fail(`Tab never reached ${name}`)
}

test('the row whose box holds the keyboard\'s focus is lit, the pointer away', { skip }, async () => {
  const page = await open(desktop)
  await page.mouse.move(2, 2)
  const [keyed, other] = await watch(page, ['Daily maintenance digest', 'Maintenance overdue'], () => tabTo(page, 'Daily maintenance digest via Push'))
  assertLit(keyed)
  assertUnlit(other)
  await page.close()
})

test('on a touch screen a tapped row is not left lit; the keyboard\'s row still is', { skip }, async () => {
  const page = await open(phone)
  assert.equal(await page.evaluate(() => matchMedia('(hover: hover)').matches), false, 'a touch screen does not hover')
  const [tapped] = await watch(page, ['Maintenance due'], ([row]) => page.touchscreen.tap(row.label.x, row.label.y))
  assertUnlit(tapped)
  const [keyed] = await watch(page, ['Maintenance overdue'], () => tabTo(page, 'Maintenance overdue via App'))
  assertLit(keyed)
  await page.close()
})

test('a box clicked with the mouse does not keep its row lit once the pointer leaves, a Shift after it included', { skip }, async () => {
  const page = await open(desktop)
  // As `installInputModality` keeps it after a pointer press.
  await page.evaluate(() => { document.documentElement.dataset.inatorModality = 'pointer' })
  const [clicked] = await watch(page, ['Maintenance overdue'], async ([row]) => {
    const cell = row.lit.find(spot => spot.where === 'cell of Maintenance overdue via ntfy')
    await page.mouse.click(cell.x, cell.y)
    await page.waitForFunction(() => document.querySelector('input[aria-label="Maintenance overdue via ntfy"]').checked)
    await page.mouse.move(2, 2)
    await page.keyboard.press('Shift')
  })
  assertUnlit(clicked)
  await page.close()
})

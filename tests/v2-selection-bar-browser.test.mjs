import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage, openPage } from './support/browser.mjs'
import { contrast } from './support/contrast.mjs'

// The multiselect bar is a surface of its own, not part of the page
// (Misaka 17/19): raised, framed, shadowed, inset from its column and
// narrower than the card under it; fixed 16px above the window's bottom
// however short the list (it does not ride up to the last row) or long
// (it stays there while the page scrolls, and leaves room for the last
// rows); on a phone 8px from the screen's edges. It says the count and
// "N loaded of M", and Select all / Clear and Done answer.
after(closeBrowser)

const SIX_ACTIONS = ['Add to list', 'Add class', 'Move', 'Status', 'Export', '!Delete']

const boxes = page => page.evaluate(() => {
  const r = el => el.getBoundingClientRect().toJSON()
  const bar = document.querySelector('.ik-selection-bar')
  const s = getComputedStyle(bar)
  return { bar: r(bar), card: r(document.querySelector('#card')), column: r(document.querySelector('#column')), view: { w: document.documentElement.clientWidth, h: window.innerHeight }, shadow: s.boxShadow, radius: s.borderTopLeftRadius, position: s.position, background: s.backgroundColor, page: getComputedStyle(document.body).backgroundColor }
})

test('on a desktop the bar is its own surface at the window bottom, inset in its column, with a short list', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.waitForTimeout(300)
  const b = await boxes(page)
  assert.equal(b.position, 'fixed')
  assert.ok(Math.abs(b.view.h - (b.bar.y + b.bar.height) - 16) <= 1, `16px above the bottom, not under the 2 rows: ${b.bar.y + b.bar.height}`)
  assert.ok(b.bar.y > b.card.y + b.card.height + 200, 'far below the short list')
  assert.notEqual(b.shadow, 'none', 'a shadow sets it apart')
  assert.equal(b.radius, '14px')
  assert.ok(b.bar.x >= b.column.x + 24 - 1 && b.bar.x + b.bar.width <= b.column.x + b.column.width - 24 + 1, 'inset from the column, the sidebar left alone')
  assert.ok(b.bar.width < b.card.width - 40, `narrower than the card: ${b.bar.width} vs ${b.card.width}`)
  assert.ok(Math.abs((b.bar.x + b.bar.width / 2) - (b.column.x + b.column.width / 2)) <= 1, 'centred in the column')
  // A column narrower than all it holds: at most 24px in from each edge of
  // the column's content (the card spans it), still centred.
  await page.evaluate(six => { window.state.actions = six }, SIX_ACTIONS)
  await page.setViewportSize({ width: 1000, height: 800 })
  await page.waitForTimeout(200)
  const n = await boxes(page)
  assert.ok(Math.abs(n.bar.x - (n.card.x + 24)) <= 1 && Math.abs(n.card.x + n.card.width - 24 - (n.bar.x + n.bar.width)) <= 1, `24px in from a narrow column: ${n.bar.x - n.card.x}`)
  await page.close()
})

test('a long list scrolls under it; it stays at the bottom and the last row can scroll out from under it', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => { window.state.rows = 60 })
  await page.waitForTimeout(200)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(200)
  const b = await boxes(page)
  assert.ok(Math.abs(b.view.h - (b.bar.y + b.bar.height) - 16) <= 1, 'still 16px above the bottom')
  const last = await page.evaluate(() => [...document.querySelectorAll('.row')].at(-1).getBoundingClientRect().bottom)
  assert.ok(last <= b.bar.y, `the last row clears the bar: ${last} <= ${b.bar.y}`)
  await page.close()
})

test('on a phone it keeps 8px from the screen edges and the window bottom', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.evaluate(() => { document.querySelector('#sidebar').style.display = 'none' })
  await page.waitForTimeout(300)
  const b = await boxes(page)
  assert.ok(Math.abs(b.bar.x - 8) <= 1 && Math.abs(b.view.w - (b.bar.x + b.bar.width) - 8) <= 1, `8px margins: ${b.bar.x}, ${b.bar.width}`)
  assert.ok(Math.abs(b.view.h - (b.bar.y + b.bar.height) - 16) <= 1)
  const actions = await page.$$eval('.ik-selection-bar__actions > .ik-button', els => els.map(el => el.getBoundingClientRect().width))
  assert.equal(Math.round(actions[0]), Math.round(actions[1]), 'the actions in equal columns')
  await page.close()
})

test('on a phone the floating PageAction steps aside while the bar stands, and comes back after', { skip }, async () => {
  // Both are fixed to the bottom edge; the bar would cover the button and
  // leave its lower edge tappable under it (Rei #253).
  const page = await openPage('../fixtures/v2-selection-bar-shell-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  const fab = () => page.locator('.ik-page-action--floating').count()
  // The shell's 96px of room for the button goes with it; the bar keeps its own.
  const fabRoom = () => page.locator('main.ik-page.ik-page--floating-action').count()
  await page.waitForSelector('.ik-page-action--floating')
  assert.equal(await fabRoom(), 1, 'the shell keeps room for the floating button')
  await page.evaluate(() => { window.state.selecting = true })
  await page.waitForSelector('.ik-selection-bar')
  assert.equal(await fab(), 0, 'the floating button is gone while selecting')
  assert.equal(await fabRoom(), 0, 'no room is kept for a button that is gone')
  await page.evaluate(() => { window.state.selecting = false })
  await page.waitForSelector('.ik-page-action--floating')
  assert.equal(await page.locator('.ik-selection-bar').count(), 0)
  assert.equal(await fabRoom(), 1, 'the room comes back with the button')
  await page.close()
})

test('on a desktop the PageAction stays in its header while the bar stands', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-shell-page.mjs', { viewport: { width: 1280, height: 800 } })
  await page.evaluate(() => { window.state.selecting = true })
  await page.waitForSelector('.ik-selection-bar')
  assert.equal(await page.locator('.ik-page-action:not(.ik-page-action--floating)').count(), 1)
  await page.close()
})

test('it says the count and what all reaches, and its buttons answer', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs')
  await page.evaluate(() => { Object.assign(window.state, { count: 8, loadedOf: '8 loaded of 214' }) })
  await page.waitForTimeout(100)
  const bar = page.locator('[role="toolbar"][aria-label="Selected things"]')
  assert.equal(await bar.locator('.ik-selection-bar__count strong').textContent(), '8 selected')
  assert.equal(await bar.locator('.ik-selection-bar__scope').textContent(), '8 loaded of 214')
  await bar.getByRole('button', { name: 'Select all loaded' }).click()
  await page.evaluate(() => { window.state.all = true })
  await bar.getByRole('button', { name: 'Clear' }).click()
  await bar.getByRole('button', { name: 'Done' }).click()
  assert.deepEqual(await page.evaluate(() => [window.state.picks, window.state.done]), [[true, false], 1])
  await page.close()
})

// "Select all 214" for the whole search, not "Select all loaded" and an
// "8 loaded of 214" line: how many is said on the button (`allCount`), and
// nothing moves as it grows while pages load or when it turns to Clear.
test('a paged search: Select all names how many the whole search finds, with no loaded line, and keeps its room', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await showSix(page)
  await page.evaluate(() => { Object.assign(window.state, { count: 8, allCount: 214 }) })
  await page.waitForTimeout(100)
  const bar = page.locator('[role="toolbar"][aria-label="Selected things"]')
  assert.equal(await bar.locator('.ik-selection-bar__scope').count(), 0, 'no loaded line')
  assert.equal(await bar.textContent().then(text => /loaded/i.test(text)), false, 'no "loaded" anywhere')
  const before = await layout(page)
  await bar.getByRole('button', { name: 'Select all 214', exact: true }).click()
  assert.deepEqual(await page.evaluate(() => window.state.picks), [true])
  await page.evaluate(() => { Object.assign(window.state, { all: true, count: 214, allCount: 2140 }) })
  await page.waitForTimeout(100)
  const after = await layout(page)
  assert.equal(after.buttons[0].name, 'Clear')
  assert.ok(Math.abs(before.bar.width - after.bar.width) <= 0.5, `the bar keeps its width: ${before.bar.width} → ${after.bar.width}`)
  await page.close()
})

// Variant B (Misaka, topic 1144): on a desktop one row as wide as what it
// holds; the actions borderless, a destructive one red at rest after a
// rule; ✕ for Done; nothing moves while rows are picked; on a phone the
// icon-over-word grid with room between the words; a focus ring that can
// be seen on the bar.
const layout = page => page.evaluate(() => {
  const r = el => el.getBoundingClientRect().toJSON()
  const bar = document.querySelector('.ik-selection-bar')
  return {
    bar: r(bar),
    count: r(bar.querySelector('.ik-selection-bar__count')),
    buttons: [...bar.querySelectorAll('.ik-button')].map(b => ({ name: b.getAttribute('aria-label') || b.innerText.trim(), ...r(b) })),
  }
})

const showSix = async (page) => {
  await page.evaluate(six => { Object.assign(window.state, { actions: six, count: 1 }) }, SIX_ACTIONS)
  await page.waitForTimeout(200)
}

test('on a desktop it is one row, as wide as what it holds: count, Select all, the actions, Delete, ✕', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await showSix(page)
  const l = await layout(page)
  assert.deepEqual(l.buttons.map(b => b.name), ['Select all', 'Add to list', 'Add class', 'Move', 'Status', 'Export', 'Delete', 'Done'])
  assert.ok(l.bar.height < 50, `one row: ${l.bar.height}px tall`)
  const middle = b => b.y + b.height / 2
  for (const b of l.buttons) assert.ok(Math.abs(middle(b) - middle(l.buttons[0])) <= 1, `${b.name} on the one row`)
  for (let i = 1; i < l.buttons.length; i++) assert.ok(l.buttons[i].x >= l.buttons[i - 1].x + l.buttons[i - 1].width, `${l.buttons[i].name} after ${l.buttons[i - 1].name}`)
  assert.ok(l.count.x + l.count.width <= l.buttons[0].x, 'the count first')
  const column = await page.evaluate(() => document.querySelector('#column').getBoundingClientRect().toJSON())
  assert.ok(l.bar.width < column.width - 48 - 100, `as wide as what it holds, not the column: ${l.bar.width}`)
  const last = l.buttons.at(-1)
  assert.ok(l.bar.x + l.bar.width - (last.x + last.width) <= 8, '✕ at the end')
  // ✕ is an icon: no word, as wide as tall, named Done; it leaves selection.
  assert.equal(await page.locator('.ik-selection-bar__done').textContent(), '')
  assert.ok(Math.abs(last.width - last.height) <= 1)
  await page.getByRole('button', { name: 'Done' }).click()
  assert.equal(await page.evaluate(() => window.state.done), 1)
  await page.close()
})

test('the actions are borderless at rest, Delete red at rest and set off by a rule', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await showSix(page)
  await page.mouse.move(0, 0)
  const seen = await page.evaluate(() => {
    const look = el => { const s = getComputedStyle(el); return { color: s.color, border: s.borderTopColor, background: s.backgroundColor } }
    const [move, del] = ['Move', 'Delete'].map(word => [...document.querySelectorAll('.ik-selection-bar__actions .ik-button')].find(b => b.textContent.trim() === word))
    const probe = document.createElement('span')
    probe.style.color = 'var(--ik-button-danger)'
    del.append(probe)
    const red = getComputedStyle(probe).color
    probe.remove()
    const rule = getComputedStyle(del, '::before')
    const exportButton = del.previousElementSibling
    return { move: look(move), del: look(del), red, rule: { content: rule.content, width: rule.width, background: rule.backgroundColor }, gap: del.getBoundingClientRect().left - exportButton.getBoundingClientRect().right }
  })
  const clear = 'rgba(0, 0, 0, 0)'
  assert.deepEqual([seen.move.border, seen.move.background], [clear, clear], 'Move has no frame or fill')
  assert.deepEqual([seen.del.border, seen.del.background], [clear, clear], 'nor Delete')
  assert.equal(seen.del.color, seen.red, 'Delete is red before it is hovered')
  assert.notEqual(seen.move.color, seen.red)
  assert.notEqual(seen.rule.content, 'none', 'a rule before Delete')
  assert.equal(seen.rule.width, '1px')
  assert.notEqual(seen.rule.background, clear)
  assert.ok(seen.gap >= 10, `room for the rule: ${seen.gap}`)
  await page.close()
})

test('nothing moves while rows are picked: 1 to 1234 selected, Select all to Clear, a loaded-of line', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await showSix(page)
  const same = (a, b, what) => {
    assert.ok(Math.abs(a.bar.x - b.bar.x) <= 0.5 && Math.abs(a.bar.width - b.bar.width) <= 0.5, `${what}: the bar ${a.bar.width} → ${b.bar.width}`)
    a.buttons.forEach((x, i) => assert.ok(Math.abs(x.x - b.buttons[i].x) <= 0.5, `${what}: ${x.name} ${x.x} → ${b.buttons[i].x}`))
  }
  const one = await layout(page)
  await page.evaluate(() => { window.state.count = 1234 })
  await page.waitForTimeout(100)
  const many = await layout(page)
  assert.equal(await page.locator('.ik-selection-bar__count strong').textContent(), '1234 selected')
  // The kept room is no text of the bar's: an application finds its parts by their words.
  assert.equal(await page.locator('.ik-selection-bar__count').textContent(), '1234 selected')
  assert.equal(await page.locator('.ik-selection-bar .ik-button').first().textContent(), 'Select all')
  assert.ok(await page.getByRole('button', { name: 'Select all', exact: true }).isVisible(), 'named Select all, not Select allClear')
  same(one, many, '1 → 1234 selected')
  await page.evaluate(() => { window.state.all = true })
  await page.waitForTimeout(100)
  const all = await layout(page)
  assert.equal(all.buttons[0].name, 'Clear')
  same(one, all, 'Select all → Clear')
  await page.evaluate(() => { Object.assign(window.state, { all: false, count: 8, loadedOf: '8 loaded of 214' }) })
  await page.waitForTimeout(100)
  const paged = await layout(page)
  await page.evaluate(() => { Object.assign(window.state, { count: 1234, loadedOf: '1234 loaded of 2140' }) })
  await page.waitForTimeout(100)
  same(paged, await layout(page), '8 → 1234 loaded')
  await page.close()
})

test('on a phone the actions keep the icon-over-word grid with room between the words, ✕ by the count', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.evaluate(() => { document.querySelector('#sidebar').style.display = 'none' })
  await showSix(page)
  const seen = await page.evaluate(() => {
    const words = [...document.querySelectorAll('.ik-selection-bar__actions .ik-button__label')].map(label => {
      const range = document.createRange()
      range.selectNodeContents(label)
      const rects = [...range.getClientRects()]
      return { left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)) }
    })
    const r = el => el.getBoundingClientRect().toJSON()
    const icons = [...document.querySelectorAll('.ik-selection-bar__actions .ik-button__icon')].map(r)
    const icon = icons[0]
    const label = r(document.querySelector('.ik-selection-bar__actions .ik-button__label'))
    const inside = (() => {
      const box = document.querySelector('.ik-selection-bar__actions').getBoundingClientRect()
      return [...document.querySelectorAll('.ik-selection-bar__actions > *')].filter(el => { const r = el.getBoundingClientRect(); return r.left < box.left - 0.5 || r.right > box.right + 0.5 }).map(el => el.textContent)
    })()
    const overflow = (bar => bar.scrollWidth - bar.clientWidth)(document.querySelector('.ik-selection-bar'))
    const cut = [...document.querySelectorAll('.ik-selection-bar__actions .ik-button__label')].filter(l => l.scrollWidth > l.clientWidth).map(l => l.textContent)
    return { words, inside, overflow, cut, icon, label, iconTops: icons.map(i => i.y), done: r(document.querySelector('.ik-selection-bar__done')), count: r(document.querySelector('.ik-selection-bar__count')), actions: r(document.querySelector('.ik-selection-bar__actions')), bar: r(document.querySelector('.ik-selection-bar')) }
  })
  assert.deepEqual(seen.cut, [], 'no word cut (ui-kit#255)')
  assert.deepEqual(seen.inside, [], 'every action inside its columns (no desktop margin before Delete)')
  assert.ok(seen.overflow <= 0, `nothing past the bar's edge: ${seen.overflow}px`)
  for (let i = 1; i < seen.words.length; i++) assert.ok(seen.words[i].left - seen.words[i - 1].right >= 4, `words ${i - 1} and ${i} ${seen.words[i].left - seen.words[i - 1].right}px apart`)
  assert.ok(seen.icon.y + seen.icon.height <= seen.label.y + 1, 'the icon over its word')
  assert.ok(Math.max(...seen.iconTops) - Math.min(...seen.iconTops) <= 1, `the icons on one line, a word in two lines or not: ${seen.iconTops}`)
  assert.ok(seen.done.y + seen.done.height <= seen.actions.y + 1, '✕ on the line above the actions')
  assert.ok(Math.abs((seen.done.y + seen.done.height / 2) - (seen.count.y + seen.count.height / 2)) <= 4, '✕ beside the count')
  assert.ok(seen.bar.x + seen.bar.width - (seen.done.x + seen.done.width) <= 8, '✕ at the right')
  const red = await page.evaluate(() => {
    const del = [...document.querySelectorAll('.ik-selection-bar__actions .ik-button')].at(-1)
    const probe = document.createElement('span')
    probe.style.color = 'var(--ik-button-danger)'
    del.append(probe)
    const out = [getComputedStyle(del).color, getComputedStyle(probe).color]
    probe.remove()
    return out
  })
  assert.equal(red[0], red[1], 'Delete red at rest on a phone too')
  await page.close()
})

test('a focused button in the bar has a ring at 3:1 on the bar, inside it', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await showSix(page)
  await page.locator('.ik-selection-bar').getByRole('button', { name: 'Select all' }).focus()
  await page.keyboard.press('Tab')
  const seen = await page.evaluate(() => {
    const el = document.activeElement
    const s = getComputedStyle(el)
    const bar = document.querySelector('.ik-selection-bar')
    const under = getComputedStyle(bar).backgroundColor
    // The ring as seen: its colour drawn over the bar's.
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = under
    ctx.fillRect(0, 0, 1, 1)
    ctx.fillStyle = s.outlineColor
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
    const out = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset)
    const box = el.getBoundingClientRect()
    const frame = bar.getBoundingClientRect()
    return { name: el.textContent.trim(), style: s.outlineStyle, ring: `rgb(${r}, ${g}, ${b})`, under, inside: box.top - out >= frame.top && box.bottom + out <= frame.bottom, overflow: [bar, el.parentElement].map(x => getComputedStyle(x).overflow) }
  })
  assert.equal(seen.name, 'Add to list')
  assert.equal(seen.style, 'solid')
  const ratio = contrast(seen.ring, seen.under)
  assert.ok(ratio >= 3, `the ring ${seen.ring} on ${seen.under}: ${ratio.toFixed(2)}:1`)
  assert.ok(seen.inside, 'the ring within the bar')
  assert.deepEqual(seen.overflow, ['visible', 'visible'], 'nothing clips it')
  await page.close()
})

test('a column too narrow for the one row stacks it as on a phone, no rule left hanging; wide again, one row', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await showSix(page)
  const shape = () => page.evaluate(() => {
    const r = el => el.getBoundingClientRect().toJSON()
    const bar = document.querySelector('.ik-selection-bar')
    const actions = [...bar.querySelectorAll('.ik-selection-bar__actions > .ik-button')].map(r)
    const rules = [...bar.querySelectorAll('.ik-selection-bar__rule')].filter(el => el.checkVisibility()).length
    const before = getComputedStyle(bar.querySelector('.ik-button--danger'), '::before').content
    return { bar: r(bar), card: r(document.querySelector('#card')), count: r(bar.querySelector('.ik-selection-bar__count')), done: r(bar.querySelector('.ik-selection-bar__done')), actions, rules, before, overflow: bar.scrollWidth - bar.clientWidth }
  })
  for (const width of [1000, 800]) {
    await page.setViewportSize({ width, height: 800 })
    await page.waitForTimeout(200)
    const b = await shape()
    assert.equal(b.rules, 0, `${width}: no rule between rows`)
    assert.ok(b.before === 'none' || b.before === 'normal', `${width}: no rule before Delete in the columns`)
    assert.ok(Math.abs((b.done.y + b.done.height / 2) - (b.count.y + b.count.height / 2)) <= 4, `${width}: ✕ on the count's line`)
    assert.ok(b.actions.every(a => a.y >= b.done.y + b.done.height - 1), `${width}: the actions under it`)
    assert.equal(new Set(b.actions.map(a => Math.round(a.y))).size, 1, `${width}: the actions on one line`)
    assert.ok(b.overflow <= 0, `${width}: nothing past the bar`)
    assert.ok(b.bar.x >= b.card.x + 24 - 1 && b.bar.x + b.bar.width <= b.card.x + b.card.width - 24 + 1, `${width}: 24px in from the column`)
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.waitForTimeout(200)
  const wide = await shape()
  assert.ok(wide.bar.height < 50, `one row again: ${wide.bar.height}`)
  assert.equal(wide.rules, 2)
  await page.close()
})

test('what it holds decides whether it stacks, not what it held: a loaded-of line or fewer actions bring the one row back', { skip }, async () => {
  const page = await openPage('../fixtures/v2-selection-bar-page.mjs', { viewport: { width: 1280, height: 800 } })
  await showSix(page)
  const height = async () => { await page.waitForTimeout(150); return page.evaluate(() => document.querySelector('.ik-selection-bar').getBoundingClientRect().height) }
  assert.ok(await height() < 50, 'six actions: one row at 1280')
  await page.evaluate(() => { window.state.loadedOf = '8 loaded of 214' })
  assert.ok(await height() > 60, 'with "8 loaded of 214" it no longer fits: stacked')
  await page.evaluate(() => { window.state.loadedOf = '' })
  assert.ok(await height() < 50, 'without it, one row again')
  await page.setViewportSize({ width: 1000, height: 800 })
  assert.ok(await height() > 60, 'six actions at 1000: stacked')
  await page.evaluate(() => { window.state.actions = ['Move', '!Delete'] })
  assert.ok(await height() < 50, 'two actions at 1000: one row')
  await page.close()
})

// Each label's words on a phone: a word split over two lines, and a line inked past its button.
// Read once the words are in their face: new words (Cyrillic ones first of all) ask for a face
// that arrives after the bar has measured, and the bar measures again on its `loadingdone`. So:
// the labels rendered and laid out (which asks for the faces), the faces loaded, then two frames
// for that measure and what it renders. A fixed pause guessed how long a loaded machine takes.
const phoneWords = (page, actions) => page.evaluate(async (actions) => {
  document.querySelector('#sidebar').style.display = 'none'
  window.state.actions = actions
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
  await frame()
  document.body.getBoundingClientRect()
  await frame()
  await document.fonts.ready
  await frame()
  return new Promise(resolve => requestAnimationFrame(() => {
    const split = []
    const outside = []
    const lines = {}
    const keys = []
    const ink = document.createElement('canvas').getContext('2d')
    for (const button of document.querySelectorAll('.ik-selection-bar__actions .ik-button')) {
      const label = button.querySelector('.ik-button__label')
      const text = [...label.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
      const box = button.getBoundingClientRect()
      ink.font = getComputedStyle(label).font
      const words = text.textContent.trim().split(/\s+/).map(word => [word, ink.measureText(word).width])
      keys.push(words.sort((a, b) => b[1] - a[1])[0])
      for (const match of text.textContent.matchAll(/\S+/g)) {
        const range = document.createRange()
        range.setStart(text, match.index)
        range.setEnd(text, match.index + match[0].length)
        const rects = [...range.getClientRects()]
        if (rects.length > 1) split.push(match[0])
        lines[match[0]] = new Set(rects.map(r => Math.round(r.top))).size
        for (const r of rects) if (r.left < box.left - 0.5 || r.right > box.right + 0.5) outside.push(match[0])
      }
    }
    const bar = document.querySelector('.ik-selection-bar')
    // A word breaks only if every wider one breaks too: the fewest, widest first.
    const order = keys.filter(([word, width]) => split.includes(word) && keys.some(([other, w]) => w > width && !split.includes(other))).map(([word]) => word)
    resolve({ split, outside, lines, order, overflow: bar.scrollWidth - bar.clientWidth })
  }))
}, actions)

// In the kit's own face (Inter), as an application shows it, not the test browser's fallback.
const openInKitFace = async (options) => {
  const page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body style="margin:0"><div id="app"></div>', { entry: '../fixtures/v2-selection-bar-page.mjs', ...options })
  await page.evaluate(() => document.fonts.ready)
  return page
}

test('on a phone each word of an action stays whole and inside its own button, in Ukrainian too; one too long breaks alone', { skip }, async () => {
  const sets = [
    ['Add to list', 'Unarchive', 'Reclassify', 'Status', 'Export', '!Delete'],
    // First in Cyrillic: the kit's Cyrillic face loads after the bar has measured.
    ['До списку', 'Додати клас', 'Розархівувати', 'Статус', 'Експорт', '!Видалити'],
    ['До списку', 'Додати клас', 'Перемістити', 'Статус', 'Експорт', '!Видалити'],
  ]
  for (const width of [390, 360, 320]) {
    const page = await openInKitFace({ viewport: { width, height: 844 }, hasTouch: true })
    for (const actions of sets) {
      const seen = await phoneWords(page, actions)
      // At 360 the longest word may have to break; no other. At 320 five
      // whole Ukrainian words leave too little: the next widest break too,
      // each into three lines at most, never crumbs.
      assert.deepEqual(seen.order, [], `${width}, ${actions[2]}: a word breaks only after every wider one: ${seen.split}`)
      const longest = actions.flatMap(label => label.replace('!', '').split(' ')).sort((a, b) => b.length - a.length)[0]
      if (width > 320) assert.ok(seen.split.every(word => word === longest), `${width}, ${actions[2]}: only ${longest} may split: ${seen.split}`)
      for (const [word, n] of Object.entries(seen.lines)) assert.ok(n <= 3, `${width}, ${word} in a readable column, not crumbs: ${n} lines`)
      if (width === 390) assert.deepEqual(seen.split, [], `390, ${actions[2]}: no word split over two lines`)
      assert.deepEqual(seen.outside, [], `${width}, ${actions[2]}: every word inked inside its own button`)
      assert.ok(seen.overflow <= 0, `${width}, ${actions[2]}: nothing past the bar: ${seen.overflow}`)
    }
    const one = await phoneWords(page, ['Перекласифікувати', 'До списку', 'Додати клас', 'Статус', 'Експорт', '!Видалити'])
    if (width > 320) assert.deepEqual(one.split, ['Перекласифікувати'], `${width}: the one word too long breaks, Видалити and the others stay whole`)
    for (const [word, n] of Object.entries(one.lines)) assert.ok(n <= 3, `${width}, ${word} in a readable column, not crumbs: ${n} lines`)
    assert.deepEqual(one.order, [], `${width}: the fewest, widest first: ${one.split}`)
    assert.deepEqual(one.outside, [])
    await page.close()
  }
})

test('on a phone words too long to fit at all whole break inside their own buttons, never past them', { skip }, async () => {
  for (const width of [390, 320]) {
    const page = await openInKitFace({ viewport: { width, height: 844 }, hasTouch: true })
    const seen = await phoneWords(page, ['Перекласифікувати', 'Розархівувати', 'Перемістити', 'Експортувати', 'Позначити', '!Видалити'])
    assert.ok(seen.split.length > 0, 'they do not fit whole, so some break')
    if (width === 390) assert.ok(!seen.split.includes('Видалити'), `Видалити fits whole beside the broken ones: ${seen.split}`)
    assert.deepEqual(seen.order, [], `the fewest, widest first: ${seen.split}`)
    for (const [word, n] of Object.entries(seen.lines)) assert.ok(n <= 3, `${width}, ${word} in a readable column, not crumbs: ${n} lines`)
    assert.deepEqual(seen.outside, [], 'every word inked inside its own button')
    assert.ok(seen.overflow <= 0, `nothing past the bar: ${seen.overflow}`)
    await page.close()
  }
})

test('on a phone of any width from 320 to 430px, with up to six actions, no word takes more than three lines or runs past its button, and the widest break first', { skip }, async () => {
  const page = await openInKitFace({ viewport: { width: 320, height: 844 }, hasTouch: true })
  for (const actions of [
    ['Перекласифікувати', 'Розархівувати', 'Перемістити', 'Експортувати', 'Позначити', '!Видалити'],
    ['Перекласифікувати', 'До списку', 'Додати клас', 'Статус', 'Експорт', '!Видалити'],
    ['До списку', 'Додати клас', 'Розархівувати', 'Статус', 'Експорт', '!Видалити'],
    // One long word among 11- and 12-letter ones: they break too, widest first.
    ['Перекласифікувати', 'Перемістити', 'Експортувати', 'Позначити', 'Статус', '!Видалити'],
  ]) {
    await phoneWords(page, actions)
    for (let width = 320; width <= 430; width += 1) {
      await page.setViewportSize({ width, height: 844 })
      const seen = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
        const out = []
        const ink = document.createElement('canvas').getContext('2d')
        const labels = []
        for (const button of document.querySelectorAll('.ik-selection-bar__actions .ik-button')) {
          const box = button.getBoundingClientRect()
          const label = button.querySelector('.ik-button__label')
          const text = [...label.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
          ink.font = getComputedStyle(label).font
          const own = { name: text.textContent.trim(), key: Math.max(...text.textContent.trim().split(/\s+/).map(word => ink.measureText(word).width)), breaks: false }
          labels.push(own)
          for (const match of text.textContent.matchAll(/\S+/g)) {
            const range = document.createRange()
            range.setStart(text, match.index)
            range.setEnd(text, match.index + match[0].length)
            const rects = [...range.getClientRects()]
            const lines = new Set(rects.map(r => Math.round(r.top))).size
            if (lines > 3 || rects.some(r => r.left < box.left - 0.5 || r.right > box.right + 0.5)) out.push(`${match[0]} ${lines} lines`)
            if (rects.length > 1) own.breaks = true
          }
        }
        // A label breaks only if every label with a wider word breaks too.
        for (const one of labels.filter(l => l.breaks)) {
          for (const wider of labels.filter(l => !l.breaks && l.key > one.key + 0.5)) out.push(`${one.name} breaks, ${wider.name} (wider) does not`)
        }
        const bar = document.querySelector('.ik-selection-bar')
        if (bar.scrollWidth > bar.clientWidth) out.push(`bar overflows ${bar.scrollWidth - bar.clientWidth}px`)
        resolve(out)
      }))))
      assert.deepEqual(seen, [], `${width}px, ${actions[0]}…`)
    }
  }
  await page.close()
})

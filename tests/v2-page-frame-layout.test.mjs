import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 page frame's geometry is its contract. The shell: 26px above the
// header and a 16px gutter on a desktop, 18px and 12px on a phone, one
// card step (16px) between its rows, 48px under the last (96px while a PageAction floats).
// The header: the title 25px on a 28px line, 14px in from a 3px brand bar
// 30px tall (48px over an eyebrow), the description 7px under the title,
// the meta row 8px under that; the actions in a box the title's line tall,
// at the header's top right (with an eyebrow too, as high as without), under the copy when they do not fit beside the copy's
// natural width and would leave it less than 55%. The page action: a button in the row on a desktop, a 42px floating
// one at the right gutter and 14px above the bottom on a phone, folded to
// its icon once the page has scrolled 96px. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-page-frame-page.mjs')
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 800 }
// backend-kit's USERNAME_MAX_LENGTH.
const LOGIN_64 = 'misaka.mikoto-tokiwadai-level5.railgun-sisters-network.no-20001x'

// The media query's change event follows the resize by a frame: let it land
// before the fixture renders, as it does under a user's hands.
async function show(viewport, state = {}) {
  await page.setViewportSize(viewport)
  await page.evaluate(async (state) => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    window.scrollTo(0, 0)
    await window.show(state)
    await document.fonts.ready
  }, state)
}

async function geometry() {
  return page.evaluate(() => {
    const rect = element => element && element.getBoundingClientRect().toJSON()
    const shell = document.querySelector('#page')
    const header = document.querySelector('#header')
    const title = header.querySelector('.ik-page-header__title')
    const copy = header.querySelector('.ik-page-header__copy')
    const bar = getComputedStyle(header, '::before')
    const shellStyle = getComputedStyle(shell)
    const floating = document.querySelector('.ik-page-action--floating')
    const name = header.querySelector('.ik-dashboard-header__name')
    const eyebrow = header.querySelector('.ik-page-header__eyebrow')
    // The eyebrow's words, not its box: its box spans the header, the words start past the bar.
    const words = element => {
      if (!element) return null
      const range = document.createRange()
      range.selectNodeContents(element)
      return range.getBoundingClientRect().toJSON()
    }
    const inline = header.querySelector('.ik-page-action:not(.ik-page-action--floating)')
    return {
      viewport: { width: innerWidth, height: innerHeight },
      step: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ik-card-step')),
      shell: { ...rect(shell), padding: [shellStyle.paddingTop, shellStyle.paddingRight, shellStyle.paddingBottom, shellStyle.paddingLeft].map(parseFloat) },
      header: rect(header),
      bar: { left: parseFloat(bar.left), top: parseFloat(bar.top), width: parseFloat(bar.width), height: parseFloat(bar.height) },
      copy: rect(copy),
      eyebrow: rect(eyebrow),
      eyebrowWords: words(eyebrow),
      title: { ...rect(title), fontSize: getComputedStyle(title).fontSize, lineHeight: getComputedStyle(title).lineHeight },
      description: rect(header.querySelector('.ik-page-header__description')),
      meta: rect(header.querySelector('.ik-page-header__meta')),
      chip: rect(document.querySelector('#chip')),
      actions: rect(header.querySelector('.ik-page-header__actions')),
      iconAction: rect(document.querySelector('#icon-action')),
      iconButton: rect(document.querySelector('#icon-button')),
      widePrimary: rect(document.querySelector('#wide-primary')),
      wideSecondary: rect(document.querySelector('#wide-secondary')),
      toggle: rect(document.querySelector('#toggle')),
      copyFloor: getComputedStyle(header).getPropertyValue('--ik-page-header-copy').trim(),
      card: rect(document.querySelector('#card')),
      inline: rect(inline),
      inlineText: inline?.textContent.trim() ?? null,
      floating: floating && { ...rect(floating), label: floating.getAttribute('aria-label'), title: floating.getAttribute('title'), labelWidth: floating.querySelector('.ik-button__label').getBoundingClientRect().width, inHeader: header.contains(floating) },
      name: name && { ...rect(name), cut: name.scrollWidth > name.clientWidth },
    }
  })
}

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, `${message}: ${a} vs ${b}`)
const middle = rect => (rect.top + rect.bottom) / 2

test('the shell: 26px above the header, a 16px gutter, a card step between rows and 48px under the last on a desktop', { skip }, async () => {
  await show(DESKTOP)
  const g = await geometry()
  assert.deepEqual(g.shell.padding, [26, 16, 48, 16])
  near(g.header.top - g.shell.top, 26, 'the header 26px from the top')
  near(g.header.left - g.shell.left, 16, 'the header on the gutter')
  near(g.shell.right - g.header.right, 16, 'and the gutter at the right')
  near(g.card.top - g.header.bottom, g.step, 'the card one step under the header')
  near(g.step, 16, 'the step')
  near(g.card.right, g.header.right, 'the card as wide as the header')
})

test('the shell on a phone: 18px above, a 12px gutter, 48px under; 96px while a PageAction floats', { skip }, async () => {
  await show(PHONE)
  let g = await geometry()
  assert.deepEqual(g.shell.padding, [18, 12, 48, 12])
  await show(PHONE, { pageAction: true })
  g = await geometry()
  assert.deepEqual(g.shell.padding, [18, 12, 96, 12], 'room for the floating button')
  await show(DESKTOP, { pageAction: true })
  g = await geometry()
  assert.deepEqual(g.shell.padding, [26, 16, 48, 16], 'a desktop has nothing floating')
})

test('the title is 25px on a 28px line, 14px in from a 3px bar 30px tall; the actions centre on the line at the right end', { skip }, async () => {
  await show(DESKTOP, { actions: 'icons' })
  const g = await geometry()
  assert.equal(g.title.fontSize, '25px')
  assert.equal(g.title.lineHeight, '28px')
  near(g.title.height, 28, 'one line')
  near(g.title.left - g.header.left, 14, 'the title 14px in')
  near(g.bar.left, 0, 'the bar at the left edge')
  near(g.bar.width, 3, '3px wide')
  near(g.bar.height, 30, '30px tall')
  near(g.bar.top, -1, '1px over the title\'s line')
  near(g.actions.height, 28, 'the actions box is the title\'s line')
  near(middle(g.actions), middle(g.title), 'on the title\'s line')
  near(middle(g.iconAction), middle(g.title), 'a 28px action centred on it')
  near(middle(g.iconButton), middle(g.title), 'a 32px button centred on it')
  near(g.iconButton.right, g.header.right, 'at the right end')
  near(g.iconButton.left - g.iconAction.right, 8, '8px between actions')
  assert.equal(g.description, null, 'no description without words')
  assert.equal(g.meta, null, 'no meta row without a slot')
})

test('the description 7px under the title and no wider than 680px; the meta row 8px under that', { skip }, async () => {
  await show(DESKTOP, { description: 'Everything you own, in the places it lives.', meta: true })
  const g = await geometry()
  near(g.description.top - g.title.bottom, 7, 'the description 7px under the title')
  assert.ok(g.description.width <= 680, `no wider than 680px: ${g.description.width}`)
  near(g.description.left, g.title.left, 'on the title\'s left')
  near(g.meta.top - g.description.bottom, 8, 'the meta row 8px under the description')
  near(g.chip.left, g.title.left, 'the chips on the title\'s left')
  near(g.meta.bottom, g.header.bottom, 'the header ends with the meta row')
})

test('an eyebrow stands 6px over the title; the bar covers both; the actions at the header\'s top right, as high as on a page without one', { skip }, async () => {
  await show(DESKTOP, { title: 'Places', actions: 'icons' })
  const plain = await geometry()
  await show(DESKTOP, { eyebrow: 'Class', title: 'Camera', actions: 'icons' })
  const g = await geometry()
  near(g.eyebrow.top, g.header.top, 'the eyebrow at the top')
  near(g.eyebrowWords.left - g.header.left, 14, 'its words in from the bar')
  near(g.eyebrow.height, 12, 'a 12px line')
  near(g.title.top - g.eyebrow.bottom, 6, 'the title 6px under it')
  near(g.bar.height, 48, 'the bar over the eyebrow and the title')
  near(g.actions.top, g.header.top, 'the actions box on the header\'s first line, the eyebrow\'s')
  near(g.iconButton.top - g.header.top, plain.iconButton.top - plain.header.top, 'the actions as high as on a page without an eyebrow')
  near(g.iconButton.right, g.header.right, 'at the right end')
  assert.ok(g.iconButton.bottom < g.title.bottom, 'above the title\'s baseline, not on its line lower down')
})

test('on a phone with an eyebrow, actions that do not fit still drop under the copy, at the right end', { skip }, async () => {
  await show(PHONE, { eyebrow: 'Class', title: 'Camera', actions: 'wide' })
  const g = await geometry()
  near(g.eyebrow.top, g.header.top, 'the eyebrow at the top')
  near(g.actions.top - g.copy.bottom, 12, 'under the copy, 12px below it')
  near(g.wideSecondary.right, g.header.right, 'at the right end')
})

test('on a phone, icon actions stay on the title\'s line; two text buttons drop under the copy, at the right end', { skip }, async () => {
  await show(PHONE, { actions: 'icons', description: 'Everything you own.' })
  let g = await geometry()
  near(middle(g.iconButton), middle(g.title), 'icons beside the title')
  near(g.iconButton.right, g.header.right, 'at the right end')
  assert.ok(g.copy.width >= 0.55 * g.header.width - 1, `the copy keeps 55%: ${g.copy.width} of ${g.header.width}`)

  await show(PHONE, { actions: 'wide', description: 'Everything you own.' })
  g = await geometry()
  assert.ok(g.widePrimary.width + g.wideSecondary.width + 8 > 0.45 * g.header.width, 'the two buttons need more than 45%')
  near(g.actions.top - g.copy.bottom, 12, 'the actions 12px under the copy')
  near(g.wideSecondary.right, g.header.right, 'at the right end')
  assert.ok(g.widePrimary.left >= g.header.left, 'inside the header')
  near(g.copy.right, g.header.right, 'the copy takes the whole width above them')
  near(g.card.top - g.header.bottom, g.step, 'the card one step under the actions\' box')
})

// thinginator's Things on a phone: a view toggle and a ⋮ are 185px, more
// than 45% of the 366px header, and the root's 55% floor dropped them under
// a title that takes 85px. The floor is the copy's natural width when that
// is less than 55%, so they stay on the line; a title that needs the width
// still wins.
test('on a phone, actions wider than 45% stay on the line of a short title; a long title still drops them', { skip }, async () => {
  await show(PHONE, { title: 'Things', actions: 'toggle' })
  let g = await geometry()
  assert.ok(g.toggle.width + 8 + g.iconButton.width > 0.45 * g.header.width, `the actions need more than 45%: ${g.toggle.width + 8 + g.iconButton.width} of ${g.header.width}`)
  assert.match(g.copyFloor, /^\d+px$/, 'the header measured its copy')
  near(middle(g.iconButton), middle(g.title), 'the ⋮ on the title\'s line')
  near(middle(g.toggle), middle(g.title), 'the toggle too')
  near(g.iconButton.right, g.header.right, 'at the right end')
  assert.ok(g.copy.width < 0.55 * g.header.width, `the copy gave up the 55%: ${g.copy.width} of ${g.header.width}`)
  assert.ok(g.copy.width >= g.title.width + 14 - 1, 'and keeps what its title takes')
  near(g.title.height, 28, 'the title on one line')
  near(g.header.height, 28, 'the header is one line tall')

  await show(PHONE, { title: 'Nikon D750 with the 24-120mm kit lens', actions: 'toggle' })
  g = await geometry()
  near(g.actions.top - g.copy.bottom, 12, 'the actions 12px under the copy')
  near(g.copy.right, g.header.right, 'the copy takes the whole width above them')
  near(g.iconButton.right, g.header.right, 'still at the right end')

  await show(DESKTOP, { title: 'Things', actions: 'toggle' })
  g = await geometry()
  near(middle(g.iconButton), middle(g.title), 'on a desktop, beside the title as before')
})

// Rei's r1: the copy's natural width changed without the header resizing
// or rendering (a title's words set by a child component of their own; the
// kit's font arriving and widening the glyphs), and the floor stayed
// stale: a long title wrapped beside the actions instead of dropping them.
// The header observes the copy's parts, which grow taller when they wrap.
test('on a phone, a title whose words change inside a child component still drops the actions once it needs the room', { skip }, async () => {
  await show(PHONE, { words: true, actions: 'toggle' })
  let g = await geometry()
  near(middle(g.iconButton), middle(g.title), 'short words: the actions on the title\'s line')
  const before = g.copyFloor
  await page.evaluate(() => window.setWords('Nikon D750 with the 24-120mm kit lens'))
  g = await geometry()
  assert.notEqual(g.copyFloor, before, 'the floor was measured again')
  near(g.actions.top - g.copy.bottom, 12, 'the actions dropped under the copy')
  near(g.copy.right, g.header.right, 'which takes the whole width')
  await page.evaluate(() => window.setWords('Things'))
  g = await geometry()
  near(middle(g.iconButton), middle(g.title), 'short again: back on the line')
  // Rei's r2: the width measured in the observer's callback re-rendered the
  // header in the same frame, a change of the observer's own making that
  // Chromium reports as an error on the window (once per drop or rise).
  assert.deepEqual(await page.evaluate(() => window.observerErrors), [], 'the observer never changes what it observes within its own frame')
})

test('a title without a break point wraps on a phone instead of running off it', { skip }, async () => {
  await show(PHONE, { title: 'very.long.mailbox.name.for.layout.checks@example-long-domain.test' })
  const g = await geometry()
  assert.ok(g.title.height > 28, `more than one line: ${g.title.height}`)
  assert.ok(g.title.right <= g.header.right + 0.5, 'inside the header')
})

test('a PageAction is a button in the row on a desktop and nothing floats', { skip }, async () => {
  await show(DESKTOP, { pageAction: true, actions: 'icons' })
  const g = await geometry()
  assert.equal(g.inlineText, 'Add thing')
  near(middle(g.inline), middle(g.title), 'on the title\'s line')
  near(g.inline.right, g.header.right, 'last, at the right end')
  near(g.inline.left - g.iconButton.right, 8, '8px after the icons')
  assert.equal(g.floating, null, 'no floating button')
})

test('on a phone a PageAction floats at the right gutter, 14px above the bottom, 42px tall, and folds to its icon after 96px of scroll', { skip }, async () => {
  await show(PHONE, { pageAction: true, tall: true })
  let g = await geometry()
  assert.equal(g.inline, null, 'no button in the row')
  assert.ok(g.floating && !g.floating.inHeader, 'the floating button stands outside the header')
  near(g.floating.height, 42, '42px tall')
  near(g.viewport.width - g.floating.right, 12, 'at the right gutter')
  near(g.viewport.height - g.floating.bottom, 14, '14px above the bottom')
  assert.ok(g.floating.width > 42 && g.floating.labelWidth > 0, 'its label shows at the top of the page')
  assert.equal(g.floating.label, 'Add thing')
  assert.equal(g.floating.title, null, 'no tooltip while the label shows')

  await page.evaluate(() => window.scrollTo(0, 200))
  await page.waitForFunction(() => document.querySelector('.ik-page-action--floating').getBoundingClientRect().width <= 42.5)
  g = await geometry()
  near(g.floating.width, 42, 'a square')
  near(g.floating.height, 42, 'of its height')
  near(g.floating.labelWidth, 0, 'the label gone')
  assert.equal(g.floating.title, 'Add thing', 'the label is its tooltip')
  assert.equal(g.floating.label, 'Add thing', 'and its name')

  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForFunction(() => document.querySelector('.ik-page-action--floating').getBoundingClientRect().width > 42.5)
})

// Folded, the floating action is its icon in a 42px square: the glyph's box
// centred in the button's, the kit's own glyph and an app's (a plus in an
// `Icon`, thinginator's Add thing), and the same with the label showing on
// the label's line and on a desktop. Within half a pixel.
test('the page action\'s icon is centred: folded in its square, beside its label, and in the row on a desktop', { skip }, async () => {
  const offsets = () => page.evaluate(() => {
    const button = document.querySelector('.ik-page-action')
    const b = button.getBoundingClientRect()
    const g = button.querySelector('.ik-button__icon svg').getBoundingClientRect()
    const label = button.querySelector('.ik-button__label').getBoundingClientRect()
    return {
      x: (g.left + g.right) / 2 - (b.left + b.right) / 2,
      y: (g.top + g.bottom) / 2 - (b.top + b.bottom) / 2,
      glyph: [g.width, g.height],
      labelY: label.height ? (label.top + label.bottom) / 2 - (b.top + b.bottom) / 2 : 0,
      folded: button.classList.contains('ik-page-action--folded'),
    }
  })
  const off = []
  const check = (name, o, axes) => {
    for (const axis of axes) if (Math.abs(o[axis]) > 0.5) off.push(`${name} ${axis}: ${o[axis].toFixed(2)}px (glyph ${o.glyph.join('×')})`)
  }
  for (const icon of [true, 'wrapped']) {
    await show(PHONE, { pageAction: true, tall: true, icon })
    check(`${icon} phone open`, await offsets(), ['y', 'labelY'])
    await page.evaluate(() => window.scrollTo(0, 200))
    await page.waitForFunction(() => document.querySelector('.ik-page-action--floating').getBoundingClientRect().width <= 42.5)
    await page.waitForTimeout(300)
    const folded = await offsets()
    assert.ok(folded.folded)
    check(`${icon} phone folded`, folded, ['x', 'y'])
    await show(DESKTOP, { pageAction: true, icon })
    check(`${icon} desktop`, await offsets(), ['y', 'labelY'])
  }
  assert.deepEqual(off, [], 'every icon centred within 0.5px')
})

// Rei's r1 on #169: the floating action left its hidden anchor in the actions
// box, and the box with its 16px column gap took that from the title.
test('a PageAction alone leaves no actions box on a phone: the copy has the whole width', { skip }, async () => {
  await show(PHONE, { pageAction: true })
  const g = await geometry()
  near(g.copy.right, g.header.right, 'the copy reaches the right end')
  assert.equal(g.actions.width, 0, 'no actions box')
  await show(PHONE, { pageAction: true, actions: 'icons' })
  const other = await geometry()
  near(other.iconButton.right, other.header.right, 'with another action the box stands as before')
  await show(PHONE, { dashboard: true, username: LOGIN_64, pageAction: true })
  const dashboard = await geometry()
  near(dashboard.name.right, dashboard.header.right, 'the long login runs to the header\'s right end')
})

test('without an icon the floating button keeps its label when the page scrolls', { skip }, async () => {
  await show(PHONE, { pageAction: true, icon: false, tall: true })
  await page.evaluate(() => window.scrollTo(0, 300))
  await page.waitForTimeout(250)
  const g = await geometry()
  assert.ok(g.floating.width > 42 && g.floating.labelWidth > 0, 'the label stays: there is no icon to fold to')
})

test('a dashboard\'s greeting takes at most two lines on a phone and a long login ends in "…" on one', { skip }, async () => {
  for (const username of ['misaka', LOGIN_64]) {
    await show(PHONE, { dashboard: true, username, actions: 'icons' })
    const g = await geometry()
    assert.ok(g.title.height <= 2 * 28 + 1, `${username}: ${g.title.height / 28} lines`)
    assert.ok(g.name.height <= 29, `${username}: the login is one line (${g.name.height}px)`)
    assert.ok(g.name.right <= g.title.right + 0.5, `${username}: inside the title`)
    assert.equal(g.name.cut, username === LOGIN_64, `${username}: cut only when long`)
    near(middle(g.iconButton), g.title.top + 14, `${username}: the actions on the first line`)
  }
})

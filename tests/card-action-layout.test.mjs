import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A CardAction is a plain icon: no button chrome at rest, a 17px icon, centred
// on its SectionHeader title at either title size, on a desktop and on a
// phone. Its tooltip shows with a mouse; on a touch screen a tap must not leave
// it standing over the popup the tap opened (thinginator). `page` matches the
// PageHeader's ⋮ button beside it. Layout and media queries, so Chromium.
let mouse
let touch
before(async () => {
  if (skip) return
  mouse = await openPage('../fixtures/card-action-page.mjs')
  touch = await openPage('../fixtures/card-action-page.mjs', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } })
})
after(closeBrowser)

async function boxes(page, width) {
  await page.setViewportSize({ width, height: 800 })
  return page.evaluate(async () => {
    // The media queries answer the new viewport on the next frames.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const box = element => element.getBoundingClientRect().toJSON()
    const card = id => ({
      title: box(document.querySelector(`#${id} .inator-section-header__title`)),
      add: box(document.querySelector(`#${id}-add`)),
      edit: box(document.querySelector(`#${id}-edit`)),
    })
    const menu = document.querySelector('[aria-label="Person actions"]')
    return {
      sm: card('sm'),
      md: card('md'),
      hinted: card('hinted'),
      inline: card('inline'),
      page: { action: box(document.querySelector('#page-edit')), menu: box(menu) },
      icons: {
        card: box(document.querySelector('#sm-add svg')),
        page: box(document.querySelector('#page-edit svg')),
        menu: box(menu.querySelector('svg')),
      },
    }
  })
}

const middle = box => box.top + box.height / 2

/** The visible tooltip's text, or null. */
async function tooltip(page) {
  return page.evaluate(() => {
    const shown = [...document.querySelectorAll('.n-tooltip')].filter((element) => {
      const { width, height } = element.getBoundingClientRect()
      return width > 0 && height > 0 && getComputedStyle(element).visibility !== 'hidden'
    })
    return shown.length ? shown.map(element => element.textContent.trim()).join(' | ') : null
  })
}

test('the icon is 17px in a card, with no button chrome until it is hovered', { skip }, async () => {
  const { icons, sm } = await boxes(mouse, 1280)
  assert.equal(icons.card.width, 17)
  assert.equal(icons.card.height, 17)
  assert.equal(sm.add.width, 28, 'a tiny icon-only button')
  const look = await mouse.evaluate(() => {
    const style = getComputedStyle(document.querySelector('#sm-add'))
    return { background: style.backgroundColor, border: style.borderTopColor }
  })
  assert.deepEqual(look, { background: 'rgba(0, 0, 0, 0)', border: 'rgba(0, 0, 0, 0)' })
})

test('page: the same box and icon as the PageHeader\'s ⋮ button beside it', { skip }, async () => {
  for (const width of [1280, 390]) {
    const { page, icons } = await boxes(mouse, width)
    for (const side of ['top', 'width', 'height']) {
      assert.ok(Math.abs(page.action[side] - page.menu[side]) < 0.5, `${side} at ${width}px: ${JSON.stringify(page)}`)
    }
    assert.equal(icons.page.width, icons.menu.width, `icon at ${width}px`)
  }
  const look = await mouse.evaluate(() => [document.querySelector('#page-edit'), document.querySelector('[aria-label="Person actions"]')]
    .map(element => getComputedStyle(element).backgroundColor))
  assert.notEqual(look[0], 'rgba(0, 0, 0, 0)', 'a soft button, as the ⋮ beside it')
  assert.equal(look[0], look[1])
})

test('centred on the SectionHeader title at both title sizes, on a desktop and on a phone', { skip }, async () => {
  for (const width of [1280, 390]) {
    const measured = await boxes(mouse, width)
    for (const size of ['sm', 'md']) {
      const { title, add, edit } = measured[size]
      assert.ok(Math.abs(middle(add) - middle(title)) < 0.5,
        `${size} at ${width}px: the action's middle ${middle(add)} vs the title's ${middle(title)}`)
      assert.equal(edit.top, add.top, 'actions side by side share one line')
    }
  }
})

test('on a phone, beside a title whose hint wraps, the actions stay on the title\'s line', { skip }, async () => {
  const { hinted } = await boxes(mouse, 390)
  assert.equal(hinted.add.top, hinted.title.top, 'the actions start at the top of the title\'s line, not centred on both lines')
})

test('an application\'s own rule for its header still wins over the kit\'s on a phone', { skip }, async () => {
  // familyinator keeps the hint on the title's line and centres the actions
  // with a two-class rule; 1.4.0's hinted-header rule outranked it.
  const { inline } = await boxes(mouse, 390)
  assert.ok(Math.abs(middle(inline.add) - middle(inline.title)) < 0.5,
    `the action's middle ${middle(inline.add)} vs the title's ${middle(inline.title)}`)
})

test('with a mouse, hovering shows the label as a tooltip', { skip }, async () => {
  await boxes(mouse, 1280)
  assert.equal(await mouse.evaluate(() => matchMedia('(hover: hover)').matches), true)
  await mouse.hover('#sm-add')
  await mouse.waitForTimeout(700)
  assert.equal(await tooltip(mouse), 'Add an event')
  assert.equal(await mouse.evaluate(() => document.querySelectorAll('#sm-add').length), 1,
    'the id is the button\'s alone, not also the tooltip\'s')
  await mouse.mouse.move(0, 0)
})

test('on a touch screen a tap runs the action and leaves no tooltip', { skip }, async () => {
  assert.equal(await touch.evaluate(() => matchMedia('(hover: none)').matches), true)
  await touch.tap('#sm-add')
  await touch.waitForTimeout(700)
  assert.deepEqual(await touch.evaluate(() => window.state.clicks), ['Add an event'])
  assert.equal(await tooltip(touch), null)
})

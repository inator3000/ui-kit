import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A focus ring is the keyboard's. Chromium lights the element a click
// focused as `:focus-visible` once any key is pressed, so in thinginator a
// sidebar link clicked a moment ago took the orange ring for a Shift alone,
// and so did every button the kit rings. The frames (the v2 AppScaffold, the
// legacy AppLayout) follow the document's input modality; a pointer's focus
// stays unringed until a key that does something is pressed, which rings at
// once. A text field keeps its ring on a click: it says where typing goes.
let v2
let legacy
before(async () => {
  if (skip) return
  v2 = await openPage('../fixtures/focus-modality-page.mjs')
  await v2.evaluate(() => window.ready)
  legacy = await openPage('../fixtures/app-menu-page.mjs')
  // A ring that eases in would read as half there.
  for (const page of [v2, legacy]) await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
})
after(closeBrowser)

/**
 * What draws a ring on `selector`'s element: an outline on it, its
 * ::before or ::after (AppNav's row, the legacy menu's entry box), the
 * box beside it (a Checkbox's), or a box-shadow on it.
 */
function ring(page, selector) {
  return page.evaluate((selector) => {
    const element = document.querySelector(selector)
    const outlined = (style) => style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      && !/^rgba\(.*,\s*0\)$|^transparent$/.test(style.outlineColor)
    const box = element.closest('.n-menu-item-content') ?? element
    return {
      outline: outlined(getComputedStyle(element))
        || outlined(getComputedStyle(box, '::before'))
        || outlined(getComputedStyle(element, '::after'))
        || (!!element.nextElementSibling && outlined(getComputedStyle(element.nextElementSibling))),
      shadow: getComputedStyle(element).boxShadow,
    }
  }, selector)
}

/** Whether `selector`'s element shows a ring now that it did not show at rest (`rest`, from `ring`). */
async function ringed(page, selector, rest) {
  const now = await ring(page, selector)
  return now.outline || now.shadow !== rest.shadow
}

const focusedId = page => page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent.trim())

async function home(page) {
  await page.evaluate(async () => {
    location.hash = '#/'
    document.activeElement?.blur()
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  await page.mouse.move(1000, 700)
}

const navRow = label => `a.ik-app-nav__row[href="#${label}"]`

test('a sidebar link clicked, then Shift alone: no ring; Tab rings the next link at once', { skip }, async () => {
  await home(v2)
  const rest = { things: await ring(v2, navRow('/things')), places: await ring(v2, navRow('/places')) }
  await v2.click(navRow('/things'))
  await v2.mouse.move(1000, 700)
  assert.equal(await focusedId(v2), 'Things')
  assert.equal(await ringed(v2, navRow('/things'), rest.things), false, 'the click: no ring')
  for (const key of ['Shift', 'Control', 'CapsLock', 'CapsLock']) {
    await v2.keyboard.press(key)
    assert.equal(await ringed(v2, navRow('/things'), rest.things), false, `${key} alone: still no ring`)
  }
  await v2.keyboard.press('Tab')
  assert.equal(await focusedId(v2), 'Places')
  assert.equal(await ringed(v2, navRow('/places'), rest.places), true, 'Tab: the ring on the next link')
  await v2.keyboard.press('Shift+Tab')
  assert.equal(await ringed(v2, navRow('/things'), rest.things), true, 'Shift+Tab: the ring back on the link')
})

test('a Button, a Toggle and a Checkbox clicked, then Shift alone: no ring; the keyboard rings them', { skip }, async () => {
  for (const [click, target, next] of [['#save', '#save', '#cancel'], ['#notify', '#notify', null], ['label.ik-check:has(#agree)', '#agree', null]]) {
    await home(v2)
    const rest = await ring(v2, target)
    await v2.click(click)
    await v2.mouse.move(1000, 700)
    assert.equal(await focusedId(v2), target.slice(1), `${target} has the focus`)
    await v2.keyboard.press('Shift')
    assert.equal(await ringed(v2, target, rest), false, `${target}, clicked, then Shift: no ring`)
    if (next) {
      const nextRest = await ring(v2, next)
      await v2.keyboard.press('Tab')
      assert.equal(await ringed(v2, next, nextRest), true, `Tab: ${next} ringed`)
    } else {
      await v2.keyboard.press('Shift+Tab')
      await v2.keyboard.press('Tab')
      assert.equal(await focusedId(v2), target.slice(1))
      assert.equal(await ringed(v2, target, rest), true, `${target}, reached with Tab: ringed`)
    }
  }
})

test('Escape dismisses, it does not navigate: after a click it leaves the modality pointer and lights no ring; after the keyboard it stays keyboard; Tab after it rings', { skip }, async () => {
  const modality = () => v2.evaluate(() => document.documentElement.getAttribute('data-inator-modality'))
  await home(v2)
  const rest = { save: await ring(v2, '#save'), cancel: await ring(v2, '#cancel') }
  await v2.click('#save')
  await v2.mouse.move(1000, 700)
  assert.equal(await modality(), 'pointer')
  await v2.keyboard.press('Escape')
  assert.equal(await modality(), 'pointer', 'a click, then Escape: still the pointer\'s')
  assert.equal(await ringed(v2, '#save', rest.save), false, 'a click, then Escape: no ring')
  await v2.keyboard.press('Tab')
  assert.equal(await modality(), 'keyboard', 'Tab after Escape: the keyboard\'s')
  assert.equal(await focusedId(v2), 'cancel')
  assert.equal(await ringed(v2, '#cancel', rest.cancel), true, 'Tab after Escape: ringed')
  await v2.keyboard.press('Escape')
  assert.equal(await modality(), 'keyboard', 'the keyboard, then Escape: still the keyboard\'s')
  assert.equal(await ringed(v2, '#cancel', rest.cancel), true, 'the keyboard, then Escape: the ring stays')
})

test('a text field clicked keeps its focus ring through Shift and typing: the kit\'s and one ringed by an outline', { skip }, async () => {
  for (const [target, ringOn] of [['#name', '.ik-control:has(#name)'], ['#note', '#note']]) {
    await home(v2)
    const rest = await ring(v2, ringOn)
    await v2.click(target)
    assert.equal(await focusedId(v2), target.slice(1))
    assert.equal(await ringed(v2, ringOn, rest), true, `${target}, the click: ringed`)
    await v2.keyboard.press('Shift')
    assert.equal(await ringed(v2, ringOn, rest), true, `${target}, Shift: still ringed`)
    await v2.keyboard.type('Ab')
    assert.equal(await ringed(v2, ringOn, rest), true, `${target}, typing: still ringed`)
  }
})

test('the legacy AppScaffold\'s menu: an entry clicked, then Shift alone: no ring; Tab rings the next', { skip }, async () => {
  await home(legacy)
  const entry = label => `a.inator-menu-entry[href="#${label}"]`
  const rest = { dashboard: await ring(legacy, entry('/')), people: await ring(legacy, entry('/people')) }
  await legacy.click(entry('/'))
  await legacy.mouse.move(1000, 700)
  await legacy.keyboard.press('Shift')
  assert.equal(await ringed(legacy, entry('/'), rest.dashboard), false, 'clicked, then Shift: no ring')
  await legacy.keyboard.press('Tab')
  assert.equal(await focusedId(legacy), 'People')
  assert.equal(await ringed(legacy, entry('/people'), rest.people), true, 'Tab: the ring on the next entry')
})

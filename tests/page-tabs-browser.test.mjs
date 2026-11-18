import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage, settled, until } from './support/browser.mjs'

// PageTabs reorderable (dashinator3000's builder strip; thinginator3000's
// dashboards, 2026-11-17): a real mouse drags a tab along its group in
// Chromium; it never goes into the other group, and a drag is no click.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/page-tabs-page.mjs')
})
after(closeBrowser)

const centre = async (label) => page.evaluate((label) => {
  const tab = [...document.querySelectorAll('[role="tab"]')].find(tab => tab.textContent.trim() === label)
  const { left, top, width, height } = tab.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}, label)
const labels = () => page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map(tab => tab.textContent.trim()))
const state = () => page.evaluate(() => JSON.parse(JSON.stringify({ open: window.state.open, reorders: window.state.reorders })))

/** Drag the tab `label` to `to`; `held()` runs while it is held there. */
async function drag(label, to, held = async () => {}) {
  const from = await centre(label)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await settled(page, 0)
  await held()
  await page.mouse.up()
  await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
}

test('a tab dragged past the next one of its group goes there; the drag opens nothing', { skip }, async () => {
  await page.evaluate(() => window.reset())
  const office = await centre('Office')
  await drag('Home', { x: office.x + 10, y: office.y })
  assert.deepEqual(await state(), { open: 'home', reorders: [['shared', ['garage', 'office', 'home']]] })
  assert.deepEqual(await labels(), ['Garage', 'Office', 'Home', 'Mine', 'Wishes'])
})

test('a tab dragged over the other group stays in its own', { skip }, async () => {
  await page.evaluate(() => window.reset())
  const wishes = await centre('Wishes')
  await drag('Garage', wishes, async () => {
    // The slot stays among the shared tabs: the own group shows none.
    const active = await page.evaluate(() => [...document.querySelectorAll('.ik-page-tabs__group')].map(group => group.classList.contains('ik-reorder-active')))
    assert.deepEqual(active, [true, false])
  })
  const { reorders } = await state()
  assert.ok(reorders.every(([group]) => group === 'shared'), JSON.stringify(reorders))
  assert.deepEqual((await labels()).slice(3), ['Mine', 'Wishes'])
  // A plain click still opens a tab.
  const mine = await centre('Mine')
  await page.mouse.click(mine.x, mine.y)
  assert.equal(await until(page, () => window.state.open, 'mine'), 'mine')
})

test('a tab held at the edge of a strip that scrolls sideways scrolls it and goes past what was in view', { skip }, async () => {
  await page.evaluate(() => window.crowd())
  await settled(page, 0)
  const strip = () => page.evaluate(() => {
    const list = document.querySelector('.ik-page-tabs__list')
    const { left, right, top, height } = list.getBoundingClientRect()
    return { left, right, y: top + height / 2, scrollLeft: list.scrollLeft, overflows: list.scrollWidth > list.clientWidth }
  })
  const before = await strip()
  assert.ok(before.overflows)
  assert.equal(before.scrollLeft, 0)
  // The last tab wholly in view before the drag.
  const inView = await page.evaluate((right) => [...document.querySelectorAll('[role="tab"]')]
    .filter(tab => tab.getBoundingClientRect().right <= right).length, before.right)
  await drag('Page 1', { x: before.right - 4, y: before.y }, async () => {
    await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft > 300, true)
  })
  assert.ok((await strip()).scrollLeft > 300)
  const order = (await labels())
  assert.ok(order.indexOf('Page 1') >= inView, `${order.indexOf('Page 1')} < ${inView}: ${order.join(', ')}`)
  await page.evaluate(() => window.reset())
})

// Pages with very long names (thinginator's dashboards, 2026-11-17: the last
// tabs ran off the strip, out of reach).
const strip = () => page.evaluate(() => {
  const list = document.querySelector('.ik-page-tabs__list')
  const box = list.getBoundingClientRect()
  const inView = [...list.querySelectorAll('[role="tab"]')].map((tab) => {
    const at = tab.getBoundingClientRect()
    return at.left >= box.left - 0.5 && at.right <= box.right + 0.5
  })
  return { left: box.left, right: box.right, y: box.top + box.height / 2, scrollLeft: list.scrollLeft, end: list.scrollWidth - list.clientWidth, inView, mask: getComputedStyle(list).maskImage }
})

const activeInView = () => until(page, () => {
  const list = document.querySelector('.ik-page-tabs__list')
  const box = list.getBoundingClientRect()
  const at = document.querySelector('[aria-selected="true"]').getBoundingClientRect()
  return at.left >= box.left - 0.5 && at.right <= box.right + 0.5
}, true)

test('a very long name is cut with an ellipsis, its whole kept in the title and the accessible name', { skip }, async () => {
  await page.evaluate(() => window.long('l1'))
  await settled(page, 0)
  const tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((tab) => {
    const label = tab.querySelector('.ik-page-tabs__label')
    return { width: tab.getBoundingClientRect().width, clipped: label.scrollWidth > label.clientWidth, overflow: getComputedStyle(label).textOverflow, title: tab.title, name: tab.textContent.trim() }
  }))
  const frame = await page.evaluate(() => document.querySelector('.ik-page-tabs__list').clientWidth)
  assert.equal(tabs.length, 6)
  for (const [at, tab] of tabs.entries()) {
    const full = `${'superlongpagename'.repeat(4)} ${at + 1}`
    // One name never takes the whole strip: the next tab shows beside it.
    assert.ok(tab.width <= 240.5 && tab.width < frame / 2, `${tab.width} of ${frame}`)
    assert.ok(tab.clipped)
    assert.equal(tab.overflow, 'ellipsis')
    assert.equal(tab.title, full)
    assert.equal(tab.name, full)
  }
  // A name that is not cut has no tooltip repeating it.
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map(tab => tab.hasAttribute('title'))), [false, false, false, false, false])
})

// A strip as wide as the row already, scrolled to its end: tabs growing
// wider leave its box as it is and its scroll where it was, so only the
// tabs' own size says the end now hides tabs.
test('tabs growing wider in a strip of the same width (the fonts swapping in) fade the side that now hides tabs; the fonts loaded bring the open tab back into view', { skip }, async () => {
  await page.evaluate(() => { window.crowd(); window.state.open = 'p12' })
  // The open tab's smooth scroll has reached the end and stopped.
  assert.equal(await until(page, () => {
    const list = document.querySelector('.ik-page-tabs__list')
    return list.scrollLeft >= list.scrollWidth - list.clientWidth - 1
  }, true), true)
  await settled(page, 100)
  assert.equal(await activeInView(), true)
  const scrolled = () => page.evaluate(() => document.querySelector('.ik-page-tabs__list').scrollLeft)
  // A wheel the strip passes on (it is at its end) and a click on the open
  // tab move nothing: the face loaded below still brings the tab back.
  const box = await strip()
  await page.mouse.move(box.left + 50, box.y)
  await page.mouse.wheel(0, 200)
  const open = await centre('Page 12')
  await page.mouse.click(open.x, open.y)
  await settled(page, 100)
  const at = await scrolled()
  assert.ok(at >= box.end - 1, `${at} < ${box.end}`)
  const mask = () => getComputedStyle(document.querySelector('.ik-page-tabs__list')).maskImage
  // At the end: only the start fades.
  assert.doesNotMatch(await page.evaluate(mask), /calc/)
  await page.evaluate(() => {
    const style = document.createElement('style')
    style.id = 'wide'
    style.textContent = '.ik-page-tabs__tab { letter-spacing: 6px }'
    document.head.append(style)
  })
  // Both sides fade.
  assert.match(await until(page, () => getComputedStyle(document.querySelector('.ik-page-tabs__list')).maskImage, 'x', { timeout: 500 }), /calc/)
  // Not scrolled: the tabs' own size made the end fade.
  assert.equal(await scrolled(), at)
  assert.equal((await strip()).inView[11], false)
  await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone')))
  assert.equal(await activeInView(), true)
  await page.evaluate(() => { document.getElementById('wide').remove(); window.reset() })
})

test('a face loading while the strip is still on its way to the open tab brings the tab into view all the same', { skip }, async () => {
  await page.evaluate(() => window.crowd())
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  await settled(page, 100)
  // Another tab opened (a smooth scroll), the tabs widened and the face
  // loaded two frames later, while the strip is still moving.
  await page.evaluate(() => new Promise((done) => {
    window.state.open = 'p12'
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const style = document.createElement('style')
      style.id = 'wide'
      style.textContent = '.ik-page-tabs__tab { letter-spacing: 6px }'
      document.head.append(style)
      document.fonts.dispatchEvent(new Event('loadingdone'))
      done()
    }))
  }))
  assert.equal(await activeInView(), true)
  await page.evaluate(() => { document.getElementById('wide').remove(); window.reset() })
})

// The way a reveal came (p1 at 0 to p12 at the end) counts as not moved only
// while the strip is still on it.
test('a face loading after the user moved back over the way a reveal came leaves the strip there', { skip }, async () => {
  const list = () => page.evaluate(() => {
    const element = document.querySelector('.ik-page-tabs__list')
    return { left: element.scrollLeft, end: element.scrollWidth - element.clientWidth }
  })
  const fromStart = async () => {
    await page.evaluate(() => { window.state.open = 'p1' })
    await page.evaluate(() => document.querySelector('.ik-page-tabs__list').scrollTo({ left: 0, behavior: 'instant' }))
    assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
    await settled(page, 100)
  }
  await page.evaluate(() => window.crowd())
  await fromStart()
  // Arrived, then swiped back (no wheel): stays.
  await page.evaluate(() => { window.state.open = 'p12' })
  assert.equal(await until(page, () => {
    const element = document.querySelector('.ik-page-tabs__list')
    return element.scrollLeft >= element.scrollWidth - element.clientWidth - 1
  }, true), true)
  await settled(page, 100)
  const { end } = await list()
  await page.evaluate((left) => document.querySelector('.ik-page-tabs__list').scrollTo({ left, behavior: 'instant' }), Math.round(end / 3))
  await settled(page, 100)
  const swiped = (await list()).left
  await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone')))
  await settled(page, 100)
  assert.equal((await list()).left, swiped)
  // A wheel turned back while the reveal is still on its way: stays.
  await fromStart()
  const wheeled = await page.evaluate(() => new Promise((done) => {
    const element = document.querySelector('.ik-page-tabs__list')
    window.state.open = 'p12'
    // Once it is a third of the way along.
    const along = () => {
      if (element.scrollLeft < (element.scrollWidth - element.clientWidth) / 3) return requestAnimationFrame(along)
      element.dispatchEvent(new WheelEvent('wheel', { deltaY: -40, bubbles: true, cancelable: true }))
      done(element.scrollLeft)
    }
    requestAnimationFrame(along)
  }))
  await settled(page, 100)
  assert.ok(wheeled > 0 && wheeled < end - 1, `${wheeled} of ${end}`)
  assert.equal((await list()).left, wheeled)
  await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone')))
  await settled(page, 100)
  assert.equal((await list()).left, wheeled)
  // A finger put on the strip and swiped back while the reveal is on its way: stays.
  await fromStart()
  const touched = await page.evaluate(() => new Promise((done) => {
    const element = document.querySelector('.ik-page-tabs__list')
    window.state.open = 'p12'
    const along = () => {
      if (element.scrollLeft < (element.scrollWidth - element.clientWidth) / 3) return requestAnimationFrame(along)
      element.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }))
      element.scrollTo({ left: element.scrollLeft - 40, behavior: 'instant' })
      done(element.scrollLeft)
    }
    requestAnimationFrame(along)
  }))
  await settled(page, 100)
  assert.ok(touched > 0 && touched < end - 1, `${touched} of ${end}`)
  await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone')))
  await settled(page, 100)
  assert.equal((await list()).left, touched)
  await page.evaluate(() => window.reset())
})

test('a face loading after the user has scrolled the strip leaves it where the user put it', { skip }, async () => {
  await page.evaluate(() => window.long('l1'))
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  await settled(page, 0)
  const start = await strip()
  await page.mouse.move(start.left + 100, start.y)
  for (let turn = 0; turn < 20; turn++) await page.mouse.wheel(0, 200)
  assert.equal(await until(page, () => {
    const list = document.querySelector('.ik-page-tabs__list')
    return list.scrollLeft >= list.scrollWidth - list.clientWidth - 1
  }, true), true)
  const end = (await strip()).scrollLeft
  await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone')))
  await settled(page, 100)
  assert.equal((await strip()).scrollLeft, end)
  await page.evaluate(() => window.reset())
})

test('opened on its last tab, the strip shows it; Home and End bring the first and the last into view', { skip }, async () => {
  // As a dashboard loads: one page (no strip), then its pages, the last one open.
  await page.evaluate(() => { window.state.tabs = window.state.tabs.slice(0, 1) })
  await settled(page, 0)
  assert.equal(await page.evaluate(() => document.querySelector('.ik-page-tabs')), null)
  await page.evaluate(() => window.long('l6'))
  await settled(page, 0)
  const first = await strip()
  assert.ok(first.end > 0)
  assert.equal(first.inView[5], true, JSON.stringify(first))
  assert.ok(first.scrollLeft > 0)
  await page.evaluate(() => document.getElementById(document.querySelector('[aria-selected="true"]').id).focus())
  await page.keyboard.press('Home')
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  assert.equal((await strip()).inView[0], true)
  await page.keyboard.press('End')
  assert.equal(await until(page, () => window.state.open, 'l6'), 'l6')
  assert.equal(await activeInView(), true)
  // The application opening a page out of view scrolls to it too.
  await page.keyboard.press('Home')
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  await page.evaluate(() => { window.state.open = 'l5' })
  assert.equal(await until(page, () => {
    const list = document.querySelector('.ik-page-tabs__list')
    const box = list.getBoundingClientRect()
    const at = document.querySelector('[aria-selected="true"]').getBoundingClientRect()
    return at.left >= box.left && at.right <= box.right
  }, true), true)
})

test('tabs growing narrower in a strip of the same width (their max width changed) drop the fade once nothing is hidden', { skip }, async () => {
  await page.evaluate(() => window.long('l1'))
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  await settled(page, 0)
  assert.match((await strip()).mask, /gradient/)
  await page.evaluate(() => document.querySelector('.ik-page-tabs').style.setProperty('--ik-page-tabs-tab-max-width', '4rem'))
  assert.equal(await until(page, () => getComputedStyle(document.querySelector('.ik-page-tabs__list')).maskImage, 'none', { timeout: 1000 }), 'none')
  const fits = await strip()
  assert.equal(fits.end, 0)
  await page.evaluate(() => document.querySelector('.ik-page-tabs').style.removeProperty('--ik-page-tabs-tab-max-width'))
})

test('→ to a tab partly in view scrolls it wholly into view', { skip }, async () => {
  await page.evaluate(() => window.long('l4'))
  await settled(page, 0)
  // l5 half out of the strip's right edge.
  const half = await page.evaluate(() => {
    const list = document.querySelector('.ik-page-tabs__list')
    const box = list.getBoundingClientRect()
    const next = document.querySelector('[data-tab-id="l5"]').getBoundingClientRect()
    list.scrollTo({ left: list.scrollLeft + next.left + next.width / 2 - box.right, behavior: 'instant' })
    document.querySelector('[data-tab-id="l4"]').focus()
    const at = document.querySelector('[data-tab-id="l5"]').getBoundingClientRect()
    return at.left < box.right && at.right > box.right
  })
  assert.equal(half, true)
  await page.keyboard.press('ArrowRight')
  assert.equal(await until(page, () => window.state.open, 'l5'), 'l5')
  assert.equal(await activeInView(), true)
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.tabId), 'l5')
})

test('the strip growing narrower keeps the open tab in view', { skip }, async () => {
  await page.evaluate(() => window.long('l6'))
  assert.equal(await activeInView(), true)
  await page.evaluate(() => { window.state.width = 600 })
  await settled(page, 0)
  assert.equal(await activeInView(), true)
  await page.evaluate(() => window.reset())
})

test('a plain mouse wheel over the strip scrolls it along to the last tab; the side hiding tabs fades', { skip }, async () => {
  await page.evaluate(() => window.long('l1'))
  assert.equal(await until(page, () => document.querySelector('.ik-page-tabs__list').scrollLeft, 0), 0)
  await settled(page, 0)
  const start = await strip()
  assert.equal(start.inView[5], false)
  assert.match(start.mask, /gradient/)
  await page.mouse.move(start.left + 100, start.y)
  for (let turn = 0; turn < 20; turn++) await page.mouse.wheel(0, 200)
  assert.equal(await until(page, () => {
    const list = document.querySelector('.ik-page-tabs__list')
    return list.scrollLeft >= list.scrollWidth - list.clientWidth - 1
  }, true), true)
  const end = await strip()
  assert.equal(end.inView[5], true)
  assert.match(end.mask, /gradient/)
  // A mouse set to scroll a page at a time moves the strip by its width.
  await page.evaluate(() => document.querySelector('.ik-page-tabs__list').scrollTo({ left: 0, behavior: 'instant' }))
  const moved = await page.evaluate(() => {
    const list = document.querySelector('.ik-page-tabs__list')
    list.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, deltaMode: WheelEvent.DOM_DELTA_PAGE, bubbles: true, cancelable: true }))
    return { left: list.scrollLeft, width: list.clientWidth, end: list.scrollWidth - list.clientWidth }
  })
  assert.ok(Math.abs(moved.left - Math.min(moved.width, moved.end)) <= 1, JSON.stringify(moved))
  // Nothing hidden, nothing faded.
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  assert.equal((await strip()).mask, 'none')
})

test('the tools after long tabs stay in view; the strip scrolls, not the page', { skip }, async () => {
  await page.evaluate(() => window.long('l6'))
  await settled(page, 0)
  const at = await page.evaluate(() => {
    const frame = document.getElementById('frame').getBoundingClientRect()
    const tool = document.getElementById('add-page').getBoundingClientRect()
    const tabs = document.querySelector('.ik-page-tabs').getBoundingClientRect()
    return { frame: frame.right - 24, tool: tool.right, toolWidth: tool.width, tabs: tabs.right, page: document.documentElement.scrollWidth, view: window.innerWidth }
  })
  assert.ok(at.toolWidth > 0)
  assert.ok(at.tool <= at.frame + 0.5, JSON.stringify(at))
  assert.ok(at.tabs <= at.frame + 0.5, JSON.stringify(at))
  assert.ok(at.page <= at.view, JSON.stringify(at))
  await page.evaluate(() => window.reset())
})

test('the tools stand right after the last tab, as a browser\'s new-tab button', { skip }, async () => {
  await page.evaluate(() => { window.reset(); window.state.tools = true })
  await settled(page, 0)
  const at = await page.evaluate(() => ({
    last: [...document.querySelectorAll('[role="tab"]')].at(-1).getBoundingClientRect().right,
    add: document.getElementById('add-page').getBoundingClientRect().left,
    actions: document.getElementById('page-actions').getBoundingClientRect().left,
  }))
  assert.ok(at.add > at.last && at.add - at.last <= 8, JSON.stringify(at))
  assert.ok(at.actions > at.add, JSON.stringify(at))
  await page.evaluate(() => window.reset())
})

// Where the strip clips (it scrolls): the slot of a dragged tab, by the
// group's ::after at --ik-reorder-slot-*, and the open tab's underline.
const drawn = () => page.evaluate(() => {
  const list = document.querySelector('.ik-page-tabs__list')
  const box = list.getBoundingClientRect()
  const view = { left: box.left + list.clientLeft, top: box.top + list.clientTop, right: box.left + list.clientLeft + list.clientWidth, bottom: box.top + list.clientTop + list.clientHeight }
  const group = document.querySelector('.ik-reorder-active')
  let slot = null
  if (group) {
    const at = group.getBoundingClientRect()
    const after = getComputedStyle(group, '::after')
    const left = at.left + parseFloat(after.left)
    const top = at.top + parseFloat(after.top)
    slot = { left, top, right: left + parseFloat(after.width), bottom: top + parseFloat(after.height) }
  }
  const open = document.querySelector('.ik-page-tabs__tab--active')
  const underline = open.getBoundingClientRect().bottom - parseFloat(getComputedStyle(open, '::after').bottom)
  return { view, slot, underline, rises: list.scrollHeight - list.clientHeight }
})
const inside = (box, view) => box.left >= view.left + 1 && box.top >= view.top + 1 && box.right <= view.right - 1 && box.bottom <= view.bottom - 1

test('a dragged tab\'s slot at the first and at the last place, and the open tab\'s underline, are drawn whole inside the strip', { skip }, async () => {
  await page.evaluate(() => window.crowd())
  await settled(page, 0)
  const rest = await drawn()
  assert.ok(rest.underline <= rest.view.bottom, JSON.stringify(rest))
  assert.equal(rest.rises, 0)
  const hold = async (which, dx) => {
    const tab = await page.evaluate((which) => {
      const { left, top, width, height } = [...document.querySelectorAll('[role="tab"]')].at(which).getBoundingClientRect()
      return { x: left + width / 2, y: top + height / 2 }
    }, which)
    await page.mouse.move(tab.x, tab.y)
    await page.mouse.down()
    await page.mouse.move(tab.x + dx, tab.y, { steps: 6 })
    await settled(page, 0)
    const at = await drawn()
    await page.mouse.up()
    await until(page, () => !!document.querySelector('.ik-reorder-active, .ik-reorder-lifted'), false)
    return at
  }
  const first = await hold(0, 6)
  assert.ok(first.slot && inside(first.slot, first.view), JSON.stringify(first))
  await page.evaluate(() => { const list = document.querySelector('.ik-page-tabs__list'); list.scrollLeft = list.scrollWidth })
  await settled(page, 0)
  const last = await hold(-1, -6)
  assert.ok(last.slot && inside(last.slot, last.view), JSON.stringify(last))
  await page.evaluate(() => window.reset())
})

test('on a touch screen a finger hits each tool 44px square, each one only itself', { skip }, async () => {
  const touch = await openPage('../fixtures/page-tabs-page.mjs', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } })
  await touch.evaluate(() => { window.long('l6'); window.state.width = 342 })
  await settled(touch, 0)
  const hits = await touch.evaluate(() => ['add-page', 'page-actions'].map((id) => {
    const button = document.getElementById(id)
    const { left, top, width, height } = button.getBoundingClientRect()
    const x = left + width / 2
    const y = top + height / 2
    const reach = [[-21, 0], [21, 0], [0, -21], [0, 21]]
    return { id, size: [width, height], hit: reach.map(([dx, dy]) => button.contains(document.elementFromPoint(x + dx, y + dy))) }
  }))
  for (const { id, size, hit } of hits) assert.deepEqual(hit, [true, true, true, true], `${id} ${size}`)
  // Two tabs and the tools: the last tab keeps its own right edge.
  await touch.evaluate(() => { window.reset(); window.state.width = 342; window.state.tools = true; window.state.tabs = window.state.tabs.slice(0, 2) })
  await settled(touch, 0)
  const edge = await touch.evaluate(() => {
    const tab = [...document.querySelectorAll('[role="tab"]')].at(-1)
    const { right, top, height } = tab.getBoundingClientRect()
    return [1, 2, 3].map(dx => tab.contains(document.elementFromPoint(right - dx, top + height / 2)))
  })
  assert.deepEqual(edge, [true, true, true])
  const page = await touch.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  assert.ok(page <= 0, String(page))
  await touch.close()
})

// A side with pages out of view shows a chevron (Misaka, 2026-11-18: on a
// phone the cut last tab and the faint fade did not say there were more).
const chevrons = (target = page) => target.evaluate(() => Object.fromEntries(['Previous pages', 'More pages'].map((label) => {
  const button = document.querySelector(`[aria-label="${label}"]`)
  return [label === 'More pages' ? 'more' : 'previous', !!button?.checkVisibility()]
})))
const scrollLeft = () => page.evaluate(() => document.querySelector('.ik-page-tabs__list').scrollLeft)
// The strip's scrollLeft once it has stayed put for ten frames.
const still = () => page.evaluate(() => new Promise((done) => {
  const list = document.querySelector('.ik-page-tabs__list')
  let last = -1
  let same = 0
  const look = () => {
    same = list.scrollLeft === last ? same + 1 : 0
    last = list.scrollLeft
    if (same >= 10) done(last)
    else requestAnimationFrame(look)
  }
  look()
}))

test('a chevron shows on each side that hides tabs and only there; it moves the strip a width along, and goes at the end', { skip }, async () => {
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  assert.deepEqual(await chevrons(), { previous: false, more: false })
  await page.evaluate(() => { window.long('l1'); window.state.width = 600 })
  await settled(page, 0)
  await still()
  assert.equal(await scrollLeft(), 0)
  assert.deepEqual(await chevrons(), { previous: false, more: true })
  const { end, width } = await page.evaluate(() => {
    const list = document.querySelector('.ik-page-tabs__list')
    return { end: list.scrollWidth - list.clientWidth, width: list.clientWidth }
  })
  // About a strip's width along: less than one, so the tab cut at that side stays in view.
  await page.getByRole('button', { name: 'More pages' }).click()
  const step = await still()
  assert.ok(step > width / 2 && step < width, JSON.stringify({ step, width }))
  assert.deepEqual(await chevrons(), { previous: true, more: true })
  assert.equal(await page.evaluate(() => window.state.open), 'l1')
  for (let i = 0; i < 12 && (await chevrons()).more; i++) {
    await page.getByRole('button', { name: 'More pages' }).click()
    await still()
  }
  assert.ok(await scrollLeft() >= end - 1)
  assert.deepEqual(await chevrons(), { previous: true, more: false })
  await page.getByRole('button', { name: 'Previous pages' }).click()
  const back = end - await still()
  assert.ok(back > width / 2 && back < width, JSON.stringify({ back, width }))
  assert.deepEqual(await chevrons(), { previous: true, more: true })
  // The row growing wide enough for every tab takes them away.
  await page.evaluate(() => { window.state.width = 9000 })
  await settled(page, 300)
  assert.deepEqual(await chevrons(), { previous: false, more: false })
  await page.evaluate(() => window.reset())
})

test('the chevrons are out of the Tab order and cover neither the open tab nor the tools', { skip }, async () => {
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  await page.evaluate(() => { window.long('l3'); window.state.width = 600 })
  await settled(page, 0)
  await still()
  assert.deepEqual(await chevrons(), { previous: true, more: true })
  const hits = await page.evaluate(() => {
    const at = (element, dx) => { const r = element.getBoundingClientRect(); return document.elementFromPoint(dx < 0 ? r.right + dx : r.left + dx, r.top + r.height / 2) }
    const tab = document.querySelector('[aria-selected="true"]')
    const add = document.getElementById('add-page')
    return {
      tab: [at(tab, 2), at(tab, -2)].map(hit => tab.contains(hit)),
      add: add.contains(at(add, 2)),
    }
  })
  assert.deepEqual(hits, { tab: [true, true], add: true })
  await page.evaluate(() => document.querySelector('[aria-selected="true"]').focus())
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'add-page')
  await page.evaluate(() => window.reset())
})

test('while a tab is dragged the chevrons step aside, and come back once it is dropped', { skip }, async () => {
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  await page.evaluate(() => { window.long('l1'); window.state.width = 600 })
  await settled(page, 0)
  assert.deepEqual(await chevrons(), { previous: false, more: true })
  const label = await page.evaluate(() => document.querySelector('[aria-selected="true"]').textContent.trim())
  const from = await centre(label)
  let during
  await drag(label, { x: from.x + 10, y: from.y }, async () => { during = await chevrons() })
  assert.deepEqual(during, { previous: false, more: false })
  assert.deepEqual(await chevrons(), { previous: false, more: true })
  await page.evaluate(() => window.reset())
})

// The tablist reaches 3px past the strip at each end (room for a focus ring);
// a chevron's backdrop covers that too, so no sliver of a tab's name shows
// on the outer side of the chevron (Misaka, 2026-11-18: "› r" at the edge).
test('nothing of the tabs shows past a chevron at the edge of the strip', { skip }, async () => {
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  await page.evaluate(() => { window.long('l1'); window.state.width = 600 })
  await settled(page, 0)
  const end = await page.evaluate(() => { const l = document.querySelector('.ik-page-tabs__list'); return l.scrollWidth - l.clientWidth })
  for (const at of [0.2, 0.35, 0.5, 0.65, 0.8]) {
    await page.evaluate((left) => { document.querySelector('.ik-page-tabs__list').scrollTo({ left, behavior: 'instant' }) }, Math.round(end * at))
    await still()
    assert.deepEqual(await chevrons(), { previous: true, more: true })
    const png = (await page.screenshot()).toString('base64')
    const ink = await page.evaluate(async (png) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0)
      const scale = image.width / innerWidth
      const { data, width } = context.getImageData(0, 0, image.width, image.height)
      const pixel = (x, y) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)]
      const list = document.querySelector('.ik-page-tabs__list').getBoundingClientRect()
      return ['Previous pages', 'More pages'].map((label) => {
        const button = document.querySelector(`[aria-label="${label}"]`).getBoundingClientRect()
        const [from, to] = label === 'More pages' ? [button.right, list.right] : [list.left, button.left]
        // The backdrop: the button's outermost device pixel column, where its fade is solid.
        const edge = Math.floor((label === 'More pages' ? button.right : button.left) * scale) - (label === 'More pages' ? 1 : 0)
        let most = 0
        for (let y = Math.ceil(button.top * scale); y < Math.floor((button.bottom - 2) * scale); y++) {
          const backdrop = pixel(edge, y)
          for (let x = Math.floor(from * scale); x < Math.ceil(to * scale); x++) {
            most = Math.max(most, ...pixel(x, y).map((c, i) => Math.abs(c - backdrop[i])))
          }
        }
        return most
      })
    }, png)
    assert.ok(ink.every(most => most <= 2), JSON.stringify({ at, ink }))
  }
  await page.evaluate(() => window.reset())
})

test('a mouse over a chevron lights it', { skip }, async () => {
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  await page.evaluate(() => { window.long('l1'); window.state.width = 600 })
  await settled(page, 0)
  const lit = () => page.evaluate(() => getComputedStyle(document.querySelector('[aria-label="More pages"] svg')).color)
  await page.mouse.move(0, 0)
  const atRest = await lit()
  await page.hover('[aria-label="More pages"]')
  assert.notEqual(await lit(), atRest)
  await page.mouse.move(0, 0)
  await page.evaluate(() => window.reset())
})

test('with reduced motion a chevron moves the strip at once', { skip }, async () => {
  await page.evaluate(() => window.reset())
  await settled(page, 0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => window.long('l1'))
  await settled(page, 0)
  const moved = await page.evaluate(() => {
    document.querySelector('[aria-label="More pages"]').click()
    return document.querySelector('.ik-page-tabs__list').scrollLeft
  })
  assert.ok(moved > 0, String(moved))
  await page.emulateMedia({ reducedMotion: null })
  await page.evaluate(() => window.reset())
})

test('on a touch screen a finger hits a chevron 44px square, and the page does not grow sideways', { skip }, async () => {
  const touch = await openPage('../fixtures/page-tabs-page.mjs', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } })
  await touch.evaluate(() => { window.long('l1'); window.state.width = 342 })
  await settled(touch, 0)
  assert.deepEqual(await chevrons(touch), { previous: false, more: true })
  const hit = await touch.evaluate(() => {
    const button = document.querySelector('[aria-label="More pages"]')
    const { left, top, width, height } = button.getBoundingClientRect()
    const x = left + width / 2
    const y = top + height / 2
    return { size: [width, height], reach: [[-21, 0], [21, 0], [0, -21], [0, 21]].map(([dx, dy]) => button.contains(document.elementFromPoint(x + dx, y + dy))) }
  })
  assert.deepEqual(hit.reach, [true, true, true, true], JSON.stringify(hit))
  const lit = () => touch.evaluate(() => getComputedStyle(document.querySelector('[aria-label="More pages"] svg')).color)
  const atRest = await lit()
  await touch.tap('[aria-label="More pages"]')
  assert.ok(await until(touch, () => document.querySelector('.ik-page-tabs__list').scrollLeft > 0, true), true)
  assert.equal((await chevrons(touch)).previous, true)
  // The tap leaves the chevron as it was, not lit as under a mouse.
  assert.equal(await lit(), atRest)
  const page = await touch.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  assert.ok(page <= 0, String(page))
  await touch.close()
})

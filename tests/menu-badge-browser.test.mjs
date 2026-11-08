import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A menu entry's live badge (`menuItem(..., { badge })`): cookinator shows how
// far a drink has poured next to Coffee ("Coffee 45%") on every page. The
// badge follows its ref or getter while the menu is open, sits at the row's
// end in the brand colour and mono, leaves a long label to give way with an
// ellipsis, and disappears when the value is empty. The collapsed sidebar has
// no room for text, so the entry shows a dot on its icon instead. In the phone
// drawer the badge reads as on the desktop.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/menu-badge-page.mjs')
})
after(closeBrowser)

async function reset(width = 1280) {
  await page.setViewportSize({ width, height: 800 })
  await page.evaluate(() => {
    window.badges.coffee = '45%'
    window.badges.long = '3'
  })
  await page.waitForTimeout(100)
}

/** The entry's link, its badge and its row, measured in the first visible menu. */
const entry = (href) => page.evaluate((href) => {
  const link = [...document.querySelectorAll(`a[href="${href}"]`)].find(a => a.checkVisibility())
  if (!link) return null
  const row = link.closest('.n-menu-item-content')
  const badge = link.querySelector('.inator-menu-badge')
  const label = link.querySelector('.inator-menu-entry__label') ?? link
  const box = element => element.getBoundingClientRect().toJSON()
  const dot = row.querySelector('.inator-menu-badge-dot')
  return {
    text: link.textContent,
    row: box(row),
    rowPaddingRight: parseFloat(getComputedStyle(row).paddingRight),
    label: box(label),
    labelClipped: label.scrollWidth > label.clientWidth,
    labelEllipsis: getComputedStyle(label).textOverflow,
    badge: badge && { text: badge.textContent, box: box(badge), color: getComputedStyle(badge).color, font: getComputedStyle(badge).fontFamily },
    dot: dot && dot.checkVisibility() ? { box: box(dot), icon: box(row.querySelector('.n-menu-item-content__icon')) } : null,
  }
}, href)

const set = async (name, value) => {
  await page.evaluate(([name, value]) => { window.badges[name] = value }, [name, value])
  await page.waitForTimeout(50)
}

test('the badge sits at the end of its entry in the brand colour and mono, and follows its value', { skip }, async () => {
  await reset()
  const coffee = await entry('#/coffee')
  assert.equal(coffee.text, 'Coffee45%')
  assert.equal(coffee.badge.color, 'rgb(255, 122, 26)', 'the brand colour')
  assert.match(coffee.badge.font, /JetBrains Mono/)
  assert.ok(coffee.label.right < coffee.badge.box.left, 'after the label')
  assert.ok(Math.abs(coffee.row.right - coffee.rowPaddingRight - coffee.badge.box.right) <= 1,
    `at the row's end (${coffee.badge.box.right} vs ${coffee.row.right} - ${coffee.rowPaddingRight})`)
  const name = await page.getByRole('link', { name: 'Coffee 45%' }).count()
  assert.equal(name, 1, 'the badge is part of what the entry reads as')

  await set('coffee', '46%')
  assert.equal((await entry('#/coffee')).badge.text, '46%')
  await set('coffee', null)
  const idle = await entry('#/coffee')
  assert.equal(idle.badge, null, 'no badge for no value')
  assert.equal(idle.text, 'Coffee')
  await set('coffee', '  ')
  assert.equal((await entry('#/coffee')).badge, null, 'nor for a blank one')
  assert.equal((await entry('#/places')).text, 'Places', 'an entry without a badge reads as before')
})

test('a long label gives way to its badge with an ellipsis; the badge stays whole inside the row', { skip }, async () => {
  await reset()
  const long = await entry('#/shopping')
  assert.equal(long.badge.text, '3')
  assert.equal(long.labelClipped, true, 'the label is cut')
  assert.equal(long.labelEllipsis, 'ellipsis')
  assert.ok(long.label.right <= long.badge.box.left, 'the label ends before the badge')
  assert.ok(long.badge.box.right <= long.row.right, 'the badge is inside the row')
  await set('long', '12')
  assert.equal((await entry('#/shopping')).badge.text, '12', 'a getter is followed too')
})

test('the collapsed sidebar shows a dot on the icon while the entry has a badge', { skip }, async () => {
  await reset()
  await page.click('.n-layout-toggle-button')
  await page.waitForTimeout(500)
  try {
    const coffee = await page.evaluate(() => {
      const row = document.querySelector('.n-menu-item-content:has(a[href="#/coffee"])')
      const dot = row.querySelector('.inator-menu-badge-dot')
      return {
        collapsed: row.closest('.n-menu').classList.contains('n-menu--collapsed'),
        dot: dot?.checkVisibility() ? dot.getBoundingClientRect().toJSON() : null,
        icon: row.querySelector('.n-menu-item-content__icon').getBoundingClientRect().toJSON(),
        sider: row.closest('.n-layout-sider').getBoundingClientRect().toJSON(),
      }
    })
    assert.equal(coffee.collapsed, true)
    assert.ok(coffee.dot, 'a dot shows')
    assert.ok(coffee.dot.width >= 6 && coffee.dot.width <= 10, `a small dot (${coffee.dot.width})`)
    // On the icon's top right corner, inside the collapsed sidebar.
    assert.ok(coffee.dot.left > coffee.icon.left + coffee.icon.width / 2, 'on the right half of the icon')
    assert.ok(coffee.dot.top < coffee.icon.top + coffee.icon.height / 2, 'on the top half of the icon')
    assert.ok(coffee.dot.right <= coffee.sider.right, 'inside the sidebar')
    const others = await page.evaluate(() => [...document.querySelectorAll('.inator-menu-badge-dot')]
      .filter(dot => dot.checkVisibility()).map(dot => dot.closest('.n-menu-item-content').querySelector('a').getAttribute('href')))
    assert.deepEqual(others, ['#/coffee', '#/shopping'], 'only entries with a badge')

    await set('coffee', null)
    const gone = await page.evaluate(() => document.querySelector('.n-menu-item-content:has(a[href="#/coffee"]) .inator-menu-badge-dot'))
    assert.equal(gone, null, 'no dot once the value is gone')
  } finally {
    await page.click('.n-layout-toggle-button')
    await page.waitForTimeout(500)
  }
  const open = await entry('#/coffee')
  assert.equal(open.dot, null, 'the open sidebar shows the text, not the dot')
})

test('in the phone drawer the badge reads as on the desktop and follows its value', { skip }, async () => {
  await reset(390)
  await page.click('button[aria-label="Open menu"]')
  await page.waitForTimeout(400)
  try {
    const coffee = await entry('#/coffee')
    assert.ok(coffee.row.right <= 390, 'in the drawer')
    assert.equal(coffee.badge.text, '45%')
    assert.equal(coffee.badge.color, 'rgb(255, 122, 26)')
    assert.ok(Math.abs(coffee.row.right - coffee.rowPaddingRight - coffee.badge.box.right) <= 1, "at the row's end")
    assert.equal(coffee.dot, null, 'no dot: the drawer has room for the text')
    await set('coffee', '80%')
    assert.equal((await entry('#/coffee')).badge.text, '80%')
    await set('coffee', '')
    assert.equal((await entry('#/coffee')).badge, null)
  } finally {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
})

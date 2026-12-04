import assert from './support/assert.mjs'
import test, { after, before, describe } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Where a credential bar breaks its row is layout, so these run in Chromium
// against the built package: the root's bar and v2's (2.58.0), each.
let page
after(closeBrowser)
const FIXTURES = [
  { name: 'root', fixture: '../fixtures/credential-bar-page.mjs' },
  { name: 'v2', fixture: '../fixtures/v2-credential-bar-page.mjs' },
]

// mailinator3000's account page: a long login pushes "Proxy" to the row's end.
const MAIL = [
  { label: 'Login', value: 'very.long.mailbox.name.for.layout.checks@outlook-example.test' },
  { label: 'Password', value: 'secret', secret: true },
  { label: 'Client ID', value: 'secret', secret: true },
  { label: 'Refresh token', value: 'secret', secret: true },
  { label: 'Proxy', value: 'http://user:pass@198.51.100.7:8080', display: 'http://****@198.51.100.7:8080' },
]

// steaminator3000's: plain children between the items and a labelled trailing slot.
const STEAM = {
  items: [
    { label: 'Login', value: 'steam_account_login' },
    { label: 'Password', value: 'secret', secret: true },
    { label: '2FA', value: 'R7K2M', mono: true },
    { text: '24s' },
    { label: 'R-code', value: 'R12345', secret: true },
    { label: 'Email', value: 'steam.account.login@outlook-example.test' },
    { text: '↗ M3K' },
    { label: 'Notes', value: '' },
  ],
  trailingLabel: 'Bans',
  trailing: [{ text: 'Community' }, { text: 'Game' }],
}

/**
 * Render the bar `width` px wide and return, per label, the boxes of the
 * label and of what it names: the item's copy button, or else the box around
 * the plain children with the texts in `value` (an item's empty text, the
 * controls after a trailing label).
 */
function layout(width, bar, pairs) {
  return page.evaluate(async ({ width, bar, pairs }) => {
    await window.show({ width, ...bar })
    const box = (...elements) => {
      const rects = elements.map(element => element.getBoundingClientRect())
      const left = Math.min(...rects.map(rect => rect.left))
      const right = Math.max(...rects.map(rect => rect.right))
      const top = Math.min(...rects.map(rect => rect.top))
      const bottom = Math.max(...rects.map(rect => rect.bottom))
      return { left, right, top, bottom, width: right - left }
    }
    const leaves = [...document.querySelectorAll('#frame *')].filter(element => !element.children.length)
    const withText = text => leaves.find(element => element.textContent.trim() === text)
    return {
      bar: box(document.querySelector('#frame [role="group"]')),
      pairs: pairs.map(({ label, value }) => {
        const copy = document.querySelector(`#frame button[aria-label^="Copy ${label}:"]`)
        return {
          label,
          labelBox: box(withText(`${label}:`)),
          valueBox: copy ? box(copy) : box(...[value].flat().map(withText)),
        }
      }),
    }
  }, { width, bar, pairs })
}

// Beside, not above: the label's middle is level with some part of the value.
const sameLine = (a, b) => (a.top + a.bottom) / 2 > b.top && (a.top + a.bottom) / 2 < b.bottom
const pairsOf = items => items.filter(item => item.label).map(item => ({ label: item.label, value: 'Not configured' }))

const STEP = 3

/** Where some label sits on another line than its value: "Proxy: 990–1005px". */
async function splits(bar, pairs) {
  const ranges = new Map()
  for (let width = 160; width <= 1200; width += STEP) {
    const { pairs: measured } = await layout(width, bar, pairs)
    for (const { label, labelBox, valueBox } of measured) {
      if (sameLine(labelBox, valueBox)) continue
      const found = ranges.get(label) ?? ranges.set(label, []).get(label)
      const last = found.at(-1)
      if (last?.[1] === width - STEP) last[1] = width
      else found.push([width, width])
    }
  }
  return [...ranges].map(([label, found]) => (
    `${label}: ${found.map(([from, to]) => `${from}–${to}px`).join(', ')}`
  ))
}

for (const { name, fixture } of FIXTURES) {
  describe(`${name} CredentialBar`, () => {
    before(async () => {
      if (!skip) page = await openPage(fixture)
    })

    test('a label never ends one line while its value starts the next', { skip }, async () => {
      assert.deepEqual(await splits({ items: MAIL }, pairsOf(MAIL)), [])
    })

    test('the same holds between plain children and for the trailing label', { skip }, async () => {
      const pairs = [...pairsOf(STEAM.items), { label: 'Bans', value: ['Community', 'Game'] }]
      assert.deepEqual(await splits(STEAM, pairs), [])
    })

    // One wide control after the label: the label alone would fit the row's end.
    const CHECKED = {
      items: [{ label: 'Login', value: 'steam_account_login' }],
      trailingLabel: 'Bans',
      trailing: [{ text: 'VAC, Community, Game' }, { text: 'checked 2026-10-06' }],
    }

    test('the trailing label never ends one line while its content starts below', { skip }, async () => {
      const content = ['VAC, Community, Game', 'checked 2026-10-06']
      assert.deepEqual(await splits(CHECKED, [{ label: 'Bans', value: content }]), [])
    })

    test('trailing content still wraps among itself when the bar is narrow', { skip }, async () => {
      const second = [{ label: 'Bans', value: 'checked 2026-10-06' }]
      const first = [{ label: 'Bans', value: 'VAC, Community, Game' }]
      const top = async (width, pairs) => (await layout(width, CHECKED, pairs)).pairs[0].valueBox.top

      assert.equal(await top(1200, second), await top(1200, first), 'one row when there is room')
      assert.ok(await top(260, second) > await top(260, first), 'the second control moves below the first')
    })

    test('labelled trailing content stays inside the bar while it wraps', { skip }, async () => {
      const pairs = CHECKED.trailing.map(({ text }) => ({ label: 'Bans', value: text }))
      // From the width where the label and the widest control fit side by side:
      // below it something has to stick out. A phone's bar (358 px) is inside.
      const outside = []
      for (let width = 240; width <= 1200; width += STEP) {
        const { bar, pairs: measured } = await layout(width, CHECKED, pairs)
        const right = Math.max(...measured.map(({ valueBox }) => valueBox.right))
        if (right > bar.right + 0.5) outside.push(`${width}px: ${Math.round(right - bar.right)}px past the edge`)
      }
      assert.deepEqual(outside, [])
    })

    test('a value wider than the bar is cut off beside its whole label', { skip }, async () => {
      const pairs = pairsOf(MAIL)
      const roomy = (await layout(1600, { items: MAIL }, pairs)).pairs[0]
      const { bar, pairs: [login] } = await layout(300, { items: MAIL }, pairs)

      assert.ok(sameLine(login.labelBox, login.valueBox), 'the login stays beside "Login:"')
      assert.equal(login.labelBox.width, roomy.labelBox.width, 'the label is whole')
      assert.ok(login.labelBox.left >= bar.left && login.valueBox.right <= bar.right, 'nothing leaves the bar')
      assert.ok(login.valueBox.width < roomy.valueBox.width, 'the value is the part that gives way')
      assert.ok(login.valueBox.width > 150, `the value keeps the rest of the row (${login.valueBox.width}px)`)
    })

    test('items that fit share one row, evenly spaced, with plain children in their place', { skip }, async () => {
      const pairs = pairsOf(STEAM.items)
      const { pairs: measured } = await layout(1600, { items: STEAM.items }, pairs)
      const boxes = measured.flatMap(({ labelBox, valueBox }) => [labelBox, valueBox])

      for (const box of boxes) assert.ok(sameLine(box, boxes[0]), 'one row')
      const [login, password, twoFa, rCode] = measured
      const gap = login.valueBox.left - login.labelBox.right
      assert.ok(gap > 0, 'a label does not touch its value')
      assert.equal(password.labelBox.left - login.valueBox.right, gap, 'between items as inside one')
      assert.equal(password.valueBox.left - password.labelBox.right, gap)
      // "24s" sits between the 2FA code and the next label, one gap from each.
      const countdown = (await layout(1600, { items: STEAM.items }, [{ label: '2FA', value: '24s' }])).pairs[0]
      const plain = await page.evaluate(() => {
        const { left, right } = document.querySelector('[data-plain="24s"]').getBoundingClientRect()
        return { left, right }
      })
      assert.equal(plain.left - countdown.valueBox.right, gap)
      assert.equal(rCode.labelBox.left - plain.right, gap)
      assert.ok(twoFa.valueBox.right < plain.left)
    })
  })
}

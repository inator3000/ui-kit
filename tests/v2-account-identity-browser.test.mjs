import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// AccountIdentity as it is drawn: a disabled person greyed (the name in
// the muted text, the avatar faded) beside an active one; a pending one's
// circle dashed and round where an avatar would be, as wide; the avatar
// round; in a narrow cell the name is cut and the chips stay whole.
after(closeBrowser)

const FIXTURE = '../fixtures/v2-account-identity-page.mjs'

async function measure() {
  const page = await openPage(FIXTURE)
  await page.waitForSelector('[data-cell="sub"] .ik-account-identity')
  const read = await page.evaluate(() => {
    const muted = getComputedStyle(document.documentElement).getPropertyValue('--color-text-muted').trim()
    const probe = document.createElement('span')
    probe.style.color = muted
    document.body.append(probe)
    const mutedColor = getComputedStyle(probe).color
    const one = (id, where = 'free') => {
      const root = document.querySelector(`[data-${where}="${id}"] .ik-account-identity`)
      const name = root.querySelector('.ik-account-identity__name')
      const lead = root.firstElementChild
      const avatar = root.querySelector('.ik-avatar')
      const style = getComputedStyle(lead)
      const box = lead.getBoundingClientRect()
      const cell = root.closest('td')?.getBoundingClientRect()
      return {
        name: getComputedStyle(name).color,
        nameCut: name.scrollWidth > name.clientWidth,
        avatarRadius: avatar ? getComputedStyle(avatar).borderRadius : null,
        leadOpacity: Number(style.opacity),
        leadColor: style.color,
        leadText: lead.textContent.trim(),
        icon: (() => { const svg = lead.querySelector('svg'); if (!svg) return null; const r = svg.getBoundingClientRect(), l = box; return { w: r.width, h: r.height, inside: r.left >= l.left - 0.5 && r.right <= l.right + 0.5 && r.top >= l.top - 0.5 && r.bottom <= l.bottom + 0.5, stroke: getComputedStyle(svg).stroke } })(),
        leadRadius: parseFloat(style.borderTopLeftRadius),
        lead: [Math.round(box.width), Math.round(box.height)],
        chipsWhole: [...root.querySelectorAll('.ik-chip, .ik-account-identity__you')].every(chip => chip.scrollWidth <= chip.clientWidth + 1 && (!cell || chip.getBoundingClientRect().right <= cell.right + 0.5)),
        overflows: cell ? root.getBoundingClientRect().right > cell.right + 0.5 : false,
      }
    }
    return { mutedColor, active: one('active'), disabled: one('disabled'), pending: one('pending'), cell: one('long', 'cell') }
  })
  await page.close()
  return read
}

test('disabled: the name in the muted text and the avatar faded, where an active one is neither', { skip }, async () => {
  const { mutedColor, active, disabled } = await measure()
  assert.equal(disabled.name, mutedColor)
  assert.notEqual(active.name, mutedColor)
  assert.ok(disabled.leadOpacity < 0.6, `disabled avatar opacity ${disabled.leadOpacity}`)
  assert.equal(active.leadOpacity, 1)
})

test('pending: an envelope in the muted tone, round and as wide as an avatar, the name muted', { skip }, async () => {
  const { mutedColor, active, pending } = await measure()
  assert.deepEqual(pending.lead, active.lead)
  assert.ok(pending.leadRadius >= pending.lead[0] / 2, `radius ${pending.leadRadius}`)
  assert.equal(pending.leadText, '')
  assert.ok(pending.icon, 'an icon is drawn')
  assert.ok(pending.icon.inside, 'the icon stays inside the avatar box')
  assert.ok(pending.icon.w >= pending.lead[0] * 0.5 && pending.icon.w < pending.lead[0], `icon ${pending.icon.w}px in ${pending.lead[0]}px`)
  assert.equal(pending.leadColor, mutedColor)
  assert.equal(pending.icon.stroke, mutedColor)
  assert.equal(pending.name, mutedColor)
})

test('the avatar is round (a person\'s always is)', { skip }, async () => {
  const { active } = await measure()
  assert.equal(active.avatarRadius, '999px')
})

test('in a 170px cell a long name is cut, "you" and Disabled stay whole and inside it', { skip }, async () => {
  const { cell } = await measure()
  assert.equal(cell.nameCut, true)
  assert.equal(cell.chipsWhole, true)
  assert.equal(cell.overflows, false)
})

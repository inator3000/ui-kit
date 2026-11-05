// A dashboard's range (steaminator3000's reporting period, todoinator3000's
// timeline) in DashboardHeader: a segmented picker on wide screens, a chip on
// the greeting's line on phones that opens the kit's action sheet. Driven the
// way a finger or a mouse does, at 390 px and at desktop width.
import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import { accessibleName, button, closeDom, dialog, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package with its stylesheet, as an application receives it.
const { DashboardHeader, SelectChip, useRangePicker } = await loadModule('/dist/index.js')
useBuiltStyles()
after(closeDom)

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7d', menuLabel: 'Last 7 days' },
  { value: '30d', label: '30d', menuLabel: 'Last 30 days' },
]

let mounted
beforeEach(() => window.happyDOM.setViewport(PHONE))
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  await wait(350)
})

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function settleTransition() {
  await settle()
  await wait(350)
  await settle()
}

/** Rendered and not inside anything the stylesheet hides at this width. */
function shown(element) {
  for (let node = element; node && node !== document.body; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') return false
  }
  return true
}

/** A range state whose `select` calls are recorded, the way an application's own state (a store action) hears them. */
function recordedRange(ranges, options = PERIODS, fallback = '30d') {
  const state = useRangePicker(null, options, fallback)
  return { ...state, select: value => { ranges.push(value); state.select(value) } }
}

function renderHeader(props = {}) {
  const ranges = []
  mounted = mount(DashboardHeader, {
    username: 'misaka',
    range: recordedRange(ranges),
    rangeLabel: 'Reporting period',
    ...props,
  })
  return ranges
}

const picker = () => document.querySelector('[role="radiogroup"]')
const chip = () => [...document.querySelectorAll('button')].find(b => accessibleName(b).startsWith('Reporting period:'))

async function openChip() {
  const trigger = chip()
  trigger.focus()
  trigger.click()
  await settleTransition()
  return trigger
}

// Phones: steam mirrored its picker into #mobile-actions (the greeting got
// 133 px of a 390 px screen, "misaka" took 3 lines), todo put a full-width
// picker under the date. The header now owns one control per width.
test('on a phone the range is one chip on the greeting line, and its sheet picks the range', async () => {
  const ranges = renderHeader()
  await settle()

  assert.equal(shown(picker()), false, 'the segmented picker is not on a phone')
  const trigger = chip()
  assert.ok(trigger && shown(trigger), 'the chip is on the phone')
  assert.equal(accessibleName(trigger), 'Reporting period: 30d')
  assert.equal(trigger.textContent.trim(), '30d')
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')
  assert.ok(trigger.closest('.ak-page-header__title-row'), 'the chip sits on the title row')

  await openChip()
  const sheet = dialog()
  assert.equal(accessibleName(sheet), 'Reporting period')
  const rows = [...sheet.querySelectorAll('button')].map(b => b.textContent.trim())
  assert.deepEqual(rows, ['Today', 'Last 7 days', 'Last 30 days', 'Cancel'])
  const selectedRow = sheet.querySelector('.inator-select-chip__row--selected')
  assert.equal(selectedRow?.textContent.trim(), 'Last 30 days', 'the current range is marked')

  button('Last 7 days', sheet).click()
  await settleTransition()
  assert.deepEqual(ranges, ['7d'])
  assert.equal(trigger.textContent.trim(), '7d', 'the chip shows the new range')
  assert.equal(dialog(), undefined)
  assert.equal(document.activeElement, trigger, 'focus is back on the chip')
})

test('picking the range that is already selected changes nothing', async () => {
  const ranges = renderHeader()
  await settle()
  await openChip()
  button('Last 30 days', dialog()).click()
  await settleTransition()
  assert.deepEqual(ranges, [])
  assert.equal(dialog(), undefined, 'the sheet still closes')
})

// An application whose `select` refetches or stores the range must not do it
// again for a click on the segment that is already checked.
test('on a desktop, clicking the current segment changes nothing', async () => {
  window.happyDOM.setViewport(DESKTOP)
  const ranges = renderHeader()
  await settle()
  button('30d', picker()).click()
  await settle()
  assert.deepEqual(ranges, [])
})

test('on a desktop the range is the segmented picker and the chip is gone', async () => {
  window.happyDOM.setViewport(DESKTOP)
  const ranges = renderHeader()
  await settle()

  const group = picker()
  assert.ok(group && shown(group), 'the segmented picker is on a desktop')
  assert.equal(accessibleName(group), 'Reporting period')
  assert.deepEqual([...group.querySelectorAll('[role="radio"]')].map(r => r.textContent.trim()), ['Today', '7d', '30d'])
  assert.equal(shown(chip()), false, 'the chip is not on a desktop')

  button('Today', group).click()
  await settle()
  assert.deepEqual(ranges, ['today'])
})

test('the range comes before the application\'s own actions', async () => {
  const { h } = await import('vue')
  mounted = mount({
    render: () => h(DashboardHeader, { username: 'misaka', range: useRangePicker(null, [
      { value: 1, label: 'Today' }, { value: 30, label: '30d' }, { value: 365, label: '365d' },
    ], 30), rangeLabel: 'Timeline range' }, {
      actions: () => h('button', { type: 'button' }, 'New task'),
      'mobile-actions': () => h('button', { type: 'button' }, 'More'),
    }),
  })
  await settle()
  const actions = document.querySelector('.ak-page-header__actions')
  assert.deepEqual([...actions.children].map(child => child.getAttribute('role') ?? child.textContent.trim()), ['radiogroup', 'New task'])
  const phone = document.querySelector('.ak-page-header__mobile-actions')
  assert.deepEqual([...phone.querySelectorAll('button')].map(b => accessibleName(b) || b.textContent.trim()), ['Timeline range: 30d', 'More'])
})

// Every other dashboard (and every #mobile-actions page) keeps its header.
test('without a range the header renders neither picker nor chip', async () => {
  for (const viewport of [PHONE, DESKTOP]) {
    window.happyDOM.setViewport(viewport)
    renderHeader({ range: undefined })
    await settle()
    assert.equal(picker(), null)
    assert.equal(chip(), undefined)
    assert.equal(document.querySelector('.ak-page-header__actions'), null)
    assert.equal(document.querySelector('.ak-page-header__mobile-actions'), null)
    mounted.unmount()
    mounted = undefined
  }
})

// A 21-character login took five lines of a 390 px header and a 64-character
// one (backend-kit's limit) nine. The login keeps one line, ends in "…" when
// it does not fit (the layout itself is checked in Chromium, in
// dashboard-header-layout.test.mjs), and says the whole name on hover.
test('the username keeps one line and carries the full name as its title', async () => {
  const login = 'misaka.mikoto-tokiwadai-level5.railgun-sisters-network.no-20001x'
  renderHeader({ username: login, range: undefined })
  await settle()
  const name = document.querySelector('h1 .inator-dashboard-header__username')
  assert.equal(name.textContent, login)
  assert.equal(name.getAttribute('title'), login)
  const style = getComputedStyle(name)
  assert.equal(style.whiteSpace, 'nowrap')
  assert.equal(style.textOverflow, 'ellipsis')
})

function renderChip(props = {}) {
  const values = []
  mounted = mount(SelectChip, {
    modelValue: '30d',
    options: [...PERIODS, { value: 'year', label: '1y', menuLabel: 'Last year', disabled: true }],
    ariaLabel: 'Reporting period',
    'onUpdate:modelValue': value => values.push(value),
    ...props,
  })
  return values
}

test('SelectChip on a desktop opens a dropdown that picks another option', async () => {
  window.happyDOM.setViewport(DESKTOP)
  const values = renderChip()
  await settle()
  await openChip()
  assert.equal(dialog(), undefined, 'no sheet on a desktop')
  assert.equal(chip().getAttribute('aria-haspopup'), 'menu')
  const option = label => [...document.querySelectorAll('.n-dropdown-option')].find(o => o.textContent.trim() === label)
  assert.ok(option('Last year').querySelector('.n-dropdown-option-body--disabled'), 'a disabled option cannot be picked')
  option('Today').querySelector('.n-dropdown-option-body').click()
  await settleTransition()
  assert.deepEqual(values, ['today'])
})

test('a disabled option and a disabled SelectChip choose nothing', async () => {
  const values = renderChip()
  await settle()
  await openChip()
  assert.equal(button('Last year', dialog()).disabled, true)
  button('Cancel', dialog()).click()
  await settleTransition()
  mounted.unmount()

  renderChip({ disabled: true })
  await settle()
  assert.equal(chip().disabled, true)
  await openChip()
  assert.equal(dialog(), undefined)
  assert.deepEqual(values, [])
})

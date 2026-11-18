// On a phone every kit popup is a bottom sheet: ModalCard, the
// useConfirmAction dialog, FilterPopover and ActionMenu. These tests drive
// them the way a finger or a keyboard does, at 390 px and at desktop width.
import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import {
  accessibleName,
  button,
  closeDom,
  dialog,
  loadModule,
  mount,
  pressEscape,
  settle,
} from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

const { h, ref } = await import('vue')
const { NDialogProvider } = await import('naive-ui')
const { default: ModalCard } = await loadModule('/src/components/ModalCard.vue')
const { default: ModalFooter } = await loadModule('/src/components/ModalFooter.vue')
const { default: ActionMenu } = await loadModule('/src/components/ActionMenu.vue')
const { default: FilterPopover } = await loadModule('/src/components/FilterPopover.vue')
const { useConfirmAction } = await loadModule('/src/composables/useConfirmAction.ts')
const { keyboardInset } = await loadModule('/src/composables/useKeyboardInset.ts')
useBuiltStyles()
after(closeDom)

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }

let mounted
beforeEach(() => window.happyDOM.setViewport(PHONE))
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  delete window.visualViewport
  await settle()
  await wait(350)
})

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

/** Long enough for an enter or leave transition to finish. */
async function settleTransition() {
  await settle()
  await wait(350)
  await settle()
}

/** A ModalCard form like PasswordChangeButton's, with a trigger to return focus to. */
function renderModal(props = {}, { refuseClose = false } = {}) {
  const show = ref(false)
  const closes = []
  mounted = mount({
    render: () => [
      h('button', { type: 'button', class: 'opener', onClick: () => { show.value = true } }, 'Open'),
      h(ModalCard, {
        show: show.value,
        title: 'Change password',
        size: 'compact',
        'onUpdate:show': (value) => {
          closes.push(value)
          if (!(refuseClose && !value)) show.value = value
        },
        ...props,
      }, {
        default: () => h('form', [
          h('label', ['Current password', h('input', { type: 'password', name: 'current' })]),
          h('label', ['New password', h('input', { type: 'password', name: 'new' })]),
          h('label', ['Confirm', h('input', { type: 'password', name: 'confirm' })]),
        ]),
        footer: () => h(ModalFooter, null, () => [
          h('button', { type: 'button' }, 'Cancel'),
          h('button', { type: 'submit' }, 'Change password'),
        ]),
      }),
    ],
  })
  return { show, closes }
}

async function openModal(props, options) {
  const harness = renderModal(props, options)
  const opener = document.querySelector('.opener')
  opener.focus()
  opener.click()
  await settleTransition()
  return { ...harness, opener }
}

function pointer(type, target, clientY, clientX = 100) {
  target.dispatchEvent(new window.PointerEvent(type, {
    bubbles: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX,
    clientY,
  }))
}

/** Drag the sheet's handle (its header) down by `distance` px and let go. */
async function swipeDown(distance, sideways = 0) {
  const handle = dialog().querySelector('[role="heading"][aria-level="2"]').parentElement
  pointer('pointerdown', handle, 300)
  pointer('pointermove', handle, 300 + distance / 2, 100 + sideways / 2)
  pointer('pointerup', handle, 300 + distance, 100 + sideways)
  await settle()
}

/** The nearest ancestor that scrolls its overflow, as the browser would. */
function scrollingAncestor(element) {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (['auto', 'scroll'].includes(getComputedStyle(node).overflowY)) return node
  }
  return null
}

test('on a phone the modal is a bottom sheet named by its title', async () => {
  const { opener } = await openModal()
  const sheet = dialog()

  assert.equal(sheet.getAttribute('aria-modal'), 'true')
  assert.equal(accessibleName(sheet), 'Change password')
  const style = getComputedStyle(sheet)
  assert.equal(style.position, 'fixed')
  assert.equal(style.left, '0px')
  assert.equal(style.right, '0px')
  assert.ok(sheet.contains(document.activeElement), 'focus moved into the sheet')

  pressEscape()
  await settleTransition()
  assert.equal(dialog(), undefined)
  assert.equal(document.activeElement, opener, 'focus returned to the button that opened it')
})

test('the footer stays outside the scrolling body, so it is never scrolled away', async () => {
  await openModal()
  const submit = button('Change password', dialog())
  const field = dialog().querySelector('input[name="confirm"]')

  const body = scrollingAncestor(field)
  assert.ok(body && dialog().contains(body), 'the form scrolls inside the sheet')
  assert.ok(!body.contains(submit), 'the submit button is not inside the scrolling body')
  assert.ok(dialog().contains(submit))
})

test('swiping the sheet down closes it; a short or sideways drag does not', async () => {
  const { closes } = await openModal()

  await swipeDown(30)
  await swipeDown(90, 200)
  assert.deepEqual(closes, [], 'neither a short nor a sideways drag closes')

  await swipeDown(120)
  assert.deepEqual(closes, [false])
})

test('a sheet the application keeps open springs back after the swipe', async () => {
  // An unsaved-changes guard: the application refuses update:show(false).
  const { closes } = await openModal({}, { refuseClose: true })

  await swipeDown(120)
  await settle()

  assert.deepEqual(closes, [false], 'the swipe asked to close')
  assert.ok(dialog(), 'the application kept it open')
  assert.equal(getComputedStyle(dialog()).transform, 'translateY(0px)', 'and it is back on the bottom edge')
})

test('a modal mounted already open on a phone is a sheet from its first render', () => {
  mounted = mount(ModalCard, { show: true, title: 'Log watch' })
  // No await: what the first frame shows.
  assert.equal(getComputedStyle(dialog()).position, 'fixed')
})

test('a busy sheet, or one the application keeps open, ignores the swipe', async () => {
  for (const props of [{ busy: true }, { maskClosable: false }, { closable: false }]) {
    const { closes } = await openModal(props)
    await swipeDown(160)
    assert.deepEqual(closes, [], JSON.stringify(props))
    mounted.unmount()
    mounted = undefined
    await settleTransition()
  }
})

test('on a desktop, and with mobile-sheet off, the modal stays a centred dialog', async () => {
  for (const [viewport, props] of [[DESKTOP, {}], [PHONE, { mobileSheet: false }]]) {
    window.happyDOM.setViewport(viewport)
    const { closes } = await openModal(props)
    assert.notEqual(getComputedStyle(dialog()).position, 'fixed', JSON.stringify(props))
    assert.equal(accessibleName(dialog()), 'Change password')
    // The footer sits under the scrolling body, as on the sheet (#112).
    const body = scrollingAncestor(dialog().querySelector('form input'))
    assert.ok(body && !body.contains(button('Change password', dialog())), JSON.stringify(props))
    // No handle to drag.
    const heading = [...dialog().querySelectorAll('[role="heading"]')].at(-1)
    pointer('pointerdown', heading, 300)
    pointer('pointerup', heading, 500)
    await settle()
    assert.deepEqual(closes, [])
    mounted.unmount()
    mounted = undefined
    await settleTransition()
  }
})

test('keyboardInset is the part of the layout viewport the keyboard covers', () => {
  assert.equal(keyboardInset(844, { height: 844, offsetTop: 0 }), 0, 'no keyboard')
  assert.equal(keyboardInset(844, { height: 508, offsetTop: 0 }), 336, 'iOS keyboard')
  assert.equal(keyboardInset(844, { height: 508, offsetTop: 120 }), 216, 'iOS scrolled the visual viewport')
  assert.equal(keyboardInset(508, { height: 508, offsetTop: 0 }), 0, 'Android resizes-content shrank the layout')
  assert.equal(keyboardInset(844, undefined), 0, 'no VisualViewport API')
})

/** A VisualViewport the test resizes the way an opening keyboard does. */
function mockVisualViewport() {
  const viewport = new window.EventTarget()
  viewport.height = PHONE.height
  viewport.offsetTop = 0
  viewport.open = (height) => {
    viewport.height = height
    viewport.dispatchEvent(new window.Event('resize'))
  }
  window.visualViewport = viewport
  return viewport
}

test('the sheet sits on top of the on-screen keyboard and leaves room above it', async () => {
  const viewport = mockVisualViewport()
  await openModal()
  const sheet = dialog()
  assert.equal(getComputedStyle(sheet).bottom, '0px')

  viewport.open(508)
  await settle()
  assert.equal(sheet.style.getPropertyValue('--inator-keyboard-inset'), '336px')
  assert.equal(sheet.style.getPropertyValue('--inator-visual-viewport-height'), '508px')
  assert.equal(getComputedStyle(sheet).bottom, '336px')

  viewport.open(PHONE.height)
  await settle()
  assert.equal(getComputedStyle(sheet).bottom, '0px')
})

/**
 * Lay out the open sheet's body like a phone: it ends 100 px above the
 * visual viewport's bottom (the footer); the "confirm" field sits at
 * 620–660 in it, visible until a keyboard opens.
 */
function layOutSheet(viewport) {
  const field = dialog().querySelector('input[name="confirm"]')
  const body = scrollingAncestor(field)
  const bodyBottom = () => viewport.height - 100
  Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 900 })
  Object.defineProperty(body, 'clientHeight', { configurable: true, get: () => bodyBottom() - 200 })
  body.getBoundingClientRect = () => ({ top: 200, bottom: bodyBottom(), left: 0, right: 390, height: bodyBottom() - 200, width: 390 })
  field.getBoundingClientRect = () => {
    const top = 620 - body.scrollTop
    return { top, bottom: top + 40, left: 16, right: 374, height: 40, width: 358 }
  }
  return { field, body, bodyBottom }
}

test('a field focused while the keyboard is open is scrolled into view at once', async () => {
  const viewport = mockVisualViewport()
  await openModal()
  const { field, bodyBottom } = layOutSheet(viewport)
  viewport.open(508)
  await settle()

  field.focus()
  await settle()
  const { top, bottom } = field.getBoundingClientRect()
  assert.ok(top >= 200 && bottom <= bodyBottom(), `the field is visible (${top}–${bottom} in 200–${bodyBottom()})`)
})

test('a focused field the keyboard covers is scrolled back into view inside the sheet', async () => {
  const viewport = mockVisualViewport()
  await openModal()
  const field = dialog().querySelector('input[name="confirm"]')
  const body = scrollingAncestor(field)
  // The body ends 100 px above the visual viewport's bottom (the footer);
  // the field sits at 620–660 in it, visible until the keyboard opens.
  const bodyBottom = () => viewport.height - 100
  Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 900 })
  Object.defineProperty(body, 'clientHeight', { configurable: true, get: () => bodyBottom() - 200 })
  body.getBoundingClientRect = () => ({ top: 200, bottom: bodyBottom(), left: 0, right: 390, height: bodyBottom() - 200, width: 390 })
  field.getBoundingClientRect = () => {
    const top = 620 - body.scrollTop
    return { top, bottom: top + 40, left: 16, right: 374, height: 40, width: 358 }
  }

  field.focus()
  await settle()
  assert.equal(body.scrollTop, 0, 'a visible field is left where it is')

  viewport.open(508)
  await settle()
  const { top, bottom } = field.getBoundingClientRect()
  assert.ok(top >= 200 && bottom <= bodyBottom(), `the field is visible (${top}–${bottom} in 200–${bodyBottom()})`)
})

// ui-kit#84: a drawer that focuses its whole form on open made the sheet jump
// back to the top of a list the user had already scrolled.
test('a focused container that is not a field keeps the sheet where the user scrolled it', async () => {
  const viewport = mockVisualViewport()
  await openModal()
  const { body } = layOutSheet(viewport)
  const form = dialog().querySelector('form')
  form.tabIndex = -1
  form.getBoundingClientRect = () => {
    const top = 200 - body.scrollTop
    return { top, bottom: top + 900, left: 0, right: 390, height: 900, width: 390 }
  }
  body.scrollTop = 300

  form.focus()
  await settle()
  await wait(350)
  viewport.open(508)
  await settle()
  assert.equal(body.scrollTop, 300)
})

test('a contenteditable field the keyboard covers is scrolled into view', async () => {
  const viewport = mockVisualViewport()
  await openModal()
  const { field, bodyBottom } = layOutSheet(viewport)
  const editor = document.createElement('div')
  editor.setAttribute('contenteditable', 'true')
  field.after(editor)
  editor.getBoundingClientRect = field.getBoundingClientRect
  viewport.open(508)
  await settle()

  editor.focus()
  await settle()
  const { top, bottom } = editor.getBoundingClientRect()
  assert.ok(top >= 200 && bottom <= bodyBottom(), `the editor is visible (${top}–${bottom} in 200–${bodyBottom()})`)
})

/**
 * A code field in the sheet body at 260–560: a box 300 px high scrolling its
 * own text, 1800 px of it, scrolled to 769 (thinginator's JSON field).
 */
function codeFieldIn(body, field) {
  const box = document.createElement('div')
  box.style.overflowY = 'auto'
  const text = document.createElement('div')
  text.setAttribute('contenteditable', 'true')
  box.append(text)
  if (field) field.after(box)
  else body.append(box)
  Object.defineProperty(box, 'scrollHeight', { configurable: true, value: 1800 })
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 300 })
  box.getBoundingClientRect = () => {
    const top = 260 - body.scrollTop
    return { top, bottom: top + 300, left: 16, right: 374, height: 300, width: 358 }
  }
  text.getBoundingClientRect = () => {
    const top = box.getBoundingClientRect().top - box.scrollTop
    return { top, bottom: top + 1800, left: 16, right: 374, height: 1800, width: 358 }
  }
  box.scrollTop = 769
  return { box, text }
}

// thinginator's JSON field at 390 (CodeMirror): the focused text is the
// content of the field's own scroller and taller than it, and revealing the
// text's top jumped the field back to its first line on every tap.
test('a code field scrolled inside its own box keeps its scroll; the box is revealed when the keyboard covers it', async () => {
  const viewport = mockVisualViewport()
  await openModal()
  const { field, body, bodyBottom } = layOutSheet(viewport)
  const { box, text } = codeFieldIn(body, field)

  text.focus()
  await settle()
  await wait(350)
  assert.equal(box.scrollTop, 769, 'the text stays where it was scrolled')
  assert.equal(body.scrollTop, 0, 'the box is visible: the sheet stays')

  viewport.open(508)
  await settle()
  assert.equal(box.scrollTop, 769, 'the text stays where it was scrolled')
  const { top } = box.getBoundingClientRect()
  assert.ok(body.scrollTop > 0 && top >= 200 && top < bodyBottom(), `the box's top is in view (${top} in 200–${bodyBottom()})`)
})

test('the v2 sheet reveals a code field\'s box, not the top of its text', async () => {
  const { revealInSheet } = await loadModule('/src/v2/composables/useKeyboardInset.ts')
  const sheet = document.createElement('div')
  const body = document.createElement('div')
  body.style.overflowY = 'auto'
  sheet.append(body)
  document.body.append(sheet)
  Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 900 })
  Object.defineProperty(body, 'clientHeight', { configurable: true, value: 208 })
  body.getBoundingClientRect = () => ({ top: 200, bottom: 408, left: 0, right: 390, height: 208, width: 390 })
  const { box, text } = codeFieldIn(body)

  revealInSheet(text, sheet)
  assert.equal(box.scrollTop, 769, 'the text stays where it was scrolled')
  assert.equal(body.scrollTop, 48, 'the sheet brings the box\'s top in view')
  sheet.remove()
})

// A tall field in a sheet body the keyboard has made shorter than it is not
// the body's own text: the body scrolls it into view (v1 and v2 sheets).
test('a field taller than the sheet body above the keyboard is still scrolled into view', async () => {
  for (const path of ['/src/composables/useKeyboardInset.ts', '/src/v2/composables/useKeyboardInset.ts']) {
    const { revealInSheet } = await loadModule(path)
    const sheet = document.createElement('div')
    const body = document.createElement('div')
    body.style.overflowY = 'auto'
    const area = document.createElement('textarea')
    body.append(area)
    sheet.append(body)
    document.body.append(sheet)
    Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 900 })
    Object.defineProperty(body, 'clientHeight', { configurable: true, value: 208 })
    body.getBoundingClientRect = () => ({ top: 200, bottom: 408, left: 0, right: 390, height: 208, width: 390 })
    area.getBoundingClientRect = () => {
      const top = 460 - body.scrollTop
      return { top, bottom: top + 240, left: 16, right: 374, height: 240, width: 358 }
    }

    revealInSheet(area, sheet)
    assert.equal(body.scrollTop, 248, `${path}: the field's top in view`)
    sheet.remove()
  }
})

// A checkbox opens no keyboard, so the kit leaves it to the browser; a select
// is still a field the user fills in, and is revealed like a text input.
test('a checkbox the keyboard covers is left alone, a select is scrolled into view', async () => {
  const viewport = mockVisualViewport()
  await openModal()
  const { field, body, bodyBottom } = layOutSheet(viewport)
  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  const select = document.createElement('select')
  field.after(checkbox, select)
  checkbox.getBoundingClientRect = field.getBoundingClientRect
  select.getBoundingClientRect = field.getBoundingClientRect

  checkbox.focus()
  await settle()
  viewport.open(508)
  await settle()
  await wait(350)
  assert.equal(body.scrollTop, 0, 'the checkbox does not scroll the sheet')

  select.focus()
  await settle()
  const { top, bottom } = select.getBoundingClientRect()
  assert.ok(top >= 200 && bottom <= bodyBottom(), `the select is visible (${top}–${bottom} in 200–${bodyBottom()})`)
})

/** Mount `setup` under a dialog provider, as an application's root does. */
function withDialogs(setup) {
  mounted = mount({
    render: () => h(NDialogProvider, null, { default: () => h({ setup }) }),
  })
}

test('the confirm dialog is a compact sheet that works by keyboard', async () => {
  let confirm
  withDialogs(() => {
    confirm = useConfirmAction()
    return () => h('button', { type: 'button', class: 'opener' }, 'Delete')
  })
  await settle()

  const result = confirm({ title: 'Delete watch event?', content: 'Remove Oct 2?', confirmLabel: 'Delete', tone: 'danger' })
  await settleTransition()
  const sheet = dialog()
  assert.equal(getComputedStyle(sheet).position, 'fixed')
  assert.equal(getComputedStyle(sheet).bottom, '0px')
  assert.match(sheet.textContent, /Delete watch event\?/)
  assert.match(sheet.textContent, /Remove Oct 2\?/)
  // The safe choice has focus; the buttons read top to bottom: Delete, Cancel.
  assert.equal(document.activeElement, button('Cancel', sheet))
  const actions = [...sheet.querySelectorAll('.inator-confirm-dialog__actions button')].map(b => b.textContent.trim())
  assert.deepEqual(actions, ['Delete', 'Cancel'])

  pressEscape()
  assert.equal(await result, false)
  await settleTransition()

  const second = confirm({ title: 'Delete watch event?', content: 'Remove Oct 2?', confirmLabel: 'Delete', tone: 'danger' })
  await settleTransition()
  const remove = button('Delete', dialog())
  remove.focus()
  remove.click() // what Enter or Space does on a focused button
  assert.equal(await second, true)
})

test('the confirm dialog stays centred on a desktop and with mobileSheet: false', async () => {
  let confirm
  withDialogs(() => {
    confirm = useConfirmAction()
    return () => null
  })
  await settle()
  for (const [viewport, options] of [[DESKTOP, {}], [PHONE, { mobileSheet: false }]]) {
    window.happyDOM.setViewport(viewport)
    const result = confirm({ title: 'Sure?', content: 'Really.', ...options })
    await settleTransition()
    assert.notEqual(getComputedStyle(dialog()).position, 'fixed')
    const actions = [...dialog().querySelectorAll('.inator-confirm-dialog__actions button')].map(b => b.textContent.trim())
    assert.deepEqual(actions, ['Cancel', 'Confirm'])
    pressEscape()
    assert.equal(await result, false)
    await settleTransition()
  }
})

function renderMenu(props = {}) {
  const selected = []
  mounted = mount({
    render: () => h('div', [
      h(ActionMenu, {
        options: [
          { key: 'plan', label: 'Plan to watch' },
          { key: 'watched', label: 'Watched' },
          { key: 'archived', label: 'Archived', disabled: true },
          { key: 'dropped', label: 'Dropped' },
        ],
        ariaLabel: 'Change status',
        onSelect: key => selected.push(key),
        ...props,
      }),
    ]),
  })
  return selected
}

async function openMenu() {
  const trigger = document.querySelector('[aria-label="Change status"]')
  trigger.focus()
  trigger.click()
  await settleTransition()
  return trigger
}

function pressKey(key) {
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, code: key, bubbles: true }))
}

test('on a phone the action menu is an action sheet that works by keyboard', async () => {
  const selected = renderMenu()
  await settle()
  const trigger = await openMenu()

  const sheet = dialog()
  assert.equal(sheet.getAttribute('aria-modal'), 'true')
  assert.equal(accessibleName(sheet), 'Change status')
  const rows = [...sheet.querySelectorAll('button')].map(b => b.textContent.trim())
  assert.deepEqual(rows, ['Plan to watch', 'Watched', 'Archived', 'Dropped', 'Cancel'])
  assert.equal(button('Archived', sheet).disabled, true)
  assert.ok(sheet.contains(document.activeElement), 'focus moved into the sheet')

  // Arrow keys walk the actions and skip the disabled one.
  button('Watched', sheet).focus()
  pressKey('ArrowDown')
  assert.equal(document.activeElement, button('Dropped', sheet))
  pressKey('ArrowUp')
  assert.equal(document.activeElement, button('Watched', sheet))

  document.activeElement.click()
  await settleTransition()
  assert.deepEqual(selected, ['watched'])
  assert.equal(dialog(), undefined)
  assert.equal(document.activeElement, trigger)

  await openMenu()
  pressEscape()
  await settleTransition()
  assert.equal(dialog(), undefined)

  await openMenu()
  button('Cancel', dialog()).click()
  await settleTransition()
  assert.equal(dialog(), undefined)
  assert.deepEqual(selected, ['watched'], 'Escape and Cancel select nothing')
})

test('the action sheet is closed, and focus back on its button, when the application gets select', async () => {
  const show = ref(false)
  let focusAtSelect
  let shownAtSelect
  mounted = mount({
    render: () => h(ActionMenu, {
      options: [{ key: 'delete', label: 'Delete' }],
      ariaLabel: 'Change status',
      show: show.value,
      'onUpdate:show': (value) => { show.value = value },
      // Where a confirmation opened from here would take focus from.
      onSelect: () => {
        focusAtSelect = document.activeElement
        shownAtSelect = show.value
      },
    }),
  })
  await settle()
  const trigger = await openMenu()

  button('Delete', dialog()).click()
  await settleTransition()
  // (ok(), not equal(): a failing equal() would print two whole DOM trees.)
  assert.ok(focusAtSelect === trigger, `focus was on ${focusAtSelect?.outerHTML.slice(0, 80)}`)
  assert.equal(shownAtSelect, false)
})

test('a disabled action menu does not open its sheet', async () => {
  renderMenu({ disabled: true })
  await settle()
  await openMenu()
  assert.equal(dialog(), undefined)
})

test('on a desktop the action menu stays a dropdown', async () => {
  window.happyDOM.setViewport(DESKTOP)
  const selected = renderMenu()
  await settle()
  await openMenu()

  assert.equal(dialog(), undefined)
  const option = [...document.querySelectorAll('.n-dropdown-option')].find(o => o.textContent.trim() === 'Watched')
  assert.ok(option, 'the dropdown lists the actions')
  option.querySelector('.n-dropdown-option-body').click()
  await settle()
  assert.deepEqual(selected, ['watched'])
})

test('on a phone the filters open in a sheet with Reset and Done', async () => {
  const show = ref(false)
  const resets = []
  mounted = mount({
    render: () => h(FilterPopover, {
      show: show.value,
      'onUpdate:show': (value) => { show.value = value },
      activeCount: 2,
      onReset: () => resets.push('reset'),
    }, { default: () => h('label', ['Genre', h('select', [h('option', 'Drama')])]) }),
  })
  await settle()

  button("Filters 2").click()
  await settleTransition()
  const sheet = dialog()
  assert.equal(accessibleName(sheet), 'Filters')
  assert.ok(sheet.querySelector('select'), 'the fields are in the sheet')

  button('Reset filters', sheet).click()
  assert.deepEqual(resets, ['reset'])
  button('Done', sheet).click()
  await settleTransition()
  assert.equal(show.value, false)
  assert.equal(dialog(), undefined)
})

test('the filter sheet sits on top of the on-screen keyboard', async () => {
  const viewport = mockVisualViewport()
  const show = ref(false)
  mounted = mount({
    render: () => h(FilterPopover, {
      show: show.value,
      'onUpdate:show': (value) => { show.value = value },
    }, { default: () => h('label', ['Title', h('input', { name: 'title' })]) }),
  })
  await settle()
  button('Filters').click()
  await settleTransition()
  const sheet = dialog()
  assert.equal(getComputedStyle(sheet).bottom, '0px')

  sheet.querySelector('input[name="title"]').focus()
  viewport.open(508)
  await settle()
  assert.equal(getComputedStyle(sheet).bottom, '336px')

  viewport.open(PHONE.height)
  await settle()
  assert.equal(getComputedStyle(sheet).bottom, '0px')
})

/** The mask naive draws behind the open popup, the element a tap outside lands on. */
function scrimBehind(popup) {
  const container = popup.closest('.n-modal-container, .n-drawer-container')
  return container?.querySelector('.n-modal-mask, .n-drawer-mask')
}

/**
 * The alpha of a computed colour. The minifier writes the kit's colours in
 * the shortest form (`#0006`, `#0000009e`), so every hex length counts; a
 * format it cannot read fails the test instead of passing as opaque.
 */
function alpha(color) {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(color)?.[1]
  if (hex?.length === 3 || hex?.length === 6) return 1
  if (hex?.length === 4) return parseInt(hex[3].repeat(2), 16) / 255
  if (hex?.length === 8) return parseInt(hex.slice(6), 16) / 255
  const rgb = /^rgba?\(([^)]*)\)$/.exec(color)?.[1].split(/[\s,/]+/).filter(Boolean)
  if (rgb?.length === 3) return 1
  if (rgb?.length === 4) return rgb[3].endsWith('%') ? Number.parseFloat(rgb[3]) / 100 : Number(rgb[3])
  if (color === 'transparent') return 0
  assert.fail(`unparsed colour ${color}`)
}

function scrimLooks(popup) {
  const mask = scrimBehind(popup)
  assert.ok(mask, 'the popup has a mask behind it')
  const style = getComputedStyle(mask)
  return { alpha: alpha(style.backgroundColor), blur: /blur\(/.test(style.backdropFilter ?? '') }
}

const sheetOpeners = {
  'ModalCard': async () => {
    await openModal()
  },
  'confirm dialog': async () => {
    let confirm
    withDialogs(() => {
      confirm = useConfirmAction()
      return () => null
    })
    await settle()
    void confirm({ title: 'Delete watch event?', content: 'Remove Oct 2?', confirmLabel: 'Delete', tone: 'danger' })
    await settleTransition()
  },
  'ActionMenu': async () => {
    renderMenu()
    await settle()
    await openMenu()
  },
  'FilterPopover': async () => {
    const show = ref(false)
    mounted = mount({
      render: () => h(FilterPopover, { show: show.value, 'onUpdate:show': (value) => { show.value = value } }, {
        default: () => h('label', ['Genre', h('select', [h('option', 'Drama')])]),
      }),
    })
    await settle()
    button('Filters').click()
    await settleTransition()
  },
}

for (const [name, open] of Object.entries(sheetOpeners)) {
  test(`on a phone the page behind the ${name} sheet is dimmed darker and blurred`, async () => {
    await open()
    const scrim = scrimLooks(dialog())
    assert.ok(scrim.alpha >= 0.6, `${name}: the scrim is the sheets' darker one (alpha ${scrim.alpha})`)
    assert.ok(scrim.blur, `${name}: the page behind is blurred`)
  })
}

test('on a desktop the modal and the confirm dialog keep naive\'s lighter scrim, without blur', async () => {
  window.happyDOM.setViewport(DESKTOP)
  for (const name of ['ModalCard', 'confirm dialog']) {
    await sheetOpeners[name]()
    const scrim = scrimLooks(dialog())
    assert.ok(scrim.alpha < 0.6, `${name}: naive's scrim (alpha ${scrim.alpha})`)
    assert.ok(!scrim.blur, `${name}: no blur`)
    mounted.unmount()
    mounted = undefined
    await settleTransition()
  }
})

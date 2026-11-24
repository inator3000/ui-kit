// A v2 Modal for v2-modal.test.mjs: a form dialog (title, a field, Cancel
// and Save, a filler whose height `filler` sets), opened from a button on the page; `dirty` and `busy` are
// toggled by checkboxes so a test can ask the closing rules. A rows dialog
// shows CardRows running edge to edge; a confirm dialog stands on its own,
// and another has a text field in its content. A lazy dialog renders its
// body with its own open flag, as a `<template v-if="record">` set together
// with `show` does. A reloading dialog keeps the field it last showed while
// closed and swaps it for a Loading as it opens (`reloadLoading` set with
// `reload`), as a form that reads its record again on each open does. A
// files dialog holds a file input, whose picker
// dismissed fires a bubbling `cancel` at it, and a dialog of its own inside
// it ("Where it lives"), opened over it.
import { createApp, h, ref } from 'vue'
import { Button, CardRows, ConfirmDialog, Field, FormGrid, FormStack, Modal, ModalFooter, Row } from '../../dist/v2.js'

createApp({
  setup() {
    const open = ref(false)
    const rows = ref(false)
    const confirm = ref(false)
    const dirty = ref(false)
    const busy = ref(false)
    const tall = ref(false)
    const lazy = ref(false)
    const reload = ref(false)
    const reloadLoading = ref(false)
    const confirmInput = ref(false)
    const files = ref(false)
    const picker = ref(false)
    const name = ref('')
    // A button at the footer's left edge, in ModalFooter's #meta (thinginator's "Import from a file").
    const aside = ref(false)
    // The form as a centred card on a phone too (`mobileSheet: false`).
    const card = ref(false)
    // One quiet icon button in the form's `#header-actions`.
    const headerAction = ref(false)
    // Height of a filler at the end of the form's body: 0 fits, 1200 makes the body scroll.
    const filler = ref(0)
    const log = ref([])
    const note = (what) => { log.value = [...log.value, what] }
    const modal = ref(null)
    window.fixture = { filler, open, rows, confirm, dirty, busy, tall, lazy, reload, reloadLoading, confirmInput, files, picker, name, aside, card, headerAction, log, requestClose: () => modal.value.requestClose() }
    return () => h('div', { style: { padding: '16px', minHeight: '100vh', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
      h('button', { id: 'open', type: 'button', onClick: () => { open.value = true } }, 'Open'),
      h('button', { id: 'open-rows', type: 'button', onClick: () => { rows.value = true } }, 'Open rows'),
      h('button', { id: 'open-confirm', type: 'button', onClick: () => { confirm.value = true } }, 'Open confirm'),
      h('label', null, [h('input', { id: 'dirty', type: 'checkbox', checked: dirty.value, onChange: e => { dirty.value = e.target.checked } }), 'dirty']),
      h('label', null, [h('input', { id: 'busy', type: 'checkbox', checked: busy.value, onChange: e => { busy.value = e.target.checked } }), 'busy']),
      h('p', { id: 'log' }, log.value.join(',')),
      h(Modal, {
        id: 'form',
        ref: modal,
        show: open.value,
        'onUpdate:show': v => { open.value = v; note(`show:${v}`) },
        onAfterEnter: () => note('entered'),
        onAfterLeave: () => note('left'),
        title: 'Edit thing',
        subtitle: 'INV-0042',
        size: 'compact',
        mobileSheet: !card.value,
        dirty: dirty.value,
        busy: busy.value,
        tall: tall.value,
      }, {
        default: () => h(FormStack, null, () => [
          h(Field, { label: 'Name', error: name.value.length > 20 ? 'Too long' : '' }, () => h('input', { id: 'name', value: name.value, onInput: e => { name.value = e.target.value }, style: { width: '100%', height: '36px', boxSizing: 'border-box' } })),
          h(FormGrid, { id: 'grid' }, () => [
            h(Field, { label: 'Price', optional: true }, () => h('input', { id: 'price', style: { width: '100%', height: '36px', boxSizing: 'border-box' } })),
            h(Field, { label: 'Shop', hint: 'where it was bought' }, () => h('input', { id: 'shop', style: { width: '100%', height: '36px', boxSizing: 'border-box' } })),
          ]),
          h('p', { id: 'body-text', style: { margin: 0, lineHeight: '20px' } }, 'The body.'),
          h('div', { id: 'filler', style: { height: `${filler.value}px` } }),
        ]),
        ...(headerAction.value ? { 'header-actions': () => h(Button, { id: 'header-action', size: 'small', variant: 'quiet', iconOnly: true, 'aria-label': 'Pin' }, { icon: () => h('svg', { viewBox: '0 0 16 16' }, h('circle', { cx: 8, cy: 8, r: 5 })) }) } : {}),
        footer: ({ requestClose }) => h(ModalFooter, null, {
          ...(aside.value ? { meta: () => h(Button, { id: 'aside', variant: 'quiet' }, () => 'Import from a file') } : {}),
          default: () => [
            h(Button, { id: 'cancel', onClick: requestClose }, () => 'Cancel'),
            h(Button, { id: 'save', variant: 'primary', loading: busy.value, onClick: () => { busy.value = true; setTimeout(() => { busy.value = false; open.value = false }, 50) } }, () => 'Save'),
          ],
        }),
      }),
      h(Modal, {
        id: 'rows',
        show: rows.value,
        'onUpdate:show': v => { rows.value = v },
        title: 'Pick a place',
        size: 'compact',
      }, {
        default: () => [
          h('p', { id: 'rows-text', style: { margin: '0 0 10px', lineHeight: '20px' } }, 'Where it lives.'),
          h(CardRows, { id: 'rows-list' }, () => [1, 2].map(i => h(Row, { id: `rows-row-${i}` }, () => h('span', { id: `rows-row-${i}-text` }, `Shelf ${i}`)))),
        ],
      }),
      h(Modal, {
        id: 'lazy',
        show: lazy.value,
        'onUpdate:show': v => { lazy.value = v },
        title: 'Loaded with it',
        size: 'compact',
      }, {
        default: () => (lazy.value ? h('input', { id: 'lazy-field', style: { width: '100%', height: '36px', boxSizing: 'border-box' } }) : null),
      }),
      h(Modal, {
        id: 'reload',
        show: reload.value,
        'onUpdate:show': v => { reload.value = v },
        title: 'Edit card',
        size: 'compact',
      }, {
        default: () => (reloadLoading.value
          ? h('p', { id: 'reload-loading', style: { margin: 0 } }, 'Loading…')
          : h('input', { id: 'reload-field', style: { width: '100%', height: '36px', boxSizing: 'border-box' } })),
      }),
      h(Modal, {
        id: 'files',
        show: files.value,
        'onUpdate:show': v => { files.value = v; note(`files:${v}`) },
        title: 'Add thing',
        size: 'compact',
        dirty: dirty.value,
      }, {
        default: () => [
          h(Field, { label: 'Photos' }, () => h('input', { id: 'photos', type: 'file', accept: 'image/*', multiple: true })),
          h(Modal, {
            id: 'picker',
            show: picker.value,
            'onUpdate:show': v => { picker.value = v },
            title: 'Where it lives',
            size: 'narrow',
          }, {
            default: () => h('p', { style: { margin: 0 } }, 'Shelf 1'),
          }),
        ],
      }),
      h(ConfirmDialog, {
        id: 'confirm-input',
        show: confirmInput.value,
        'onUpdate:show': v => { confirmInput.value = v },
        title: 'Rename this thing?',
        confirmLabel: 'Rename',
      }, {
        default: () => [h('span', null, 'New name: '), h('input', { id: 'confirm-field', style: { width: '160px', height: '28px', boxSizing: 'border-box' } })],
      }),
      h(ConfirmDialog, {
        id: 'confirm',
        show: confirm.value,
        'onUpdate:show': v => { confirm.value = v },
        title: 'Delete this thing?',
        content: 'It goes, with its photos.',
        confirmLabel: 'Delete',
        tone: 'danger',
        onConfirm: () => note('confirmed'),
        onCancel: () => note('cancelled'),
      }),
    ])
  },
}).mount('#app')

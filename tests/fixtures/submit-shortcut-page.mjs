// The v2 AppScaffold with a page form (a text area, a Save submit button),
// a form whose Save sits in a disabled fieldset
// and a kit Modal opened by `window.open(kind)`: `form` (its fields in a
// form, Save in the footer as a plain button), `plain` (no form), `busy`
// (Save loading), `danger` (only a Delete), `linked` and `linked-busy` (the
// form's submit button in the footer through `form=`, the second loading),
// `linked-danger` (that button is a danger Revoke), `closes` (opened by the
// page's `#opener` button; its Save closes it, unless `window.keepOpen`, as
// a save refused). Each action counts itself in
// `window.done`. For submit-shortcut-browser.test.mjs; nothing here installs
// the shortcut: the scaffold does.
import { createApp, h, ref } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, Button, Field, Modal, ModalFooter, TextArea, TextInput } from '../../dist/v2.js'

window.done = []
const kind = ref('')
window.open = (next) => { kind.value = next }
const note = ref('')
const name = ref('')

const Page = {
  setup() {
    return () => h('div', { style: 'padding: 16px; display: grid; gap: 16px' }, [
      h(Button, { id: 'opener', onClick: () => { kind.value = 'closes' } }, () => 'Edit'),
      h('form', { id: 'page-form', onSubmit: (event) => { event.preventDefault(); window.done.push('page-form') } }, [
        h(Field, { label: 'Note' }, () => h(TextArea, { id: 'page-note', modelValue: note.value, 'onUpdate:modelValue': (v) => { note.value = v } })),
        h(Button, { id: 'page-save', type: 'submit', variant: 'primary' }, () => 'Save'),
      ]),
      // Save disabled by the fieldset around it, not by its own attribute.
      h('form', { id: 'fieldset-form', onSubmit: (event) => { event.preventDefault(); window.done.push('fieldset-form') } }, [
        h('input', { id: 'fieldset-name', 'aria-label': 'Name' }),
        h('fieldset', { disabled: true }, [h(Button, { id: 'fieldset-save', type: 'submit', variant: 'primary' }, () => 'Save')]),
      ]),
      h(Modal, { show: !!kind.value, title: 'Edit', 'onUpdate:show': (v) => { if (!v) kind.value = '' } }, {
        default: () => {
          const fields = [
            h(Field, { label: 'Name' }, () => h(TextInput, { id: 'dialog-name', modelValue: name.value, 'onUpdate:modelValue': (v) => { name.value = v } })),
            h(Field, { label: 'Notes' }, () => h(TextArea, { id: 'dialog-notes', modelValue: note.value, 'onUpdate:modelValue': (v) => { note.value = v } })),
          ]
          return kind.value === 'form' || kind.value.startsWith('linked')
            ? h('form', { id: 'dialog-form', onSubmit: (event) => { event.preventDefault(); window.done.push(`dialog-form-submit:${event.submitter?.id ?? ''}`) } }, fields)
            : h('div', fields)
        },
        footer: () => h(ModalFooter, null, () => [
          h(Button, { id: 'dialog-cancel', onClick: () => window.done.push('cancel') }, () => 'Cancel'),
          kind.value === 'danger'
            ? h(Button, { id: 'dialog-delete', variant: 'primary', tone: 'danger', onClick: () => window.done.push('delete') }, () => 'Delete')
            : kind.value.startsWith('linked')
              ? h(Button, {
                  id: 'dialog-linked',
                  type: 'submit',
                  form: 'dialog-form',
                  variant: 'primary',
                  tone: kind.value === 'linked-danger' ? 'danger' : undefined,
                  loading: kind.value === 'linked-busy',
                }, () => (kind.value === 'linked-danger' ? 'Revoke' : 'Save'))
              : h(Button, {
                  id: 'dialog-save',
                  variant: 'primary',
                  loading: kind.value === 'busy',
                  onClick: () => {
                    window.done.push(`save:${kind.value}`)
                    if (kind.value === 'closes' && !window.keepOpen) kind.value = ''
                  },
                }, () => 'Save'),
        ]),
      }),
    ])
  },
}
const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
createApp({
  render: () => h(AppScaffold, { authenticated: true, brandName: 'Testinator', nav: [], persistSidebar: false }, { default: () => h(Page) }),
}).use(router).mount('#app')
window.ready = router.isReady().then(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))

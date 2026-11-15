// The same dialog opened from inside every kit host a button that opens one
// sits in (a settings row, a row's trailing, a card's actions, a page
// header, a toolbar, another dialog's body), and once from outside any of
// them (#ref), for nested-dialog-browser.test.mjs: a v2 `Modal` is a
// `<dialog>` in its opener's DOM, so a host's descendant rule or an
// inherited property reaches into it unless the host keeps to its own.
// Also the real `PasswordChangeButton` in a settings row next to a row's
// own field, a `ConfirmDialog` from a row's button, and a row's field in a
// `Field` (#row-in-field, #stacked-in-field) or a stacked row's small form
// (#stacked-form), and a Field of radios (#row-radios) or of a switch
// (#row-switch), which are not fields.
// `window.openProbe(host)`, `window.openConfirm(host)` and
// `window.openPassword(host)` open one; `window.closeAll()` closes them.
import { createApp, h, reactive, ref } from 'vue'
import {
  Button, Card, CardContent, CardHeader, CardRows, ComboBox, ConfirmDialog, Field, FilterToolbar, FormStack,
  InlineNotice, ListSection, Modal, ModalFooter, PageHeader, PasswordChangeButton, Radio, RadioGroup, Row, Select, SettingsDangerZone,
  SettingsGroup, SettingsRow, SettingsSection, TextInput, Toggle, ToggleField, usePasswordChange,
} from '../../dist/v2.js'

const state = reactive({ probe: null, confirm: null, password: null })
const name = ref('Home')
const options = [{ value: 'UAH', label: 'UAH · ₴ · Ukrainian Hryvnia' }, { value: 'EUR', label: 'EUR · € · Euro' }]
const manager = usePasswordChange({ api: { post: async () => ({}) } })
const close = key => (value) => { if (!value) state[key] = null }

const probe = host => h(Modal, {
  show: state.probe === host,
  title: 'Edit thing',
  size: 'compact',
  id: `probe-${host}`,
  'onUpdate:show': close('probe'),
}, {
  default: () => h(FormStack, null, () => [
    h('p', { class: 'probe-copy' }, 'Every field below is one control tall and as wide as the dialog.'),
    h(Field, { label: 'Password' }, () => h(TextInput, { modelValue: 'secret', type: 'password', revealable: true })),
    h(Field, { label: 'Name' }, () => h(TextInput, { modelValue: 'Drill' })),
    h(Field, { label: 'Kind' }, () => h(Select, { modelValue: 'a', options: [{ value: 'a', label: 'Tool' }] })),
    h(Field, { label: 'Currency' }, () => h(ComboBox, { modelValue: 'UAH', options, 'aria-label': 'Currency' })),
    h(ToggleField, { modelValue: false, label: 'Archived', description: 'Hidden from lists.' }),
    h(InlineNotice, { tone: 'error' }, () => 'Something went wrong.'),
  ]),
  footer: () => h(ModalFooter, null, () => [h(Button, null, () => 'Cancel'), h(Button, { variant: 'primary' }, () => 'Save')]),
})

const confirm = host => h(ConfirmDialog, {
  show: state.confirm === host,
  title: 'Delete this thing?',
  content: 'It goes with its photos and history. This cannot be undone.',
  confirmLabel: 'Delete',
  tone: 'danger',
  id: `confirm-${host}`,
  'onUpdate:show': close('confirm'),
})

// A Field of radios and one of a switch: not fields. #free-radios and
// #free-switch are the same outside any row, at their own size.
const radios = () => h(Field, { label: 'Week starts', group: true }, () => h(RadioGroup, { modelValue: 'mon', direction: 'row' }, () => [
  h(Radio, { value: 'mon' }, () => 'Monday'), h(Radio, { value: 'sat' }, () => 'Saturday'), h(Radio, { value: 'sun' }, () => 'Sunday'),
]))
const reminders = () => h(Field, { label: 'Reminders' }, () => h(Toggle, { modelValue: true, 'aria-label': 'Reminders' }))

// What a host holds: the button that opens the dialogs, and the dialogs.
const opener = host => [h(Button, { size: 'small' }, () => 'Edit'), probe(host), confirm(host)]

const hosts = {
  'settings-row': () => h(SettingsGroup, { title: 'Inline' }, () => [
    h(SettingsRow, { label: 'Name', id: 'row-field' }, () => h(TextInput, { modelValue: name.value })),
    h(SettingsRow, { label: 'Nickname', id: 'row-in-field' }, () => h(Field, { label: 'Nickname' }, () => h(TextInput, { modelValue: name.value }))),
    h(SettingsRow, { label: 'Week starts', id: 'row-radios' }, radios),
    h(SettingsRow, { label: 'Reminders', id: 'row-switch' }, reminders),
    h(SettingsRow, { label: 'Thing' }, () => opener('settings-row')),
  ]),
  'settings-row-stacked': () => h(SettingsGroup, { title: 'Stacked' }, () => [
    h(SettingsRow, { label: 'Nickname', layout: 'stacked', id: 'stacked-in-field' }, () => h(Field, { label: 'Nickname' }, () => h(TextInput, { modelValue: name.value }))),
    h(SettingsRow, { label: 'Connection', layout: 'stacked', id: 'stacked-form' }, () => h(FormStack, null, () => [
      h(Field, { label: 'URL' }, () => h(TextInput, { modelValue: 'https://example.test' })),
      h(Field, { label: 'Token' }, () => h(TextInput, { modelValue: 'secret', type: 'password' })),
    ])),
    h(SettingsRow, { label: 'Thing', layout: 'stacked' }, () => opener('settings-row-stacked')),
  ]),
  'settings-group-actions': () => h(SettingsGroup, { title: 'Group' }, { actions: () => opener('settings-group-actions'), default: () => h(SettingsRow, { label: 'Row' }) }),
  'settings-section': () => h(SettingsSection, { title: 'Section' }, { actions: () => opener('settings-section'), default: () => h(SettingsRow, { label: 'Row' }) }),
  'settings-section-footer': () => h(SettingsSection, { title: 'Footer' }, { footer: () => opener('settings-section-footer'), default: () => h(SettingsRow, { label: 'Row' }) }),
  'danger-zone': () => h(SettingsDangerZone, null, () => h(SettingsRow, { label: 'Delete' }, () => opener('danger-zone'))),
  'row-trailing': () => h(Card, null, () => h(CardRows, null, () => h(Row, { interactive: false }, { default: () => 'A row', trailing: () => opener('row-trailing') }))),
  'row-content': () => h(Card, null, () => h(CardRows, null, () => h(Row, { interactive: false }, () => ['A row ', opener('row-content')]))),
  'card-actions': () => h(Card, null, () => [h(CardHeader, { title: 'Card' }, { actions: () => opener('card-actions') }), h(CardContent, null, () => 'Body')]),
  'card-content': () => h(Card, null, () => h(CardContent, null, () => opener('card-content'))),
  'page-header': () => h(PageHeader, { title: 'Things' }, { actions: () => opener('page-header') }),
  'list-section': () => h(ListSection, { title: 'List' }, () => opener('list-section')),
  'filter-toolbar': () => h(FilterToolbar, null, { trailing: () => opener('filter-toolbar') }),
  field: () => h(FormStack, null, () => h(Field, { label: 'Owner' }, () => h('div', null, opener('field')))),
  'modal-body': () => h(Modal, { show: state.probe === 'modal-body' || state.confirm === 'modal-body', title: 'Outer', id: 'outer' }, () => opener('modal-body')),
}

createApp({
  render: () => h('div', { style: 'max-width: 720px; margin: 0 auto; padding: 16px; display: grid; gap: 16px' }, [
    h('div', { id: 'ref' }, opener('ref')),
    h(SettingsGroup, { title: 'Account' }, () => [
      h(SettingsRow, { label: 'Display name', id: 'account-name' }, () => h(TextInput, { modelValue: name.value })),
      h(SettingsRow, { label: 'Password', id: 'account-password' }, () => h(PasswordChangeButton, { manager, id: 'password-button' })),
    ]),
    h('div', { id: 'password-ref' }, h(PasswordChangeButton, { manager, id: 'password-ref-button' })),
    h('div', { id: 'free-radios', style: 'display: flex' }, radios()),
    h('div', { id: 'free-switch', style: 'display: flex' }, reminders()),
    ...Object.entries(hosts).map(([host, render]) => h('section', { id: `host-${host}` }, render())),
  ]),
}).mount('#app')

window.hosts = Object.keys(hosts)
window.openProbe = (host) => { state.probe = host }
window.openConfirm = (host) => { state.confirm = host }
window.closeAll = () => { state.probe = null; state.confirm = null }

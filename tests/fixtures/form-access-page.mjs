// A page with a search field, number and date fields, the users list and a
// Modal with a search field in a form, for dialog-search-escape-browser,
// form-access-browser and contrast-browser.test.mjs. `window.state.dirty` false: nothing in the
// dialog counts as unsaved.
import { createApp, h, reactive } from 'vue'
import {
  Button, ComboBox, ConfirmHost, DateInput, Field, FormStack, Modal, NumberInput, SearchInput, Select, SettingsUsersPage,
} from '../../dist/v2.js'

const state = reactive({ page: '', open: false, search: '', guarded: true, error: '' })
window.state = state
const day = days => new Date(Date.now() - days * 86_400_000).toISOString()
const routes = {
  users: async () => [
    { id: 'u1', username: 'jordan', created: day(400), last_seen: day(0), is_admin: true, disabled: false },
    { id: 'u2', username: 'sam', created: day(300), last_seen: day(4), is_admin: false, disabled: false },
  ],
}

createApp(() => h('main', { style: 'max-width:760px;padding:20px;display:grid;gap:14px;background:var(--color-surface-1)' }, [
  h(SearchInput, { id: 'page-search', ariaLabel: 'Search things', modelValue: state.page, 'onUpdate:modelValue': (v) => { state.page = v } }),
  h(Field, { label: 'Quantity' }, () => h(NumberInput, { id: 'open-ended', modelValue: 3, min: 1 })),
  h(Field, { label: 'Rating' }, () => h(NumberInput, { id: 'bounded', modelValue: 3, min: 1, max: 5 })),
  h(Field, { label: 'Bought on', optional: true, error: state.error || undefined }, () => h(DateInput, { id: 'date', modelValue: null, placeholder: 'Pick a date' })),
  h(Field, { label: 'Class' }, () => h(Select, { id: 'select', modelValue: null, placeholder: 'No class', options: [{ value: 'a', label: 'Cable' }] })),
  h(Field, { label: 'Template' }, () => h(ComboBox, { id: 'combo', modelValue: null, placeholder: 'Start from…', options: [{ value: 'a', label: 'Cable' }] })),
  h('p', [h(Button, { id: 'open', onClick: () => { state.search = ''; state.open = true } }, () => 'Add card'), h(Button, { id: 'save', variant: 'primary' }, () => 'Save'), h('span', { id: 'badge', class: 'ik-column-picker__badge' }, 'auto')]),
  h(SettingsUsersPage, { routes, currentUserId: 'u1' }),
  h(Modal, { show: state.open, title: 'Search card', dirty: state.guarded && state.search !== '', 'onUpdate:show': (v) => { state.open = v } }, () => h(FormStack, () => [
    h(Field, { label: 'Search' }, () => h(SearchInput, { id: 'dialog-search', modelValue: state.search, 'onUpdate:modelValue': (v) => { state.search = v } })),
    h(Field, { label: 'Class' }, () => h(Select, { id: 'dialog-select', modelValue: null, placeholder: 'No class', options: [{ value: 'a', label: 'Cable' }] })),
  ])),
  h(ConfirmHost),
])).mount('#app')
